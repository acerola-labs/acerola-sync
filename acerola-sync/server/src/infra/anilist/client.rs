use std::{
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc,
    },
    time::Duration,
};

use reqwest::{header, StatusCode};
use serde::de::DeserializeOwned;
use serde_json::{json, Value};
use tokio::{sync::Mutex, time::Instant};

use super::{queries, types::*};
use crate::infra::error::AnilistError;

pub const DEFAULT_API_URL: &str = "https://graphql.anilist.co";

/// Minimum gap between two calls: 30 per minute, a third of AniList's normal limit (90/min) and
/// equal to its limit when degraded.
const MIN_SPACING: Duration = Duration::from_secs(2);

/// Single process-wide queue: each call waits its turn, and a 429 pushes everyone's turn back.
#[derive(Debug)]
struct RateGate {
    next_allowed: Mutex<Instant>,
    spacing: Duration,
}

impl RateGate {
    async fn wait(&self) {
        let mut next_allowed = self.next_allowed.lock().await;
        let now = Instant::now();
        if *next_allowed > now {
            tokio::time::sleep_until(*next_allowed).await;
        }
        *next_allowed = Instant::now() + self.spacing;
    }

    async fn pause(&self, duration: Duration) {
        let mut next_allowed = self.next_allowed.lock().await;
        *next_allowed = Instant::now() + duration;
    }
}

#[derive(Debug, Clone)]
pub struct AnilistClient {
    http: reqwest::Client,
    api_url: String,
    gate: Arc<RateGate>,
    /// How many requests this process has made. The sync stores the difference in `sync_runs`.
    requests: Arc<AtomicU64>,
}

impl AnilistClient {
    pub fn new(api_url: impl Into<String>) -> Self {
        Self::with_spacing(api_url, MIN_SPACING)
    }

    /// Tests use zero spacing so they do not wait 2 s between calls.
    pub fn with_spacing(api_url: impl Into<String>, spacing: Duration) -> Self {
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(30))
            .user_agent(concat!("acerola-sync/", env!("CARGO_PKG_VERSION")))
            .build()
            .expect("Erro ao criar o cliente HTTP do AniList");

