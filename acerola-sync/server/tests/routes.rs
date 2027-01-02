//! Session, search and removal routes against a real Postgres and a simulated AniList (wiremock).
//! The long flows (sync, tracking, schedule) are in `flows.rs`.

mod support;

use std::time::Duration;

use acerola_sync_lib::{
    bios::{self, AppState},
    infra::anilist::AnilistClient,
};
use anyhow::Result;
use axum::{http::Method, Router};
use serde_json::{json, Value};
use support::*;
use wiremock::{MockServer, ResponseTemplate};

fn ok(body: Value) -> ResponseTemplate {
    ResponseTemplate::new(200).set_body_json(body)
}

/// Logged in, with one anime on the list and no AniList answer left mounted.
async fn logged_in(db: &TestDb, anilist: &MockServer) -> (Router, String) {
    mock_graphql(anilist, "Viewer", ok(viewer())).await;
    let list = vec![entry(1, "CURRENT", 3, media(100, "ANIME", "Sousou no Frieren", Some(28)))];
    mock_graphql(anilist, "MediaListCollection", ok(collection(list))).await;
    let app = app_with(db.pool.clone(), anilist);
    let token = login(&app).await;
    wait_sync_idle(&app, &token).await;
    anilist.reset().await;
    (app, token)
}

async fn requests(anilist: &MockServer) -> usize {
    anilist.received_requests().await.unwrap().len()
}

#[tokio::test]
async fn test_login_refuses_an_empty_or_rejected_token() -> Result<()> {
    let Some(db) = TestDb::create().await else { return Ok(()) };
    let anilist = MockServer::start().await;
    let app = app_with(db.pool.clone(), &anilist);

    let blank = Some(json!({ "accessToken": "  ", "device": "test" }));
    let (status, body) = call(&app, Method::POST, "/auth/login", None, blank).await;
    assert_eq!((status, body["errorType"].as_str()), (400, Some("bad_request")));
    assert_eq!(requests(&anilist).await, 0);

    let rejected = ResponseTemplate::new(400)
        .set_body_json(json!({ "errors": [{ "message": "Invalid token" }] }));
    mock_graphql(&anilist, "Viewer", rejected).await;
    let expired = Some(json!({ "accessToken": "expired", "device": "test" }));
    let (status, body) = call(&app, Method::POST, "/auth/login", None, expired).await;
    assert_eq!((status, body["errorType"].as_str()), (401, Some("anilist_unauthorized")));

    db.drop().await;
    Ok(())
}

#[tokio::test]
async fn test_locked_instance_only_accepts_its_user() -> Result<()> {
    let Some(db) = TestDb::create().await else { return Ok(()) };
    let anilist = MockServer::start().await;
    mock_graphql(&anilist, "Viewer", ok(viewer())).await;
    let app = bios::build(AppState::new(
        db.pool.clone(),
        AnilistClient::with_spacing(anilist.uri(), Duration::ZERO),
        ENCRYPTION_KEY,
        "12345".to_string(),
        Some(VIEWER_ID + 1),
    ));

    let credentials = Some(json!({ "accessToken": "token", "device": "test" }));
    let (status, body) = call(&app, Method::POST, "/auth/login", None, credentials).await;
    assert_eq!(status, 403, "{body}");
    let (users,): (i64,) = sqlx::query_as("SELECT count(*) FROM users").fetch_one(&db.pool).await?;
    assert_eq!(users, 0);

    db.drop().await;
    Ok(())
}

#[tokio::test]
async fn test_logout_ends_only_that_session() -> Result<()> {
    let Some(db) = TestDb::create().await else { return Ok(()) };
    let anilist = MockServer::start().await;
    let (app, first) = logged_in(&db, &anilist).await;
    mock_graphql(&anilist, "Viewer", ok(viewer())).await;
    let second = login(&app).await;

    let (status, _) = call(&app, Method::POST, "/auth/logout", Some(&first), None).await;
    assert_eq!(status, 204);
    assert_eq!(call(&app, Method::GET, "/me", Some(&first), None).await.0, 401);
    assert_eq!(call(&app, Method::GET, "/me", Some(&second), None).await.0, 200);

    db.drop().await;
    Ok(())
}

#[tokio::test]
async fn test_search_asks_anilist_only_when_needed() -> Result<()> {
    let Some(db) = TestDb::create().await else { return Ok(()) };
    let anilist = MockServer::start().await;
    let (app, token) = logged_in(&db, &anilist).await;
    let token = Some(token.as_str());

    let (status, hits) = call(&app, Method::GET, "/media/search?q=%20", token, None).await;
    assert_eq!((status, hits), (200, json!([])));
    assert_eq!(requests(&anilist).await, 0);

    // Asked for: what was already in the mirror does not repeat, and the new one joins it.
    let found = vec![
        media(100, "ANIME", "Sousou no Frieren", Some(28)),
        media(101, "ANIME", "Sousou no Frieren 2", Some(12)),
    ];
    let page =
        json!({ "data": { "Page": { "pageInfo": { "hasNextPage": false }, "media": found } } });
    mock_graphql(&anilist, "\"search\":", ok(page)).await;
    let remote = "/media/search?q=frieren&mediaType=ANIME&remote=true";
    let (_, hits) = call(&app, Method::GET, remote, token, None).await;
    let summary: Vec<_> = hits
        .as_array()
        .unwrap()
        .iter()
        .map(|hit| (hit["media"]["id"].as_i64().unwrap(), hit["source"].as_str().unwrap()))
        .collect();
    assert_eq!(summary, [(100, "LOCAL"), (101, "ANILIST")]);
    assert_eq!(hits[0]["entry"]["progress"], 3);
    assert!(hits[1]["entry"].is_null());

    db.drop().await;
    Ok(())
}

