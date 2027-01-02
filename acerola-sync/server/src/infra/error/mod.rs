use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde::Serialize;
use thiserror::Error;

pub mod db;

#[derive(Debug, Error)]
pub enum DbError {
    #[error("Record not found.")]
    NotFound,

    #[error("Unique constraint violation.")]
    UniqueViolation,

    #[error("Foreign key constraint violation.")]
    ForeignKeyViolation,

    #[error("Check constraint violation.")]
    CheckViolation,

    #[error("Timeout while connecting to the database.")]
    Timeout,

    #[error("Migration failed: {0}")]
    Migration(sqlx::migrate::MigrateError),

    #[error("Internal database error: {0}")]
    Internal(sqlx::Error),
}

#[derive(Debug, Error)]
pub enum EnvError {
    #[error("Missing environment variable: {0}")]
    Missing(&'static str),

    #[error("Invalid environment variable: {0}")]
    Invalid(&'static str),
}

#[derive(Debug, Error)]
pub enum CryptoError {
    #[error("Failed to encrypt the value.")]
    Encrypt,

    #[error("Failed to decrypt the value.")]
    Decrypt,
}

#[derive(Debug, Error)]
pub enum AnilistError {
    #[error("Network error talking to AniList: {0}")]
    Network(#[from] reqwest::Error),

    #[error("AniList rate limit reached; retry in {retry_after_secs}s.")]
    RateLimited { retry_after_secs: u64 },

    #[error("The AniList token was rejected.")]
    Unauthorized,

    #[error("AniList answered {status}: {message}")]
    Http { status: u16, message: String },

    #[error("AniList returned an error: {0}")]
    GraphQl(String),

    #[error("Unexpected AniList response: {0}")]
    Decode(String),
}

impl AnilistError {
    /// Transient failure: worth storing locally as pending and resending later.
    pub fn is_transient(&self) -> bool {
        match self {
            AnilistError::Network(_) | AnilistError::RateLimited { .. } => true,
            AnilistError::Http { status, .. } => *status >= 500,
            _ => false,
        }
    }
}

/// Error returned by the routes. The body follows the extension's `ErrorPayload`.
#[derive(Debug, Error)]
pub enum AppError {
    #[error("Missing or invalid session.")]
    Unauthorized,

    #[error("{0}")]
    Forbidden(String),

    #[error("{0}")]
    NotFound(String),

    #[error("{0}")]
    BadRequest(String),

    #[error("{0}")]
    Conflict(String),

    #[error(transparent)]
    Anilist(#[from] AnilistError),

    #[error(transparent)]
    Db(#[from] DbError),

    #[error(transparent)]
    Crypto(#[from] CryptoError),
}

impl From<sqlx::Error> for AppError {
    fn from(err: sqlx::Error) -> Self {
        AppError::Db(DbError::from(err))
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ErrorBody {
    error_type: &'static str,
    message: String,
}

impl AppError {
    fn status_and_type(&self) -> (StatusCode, &'static str) {
        match self {
            AppError::Unauthorized => (StatusCode::UNAUTHORIZED, "unauthorized"),
            AppError::Forbidden(_) => (StatusCode::FORBIDDEN, "forbidden"),
            AppError::NotFound(_) | AppError::Db(DbError::NotFound) => {
                (StatusCode::NOT_FOUND, "not_found")
            },
            AppError::BadRequest(_) => (StatusCode::BAD_REQUEST, "bad_request"),
            AppError::Conflict(_) => (StatusCode::CONFLICT, "conflict"),
            AppError::Anilist(AnilistError::Unauthorized) => {
                (StatusCode::UNAUTHORIZED, "anilist_unauthorized")
            },
            AppError::Anilist(AnilistError::RateLimited { .. }) => {
                (StatusCode::SERVICE_UNAVAILABLE, "anilist_rate_limited")
            },
            AppError::Anilist(_) => (StatusCode::BAD_GATEWAY, "anilist_error"),
            AppError::Db(_) | AppError::Crypto(_) => {
                (StatusCode::INTERNAL_SERVER_ERROR, "internal")
            },
        }
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, error_type) = self.status_and_type();

        // Internal detail (SQL, key) stays in the log, never in the response body.
        let message = if status == StatusCode::INTERNAL_SERVER_ERROR {
            tracing::error!("[AppError] {:?}", self);
            "Internal server error.".to_string()
        } else {
            self.to_string()
        };

        (status, Json(ErrorBody { error_type, message })).into_response()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    async fn answer(error: AppError) -> (u16, serde_json::Value) {
        let response = error.into_response();
        let status = response.status().as_u16();
        let bytes = axum::body::to_bytes(response.into_body(), usize::MAX).await.unwrap();
        (status, serde_json::from_slice(&bytes).unwrap())
    }

    #[tokio::test]
    async fn test_each_error_has_its_status_and_type() {
        let http = |status| AnilistError::Http { status, message: "x".into() };
        for (error, status, error_type) in [
            (AppError::Unauthorized, 401, "unauthorized"),
            (AppError::Forbidden("x".into()), 403, "forbidden"),
            (AppError::NotFound("x".into()), 404, "not_found"),
            (DbError::NotFound.into(), 404, "not_found"),
            (AppError::BadRequest("x".into()), 400, "bad_request"),
            (AppError::Conflict("x".into()), 409, "conflict"),
            (AnilistError::Unauthorized.into(), 401, "anilist_unauthorized"),
            (AnilistError::RateLimited { retry_after_secs: 5 }.into(), 503, "anilist_rate_limited"),
            (http(503).into(), 502, "anilist_error"),
            (DbError::Timeout.into(), 500, "internal"),
            (CryptoError::Decrypt.into(), 500, "internal"),
        ] {
            let (got, body) = answer(error).await;
            assert_eq!((got, body["errorType"].as_str()), (status, Some(error_type)));
        }
    }

    #[tokio::test]
    async fn test_internal_detail_never_leaves_the_server() {
        let sql = sqlx::Error::Protocol("SELECT secret FROM users".into());
        let (status, body) = answer(DbError::Internal(sql).into()).await;
        assert_eq!(status, 500);
        assert_eq!(body["message"], "Internal server error.");

        let (_, body) = answer(AppError::BadRequest("name is required.".into())).await;
        assert_eq!(body["message"], "name is required.");
    }

    #[test]
    fn test_only_outside_failures_are_transient() {
        let http = |status| AnilistError::Http { status, message: String::new() };
        assert!(AnilistError::RateLimited { retry_after_secs: 1 }.is_transient());
        assert!(http(500).is_transient());
        assert!(!http(404).is_transient());
        assert!(!AnilistError::Unauthorized.is_transient());
        assert!(!AnilistError::GraphQl(String::new()).is_transient());
        assert!(!AnilistError::Decode(String::new()).is_transient());
    }
}