        Self {
            http,
            api_url: api_url.into(),
            gate: Arc::new(RateGate { next_allowed: Mutex::new(Instant::now()), spacing }),
            requests: Arc::new(AtomicU64::new(0)),
        }
    }

    async fn request<T: DeserializeOwned>(
        &self, token: Option<&str>, query: &str, variables: Value,
    ) -> Result<T, AnilistError> {
        self.gate.wait().await;
        self.requests.fetch_add(1, Ordering::Relaxed);

        let mut builder = self
            .http
            .post(&self.api_url)
            .header(header::ACCEPT, "application/json")
            .json(&json!({ "query": query, "variables": variables }));
        if let Some(token) = token {
            builder = builder.bearer_auth(token);
        }

        let response = builder.send().await?;
        let status = response.status();

        if status == StatusCode::TOO_MANY_REQUESTS {
            let retry_after_secs = response
                .headers()
                .get(header::RETRY_AFTER)
                .and_then(|value| value.to_str().ok())
                .and_then(|value| value.parse::<u64>().ok())
                .unwrap_or(60);
            tracing::warn!("[Anilist] Rate limited, pausing for {}s", retry_after_secs);
            self.gate.pause(Duration::from_secs(retry_after_secs)).await;
            return Err(AnilistError::RateLimited { retry_after_secs });
        }

        if status == StatusCode::UNAUTHORIZED {
            return Err(AnilistError::Unauthorized);
        }

        let body = response.text().await?;
        let parsed: GraphQlResponse<T> = match serde_json::from_str(&body) {
            Ok(parsed) => parsed,
            Err(error) if status.is_success() => {
                return Err(AnilistError::Decode(error.to_string()));
            },
            Err(_) => {
                return Err(AnilistError::Http {
                    status: status.as_u16(),
                    message: truncate(&body, 200),
                });
            },
        };

        let errors = parsed.errors.unwrap_or_default();
        // AniList answers 400 with "Invalid token" when the token expired or was revoked.
        if errors.iter().any(|error| error.status == Some(401) || error.message == "Invalid token")
        {
            return Err(AnilistError::Unauthorized);
        }

        match parsed.data {
            Some(data) if errors.is_empty() || status.is_success() => Ok(data),
            _ if status.is_server_error() => {
                Err(AnilistError::Http { status: status.as_u16(), message: join_errors(&errors) })
            },
            _ if !errors.is_empty() => Err(AnilistError::GraphQl(join_errors(&errors))),
            _ => Err(AnilistError::Http { status: status.as_u16(), message: "empty".into() }),
        }
    }

    pub fn requests_made(&self) -> u64 {
        self.requests.load(Ordering::Relaxed)
    }

    pub async fn viewer(&self, token: &str) -> Result<Viewer, AnilistError> {
        let data: ViewerData = self.request(Some(token), &queries::viewer(), json!({})).await?;
        Ok(data.viewer)
    }

    /// The user's whole list of one type (`ANIME`/`MANGA`), joining all the chunks.
    pub async fn media_list(
        &self, token: &str, user_id: i64, media_type: &str,
    ) -> Result<Vec<MediaListEntry>, AnilistError> {
        let query = queries::media_list_collection();
        let mut entries = Vec::new();
        let mut chunk = 1;

        loop {
            let data: MediaListCollectionData = self
                .request(
                    Some(token),
                    &query,
                    json!({ "userId": user_id, "type": media_type, "chunk": chunk }),
                )
                .await?;

            let Some(collection) = data.media_list_collection else { break };
            entries.extend(
                collection
                    .lists
                    .into_iter()
                    .flatten()
                    .flat_map(|group| group.entries.into_iter().flatten()),
            );

            if !collection.has_next_chunk {
                break;
            }
            chunk += 1;
        }

        // A media may appear in more than one custom list.
        entries.sort_by_key(|entry| entry.media.id);
        entries.dedup_by_key(|entry| entry.media.id);
        Ok(entries)
    }

    /// One page of the most recent entries (anime and manga together). `page` starts at 1.
    pub async fn recently_updated(
        &self, token: &str, user_id: i64, page: u32,
    ) -> Result<(Vec<MediaListEntry>, bool), AnilistError> {
        let data: EntryPageData = self
            .request(
                Some(token),
                &queries::recently_updated_entries(),
                json!({ "userId": user_id, "page": page, "perPage": queries::PAGE_SIZE }),
            )
            .await?;
        let entries = data.page.media_list.into_iter().flatten().collect();
        Ok((entries, data.page.page_info.has_next_page))
    }

    /// One page (50) of a season's anime, most popular first. `page` starts at 1.
    pub async fn season(
        &self, token: Option<&str>, season: &str, year: i32, page: u32,
    ) -> Result<(Vec<Media>, bool), AnilistError> {
        let data: SeasonPageData = self
            .request(
                token,
                &queries::season_media(),
                json!({ "season": season, "year": year, "page": page, "perPage": queries::PAGE_SIZE }),
            )
            .await?;
        let media = data.page.media.into_iter().flatten().collect();
        Ok((media, data.page.page_info.has_next_page))
    }

    /// Next episode of airing media, up to 50 per call.
    pub async fn airing(&self, token: &str, ids: &[i64]) -> Result<Vec<AiringInfo>, AnilistError> {
        let data: AiringData = self
            .request(
                Some(token),
                &queries::airing_by_ids(),
                json!({ "ids": ids, "perPage": queries::PAGE_SIZE }),
            )
            .await?;
        Ok(data.page.media.into_iter().flatten().collect())
    }

    pub async fn save_entry(
        &self, token: &str, variables: Value,
    ) -> Result<MediaListEntry, AnilistError> {
        let data: SaveMediaListEntryData =
            self.request(Some(token), &queries::save_media_list_entry(), variables).await?;
        Ok(data.save_media_list_entry)
    }

    pub async fn delete_entry(&self, token: &str, entry_id: i64) -> Result<bool, AnilistError> {
        let data: DeleteMediaListEntryData = self
            .request(Some(token), &queries::delete_media_list_entry(), json!({ "id": entry_id }))
            .await?;
        Ok(data.delete_media_list_entry.and_then(|deleted| deleted.deleted).unwrap_or(false))
    }

    pub async fn search(
        &self, token: Option<&str>, search: &str, media_type: &str, per_page: u32,
    ) -> Result<Vec<Media>, AnilistError> {
        let data: SearchMediaData = self
            .request(
                token,
                &queries::search_media(),
                json!({ "search": search, "type": media_type, "perPage": per_page }),
            )
            .await?;
        Ok(data.page.media.into_iter().flatten().collect())
    }

    /// The full media and the user's entry on it (`media_list_entry`), in a single request.
    pub async fn media_with_entry(&self, token: &str, id: i64) -> Result<Media, AnilistError> {
        let data: MediaByIdData =
            self.request(Some(token), &queries::media_with_entry(), json!({ "id": id })).await?;
        data.media.ok_or_else(|| AnilistError::GraphQl("Media not found".into()))
    }

    pub async fn media_by_id(&self, token: Option<&str>, id: i64) -> Result<Media, AnilistError> {
        let data: MediaByIdData =
            self.request(token, &queries::media_by_id(), json!({ "id": id })).await?;
        data.media.ok_or_else(|| AnilistError::GraphQl("Media not found".into()))
    }
}

