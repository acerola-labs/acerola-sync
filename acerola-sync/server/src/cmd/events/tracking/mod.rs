use serde::Deserialize;

use crate::data::repositories::tracking::CustomSiteInput;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MappingRequest {
    pub site: String,
    pub identifier: String,
    pub media_id: i64,
    #[serde(default)]
    pub title: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MappingKeyQuery {
    pub site: String,
    pub identifier: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryQuery {
    pub limit: Option<i64>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomSiteRequest {
    pub name: String,
    pub media_type: String,
    /// Extension match pattern (`https://site.com/*`).
    pub match_pattern: String,
    /// Regex with the `id` and `progress` groups (and an optional `title`).
    pub url_pattern: String,
    pub title_selector: Option<String>,
    #[serde(default = "default_enabled")]
    pub enabled: bool,
    /// Site search, with `{title}` in place of the title.
    #[serde(default)]
    pub search_url: Option<String>,
    /// Where the number comes from: `url` (default), `title` or `selector`.
    #[serde(default = "default_progress_source")]
    pub progress_source: String,
    #[serde(default)]
    pub progress_selector: Option<String>,
    #[serde(default)]
    pub progress_pattern: Option<String>,
}

impl CustomSiteRequest {
    /// The fields as they came; `core::services::custom_sites` checks and cleans them.
    pub fn as_input(&self) -> CustomSiteInput<'_> {
        CustomSiteInput {
            name: &self.name,
            media_type: &self.media_type,
            match_pattern: &self.match_pattern,
            url_pattern: &self.url_pattern,
            title_selector: self.title_selector.as_deref(),
            enabled: self.enabled,
            search_url: self.search_url.as_deref(),
            progress_source: &self.progress_source,
            progress_selector: self.progress_selector.as_deref(),
            progress_pattern: self.progress_pattern.as_deref(),
        }
    }
}

fn default_progress_source() -> String {
    "url".into()
}

fn default_enabled() -> bool {
    true
}
