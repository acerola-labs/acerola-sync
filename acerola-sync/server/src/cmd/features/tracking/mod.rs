use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};

use super::auth::AuthUser;
use crate::{
    bios::state::AppState,
    cmd::events::tracking::{CustomSiteRequest, HistoryQuery, MappingKeyQuery, MappingRequest},
    core::services::{
        custom_sites as custom_site_service,
        tracking::{self as tracking_service, ResolveInput, Resolved, TrackInput, TrackResult},
    },
    data::{
        models::tracking::{CustomSite, HistoryItem, SiteMapping},
        repositories::tracking as tracking_repository,
    },
    infra::error::AppError,
};

pub async fn resolve(
    State(state): State<AppState>, auth: AuthUser, Json(input): Json<ResolveInput>,
) -> Result<Json<Option<Resolved>>, AppError> {
    Ok(Json(tracking_service::resolve(&state, &auth.user, &input).await?))
}

pub async fn track(
    State(state): State<AppState>, auth: AuthUser, Json(input): Json<TrackInput>,
) -> Result<Json<TrackResult>, AppError> {
    Ok(Json(tracking_service::track(&state, &auth.user, &input).await?))
}

pub async fn save_mapping(
    State(state): State<AppState>, auth: AuthUser, Json(request): Json<MappingRequest>,
) -> Result<Json<SiteMapping>, AppError> {
    Ok(Json(
        tracking_service::correct_mapping(
            &state,
            &auth.user,
            &request.site,
            &request.identifier,
            request.media_id,
            &request.title,
        )
        .await?,
    ))
}

pub async fn delete_mapping(
    State(state): State<AppState>, auth: AuthUser, Query(query): Query<MappingKeyQuery>,
) -> Result<StatusCode, AppError> {
    tracking_repository::delete_mapping(
        &state.database_pool,
        auth.user.id,
        &query.site,
        &query.identifier,
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn history(
    State(state): State<AppState>, auth: AuthUser, Query(query): Query<HistoryQuery>,
) -> Result<Json<Vec<HistoryItem>>, AppError> {
    let limit = query.limit.unwrap_or(50).clamp(1, 500);
    Ok(Json(tracking_repository::recent_history(&state.database_pool, auth.user.id, limit).await?))
}

pub async fn list_custom_sites(
    State(state): State<AppState>, auth: AuthUser,
) -> Result<Json<Vec<CustomSite>>, AppError> {
    Ok(Json(tracking_repository::list_custom_sites(&state.database_pool, auth.user.id).await?))
}

pub async fn create_custom_site(
    State(state): State<AppState>, auth: AuthUser, Json(request): Json<CustomSiteRequest>,
) -> Result<Json<CustomSite>, AppError> {
    let input = request.as_input();
    let site = custom_site_service::prepare(&input)?;
    Ok(Json(
        tracking_repository::insert_custom_site(&state.database_pool, auth.user.id, &site).await?,
    ))
}

pub async fn update_custom_site(
    State(state): State<AppState>, auth: AuthUser, Path(id): Path<String>,
    Json(request): Json<CustomSiteRequest>,
) -> Result<Json<CustomSite>, AppError> {
    let input = request.as_input();
    let site = custom_site_service::prepare(&input)?;
    let id = parse_id(&id)?;
    Ok(Json(
        tracking_repository::update_custom_site(&state.database_pool, auth.user.id, id, &site)
            .await?,
    ))
}

pub async fn delete_custom_site(
    State(state): State<AppState>, auth: AuthUser, Path(id): Path<String>,
) -> Result<StatusCode, AppError> {
    tracking_repository::delete_custom_site(&state.database_pool, auth.user.id, parse_id(&id)?)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

fn parse_id(id: &str) -> Result<i64, AppError> {
    id.parse().map_err(|_| AppError::BadRequest("Invalid id.".into()))
}