fn join_errors(errors: &[GraphQlError]) -> String {
    errors.iter().map(|error| error.message.as_str()).collect::<Vec<_>>().join("; ")
}

fn truncate(text: &str, max: usize) -> String {
    text.chars().take(max).collect()
}

#[cfg(test)]
mod tests {
    use wiremock::{
        matchers::{body_string_contains, method},
        Mock, MockServer, ResponseTemplate,
    };

    use super::*;

    async fn answering(response: ResponseTemplate) -> (MockServer, AnilistClient) {
        let server = MockServer::start().await;
        Mock::given(method("POST")).respond_with(response).mount(&server).await;
        let client = AnilistClient::with_spacing(server.uri(), Duration::ZERO);
        (server, client)
    }

    async fn viewer_error(response: ResponseTemplate) -> AnilistError {
        let (_server, client) = answering(response).await;
        client.viewer("token").await.unwrap_err()
    }

    fn entry(id: i64) -> Value {
        json!({
            "id": id, "status": "CURRENT", "progress": 1,
            "media": { "id": id, "type": "ANIME", "title": {} }
        })
    }

    #[tokio::test]
    async fn test_rate_limit_tells_the_wait_and_holds_the_next_call() {
        let (_server, client) =
            answering(ResponseTemplate::new(429).insert_header("Retry-After", "1")).await;
        let error = client.viewer("token").await.unwrap_err();
        assert!(matches!(error, AnilistError::RateLimited { retry_after_secs: 1 }));

        let start = Instant::now();
        let _ = client.viewer("token").await;
        assert!(start.elapsed() >= Duration::from_millis(900));
        assert_eq!(client.requests_made(), 2);
    }

    #[tokio::test]
    async fn test_rate_limit_without_header_waits_a_minute() {
        let error = viewer_error(ResponseTemplate::new(429)).await;
        assert!(matches!(error, AnilistError::RateLimited { retry_after_secs: 60 }));
    }

    #[tokio::test]
    async fn test_rejected_token_in_every_shape_anilist_uses() {
        let invalid = json!({ "errors": [{ "message": "Invalid token", "status": 400 }] });
        let by_status = json!({ "data": null, "errors": [{ "message": "x", "status": 401 }] });
        for response in [
            ResponseTemplate::new(401),
            ResponseTemplate::new(400).set_body_json(invalid),
            ResponseTemplate::new(200).set_body_json(by_status),
        ] {
            assert!(matches!(viewer_error(response).await, AnilistError::Unauthorized));
        }
    }

    #[tokio::test]
    async fn test_server_failure_is_transient_and_a_refused_query_is_not() {
        let html = viewer_error(ResponseTemplate::new(503).set_body_string("<html>")).await;
        assert!(matches!(&html, AnilistError::Http { status: 503, .. }) && html.is_transient());

        let body = json!({ "data": null, "errors": [{ "message": "down" }] });
        let graphql = viewer_error(ResponseTemplate::new(500).set_body_json(body)).await;
        assert!(matches!(&graphql, AnilistError::Http { status: 500, .. }));
        assert!(graphql.is_transient());

        let body = json!({ "data": null, "errors": [{ "message": "a" }, { "message": "b" }] });
        let refused = viewer_error(ResponseTemplate::new(400).set_body_json(body)).await;
        assert!(matches!(&refused, AnilistError::GraphQl(message) if message == "a; b"));
        assert!(!refused.is_transient());
    }

    #[tokio::test]
    async fn test_unexpected_success_body_is_a_decode_error() {
        let error = viewer_error(ResponseTemplate::new(200).set_body_string("not json")).await;
        assert!(matches!(error, AnilistError::Decode(_)));
    }

    #[tokio::test]
    async fn test_list_joins_the_chunks_without_repeating_a_media() {
        let server = MockServer::start().await;
        let chunk = |more: bool, ids: &[i64]| {
            let entries: Vec<Value> = ids.iter().map(|id| entry(*id)).collect();
            ResponseTemplate::new(200).set_body_json(json!({ "data": { "MediaListCollection": {
                "hasNextChunk": more, "lists": [{ "entries": entries }]
            } } }))
        };
        for (number, response) in [(1, chunk(true, &[3, 1])), (2, chunk(false, &[2, 3]))] {
            Mock::given(body_string_contains(format!("\"chunk\":{number}")))
                .respond_with(response)
                .expect(1)
                .mount(&server)
                .await;
        }
        let client = AnilistClient::with_spacing(server.uri(), Duration::ZERO);
        let list = client.media_list("token", 1, "ANIME").await.unwrap();
        assert_eq!(list.iter().map(|entry| entry.media.id).collect::<Vec<_>>(), [1, 2, 3]);
    }
}
