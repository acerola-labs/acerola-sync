use regex::Regex;

use crate::{data::repositories::tracking::CustomSiteInput, infra::error::AppError};

/// What can be saved from what was typed: refuses what is wrong, trims the rest and drops what
/// does not apply to the chosen progress source.
pub fn prepare<'a>(site: &CustomSiteInput<'a>) -> Result<CustomSiteInput<'a>, AppError> {
    validate(site)?;
    Ok(CustomSiteInput {
        name: site.name.trim(),
        media_type: site.media_type,
        match_pattern: site.match_pattern.trim(),
        url_pattern: site.url_pattern,
        title_selector: trimmed(site.title_selector),
        enabled: site.enabled,
        search_url: trimmed(site.search_url),
        progress_source: site.progress_source,
        // Source in the URL: the number's selector and regex do not apply and are not stored.
        progress_selector: trimmed(site.progress_selector)
            .filter(|_| site.progress_source == "selector"),
        progress_pattern: trimmed(site.progress_pattern).filter(|_| site.progress_source != "url"),
    })
}

/// Checks the custom site's regex before saving: it runs in the extension, and a broken regex
/// would only show up there, silently.
fn validate(site: &CustomSiteInput<'_>) -> Result<(), AppError> {
    if site.name.trim().is_empty() {
        return Err(AppError::BadRequest("name is required.".into()));
    }
    if !["ANIME", "MANGA"].contains(&site.media_type) {
        return Err(AppError::BadRequest("mediaType must be ANIME or MANGA.".into()));
    }
    if !site.match_pattern.contains("://") || !site.match_pattern.ends_with('*') {
        return Err(AppError::BadRequest("matchPattern must look like https://site.com/*".into()));
    }
    let regex = Regex::new(site.url_pattern)
        .map_err(|error| AppError::BadRequest(format!("Invalid urlPattern: {error}")))?;
    let names: Vec<&str> = regex.capture_names().flatten().collect();
    // With the number outside the URL, the URL regex only needs to find the media.
    let from_url = site.progress_source == "url";
    let required: &[&str] = if from_url { &["id", "progress"] } else { &["id"] };
    for required in required {
        if !names.contains(required) {
            return Err(AppError::BadRequest(format!(
                "urlPattern needs a named group (?<{required}>...)."
            )));
        }
    }
    match site.progress_source {
        "url" | "title" => {},
        "selector" if trimmed(site.progress_selector).is_some() => {},
        "selector" => {
            return Err(AppError::BadRequest(
                "progressSelector is required when progressSource is selector.".into(),
            ));
        },
        _ => {
            return Err(AppError::BadRequest(
                "progressSource must be url, title or selector.".into(),
            ));
        },
    }
    if let Some(pattern) = trimmed(site.progress_pattern).filter(|_| !from_url) {
        Regex::new(pattern)
            .map_err(|error| AppError::BadRequest(format!("Invalid progressPattern: {error}")))?;
    }
    if let Some(url) = trimmed(site.search_url) {
        if !(url.starts_with("https://") || url.starts_with("http://")) || !url.contains("{title}")
        {
            return Err(AppError::BadRequest(
                "searchUrl must be an http(s) address with {title}.".into(),
            ));
        }
    }
    Ok(())
}

fn trimmed(value: Option<&str>) -> Option<&str> {
    value.map(str::trim).filter(|value| !value.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn request(url_pattern: &str) -> CustomSiteInput<'_> {
        CustomSiteInput {
            name: "Meu leitor",
            media_type: "MANGA",
            match_pattern: "https://leitor.exemplo.com/*",
            url_pattern,
            title_selector: None,
            enabled: true,
            search_url: None,
            progress_source: "url",
            progress_selector: None,
            progress_pattern: None,
        }
    }

    #[test]
    fn test_custom_site_search_url_needs_title_placeholder() {
        let mut site = request(r"/obra/(?<id>[^/]+)/(?<progress>\d+)");
        site.search_url = Some("https://leitor.exemplo.com/busca");
        assert!(validate(&site).is_err());
        site.search_url = Some("javascript:alert({title})");
        assert!(validate(&site).is_err());
        site.search_url = Some("https://leitor.exemplo.com/busca?q={title}");
        assert!(validate(&site).is_ok());
        site.search_url = Some("  ");
        assert!(validate(&site).is_ok());
    }

    #[test]
    fn test_custom_site_requires_id_and_progress_groups() {
        assert!(validate(&request(r"/obra/(?<id>[^/]+)/cap/(?<progress>\d+)")).is_ok());
        assert!(validate(&request(r"/obra/(?<id>[^/]+)/cap/\d+")).is_err());
        assert!(validate(&request(r"/obra/(?<id>[^/]+")).is_err());
    }

    #[test]
    fn test_custom_site_requires_match_pattern_with_wildcard() {
        let mut bad = request(r"/obra/(?<id>[^/]+)/cap/(?<progress>\d+)");
        bad.match_pattern = "leitor.exemplo.com";
        assert!(validate(&bad).is_err());
    }

    #[test]
    fn test_custom_site_progress_outside_url_only_needs_id_group() {
        let mut site = request(r"/read/(?<id>\d+)/\d+");
        assert!(validate(&site).is_err());
        site.progress_source = "title";
        site.progress_pattern = Some(r"Cap\.\s*(?<progress>\d+)");
        assert!(validate(&site).is_ok());
        site.progress_pattern = Some("(");
        assert!(validate(&site).is_err());
    }

    #[test]
    fn test_custom_site_selector_source_needs_selector() {
        let mut site = request(r"/read/(?<id>\d+)/\d+");
        site.progress_source = "selector";
        assert!(validate(&site).is_err());
        site.progress_selector = Some("header span");
        assert!(validate(&site).is_ok());
        site.progress_source = "html";
        assert!(validate(&site).is_err());
    }

    #[test]
    fn test_custom_site_url_source_drops_progress_fields() {
        let mut site = request(r"/obra/(?<id>[^/]+)/cap/(?<progress>\d+)");
        site.progress_selector = Some("span");
        site.progress_pattern = Some(r"\d+");
        let input = prepare(&site).unwrap();
        assert_eq!(input.progress_source, "url");
        assert!(input.progress_selector.is_none() && input.progress_pattern.is_none());
    }
}