#[tokio::test]
async fn test_search_with_anilist_down_keeps_what_the_mirror_has() -> Result<()> {
    let Some(db) = TestDb::create().await else { return Ok(()) };
    let anilist = MockServer::start().await;
    let (app, token) = logged_in(&db, &anilist).await;
    let token = Some(token.as_str());
    mock_graphql(&anilist, "\"search\":", ResponseTemplate::new(503)).await;

    let remote = "/media/search?q=frieren&mediaType=ANIME&remote=true";
    let (status, hits) = call(&app, Method::GET, remote, token, None).await;
    assert_eq!((status, hits.as_array().unwrap().len()), (200, 1));

    // Nothing in the mirror: there is nothing to show, so the failure reaches the screen.
    let (status, body) =
        call(&app, Method::GET, "/media/search?q=zzzzzz&mediaType=ANIME", token, None).await;
    assert_eq!((status, body["errorType"].as_str()), (502, Some("anilist_error")));

    db.drop().await;
    Ok(())
}

#[tokio::test]
async fn test_entry_only_leaves_the_mirror_after_leaving_anilist() -> Result<()> {
    let Some(db) = TestDb::create().await else { return Ok(()) };
    let anilist = MockServer::start().await;
    let (app, token) = logged_in(&db, &anilist).await;
    let token = Some(token.as_str());

    mock_graphql(&anilist, "DeleteMediaListEntry", ResponseTemplate::new(503)).await;
    assert_eq!(call(&app, Method::DELETE, "/entries/100", token, None).await.0, 502);
    let (_, entries) = call(&app, Method::GET, "/entries", token, None).await;
    assert_eq!(entries.as_array().unwrap().len(), 1);

    anilist.reset().await;
    let deleted = json!({ "data": { "DeleteMediaListEntry": { "deleted": true } } });
    mock_graphql(&anilist, "DeleteMediaListEntry", ok(deleted)).await;
    assert_eq!(call(&app, Method::DELETE, "/entries/100", token, None).await.0, 204);
    let (_, entries) = call(&app, Method::GET, "/entries", token, None).await;
    assert_eq!(entries, json!([]));

    // Gone already: the extension treats this 404 as done.
    let (status, body) = call(&app, Method::DELETE, "/entries/100", token, None).await;
    assert_eq!((status, body["errorType"].as_str()), (404, Some("not_found")));

    db.drop().await;
    Ok(())
}

#[tokio::test]
async fn test_media_details_cost_one_request_per_title() -> Result<()> {
    let Some(db) = TestDb::create().await else { return Ok(()) };
    let anilist = MockServer::start().await;
    let (app, token) = logged_in(&db, &anilist).await;
    let token = Some(token.as_str());
    let full = media(100, "ANIME", "Sousou no Frieren", Some(28));
    mock_graphql(&anilist, "Media", ok(json!({ "data": { "Media": full } }))).await;

    for _ in 0..2 {
        let (status, detail) = call(&app, Method::GET, "/media/100", token, None).await;
        assert_eq!(status, 200, "{detail}");
        assert_eq!(detail["media"]["id"], 100);
        assert_eq!(detail["entry"]["progress"], 3);
        assert_eq!(detail["visits"], json!([]));
    }
    assert_eq!(requests(&anilist).await, 1);

    db.drop().await;
    Ok(())
}

#[tokio::test]
async fn test_custom_site_and_mapping_can_be_removed() -> Result<()> {
    let Some(db) = TestDb::create().await else { return Ok(()) };
    let anilist = MockServer::start().await;
    let (app, token) = logged_in(&db, &anilist).await;
    let token = Some(token.as_str());

    let site = json!({
        "name": "Leitor", "mediaType": "MANGA", "matchPattern": "https://leitor.test/*",
        "urlPattern": r"/(?<id>\w+)/(?<progress>\d+)", "titleSelector": null
    });
    let (status, site) = call(&app, Method::POST, "/custom-sites", token, Some(site)).await;
    assert_eq!(status, 200, "{site}");
    let path = format!("/custom-sites/{}", site["id"].as_str().unwrap());
    assert_eq!(call(&app, Method::DELETE, &path, token, None).await.0, 204);
    assert_eq!(call(&app, Method::GET, "/custom-sites", token, None).await.1, json!([]));
    assert_eq!(call(&app, Method::DELETE, "/custom-sites/abc", token, None).await.0, 400);

    let page =
        json!({ "site": "netflix", "identifier": "x1", "title": "zzzzzz", "mediaType": "ANIME" });
    let mapping =
        json!({ "site": "netflix", "identifier": "x1", "mediaId": 100, "title": "zzzzzz" });
    let (status, body) = call(&app, Method::PUT, "/track/mapping", token, Some(mapping)).await;
    assert_eq!(status, 200, "{body}");
    let (_, resolved) = call(&app, Method::POST, "/track/resolve", token, Some(page.clone())).await;
    assert_eq!(resolved["media"]["id"], 100);

    let key = "/track/mapping?site=netflix&identifier=x1";
    assert_eq!(call(&app, Method::DELETE, key, token, None).await.0, 204);
    let empty =
        json!({ "data": { "Page": { "pageInfo": { "hasNextPage": false }, "media": [] } } });
    mock_graphql(&anilist, "\"search\":", ok(empty)).await;
    let (status, resolved) = call(&app, Method::POST, "/track/resolve", token, Some(page)).await;
    assert_eq!((status, resolved), (200, Value::Null));

    db.drop().await;
    Ok(())
}
