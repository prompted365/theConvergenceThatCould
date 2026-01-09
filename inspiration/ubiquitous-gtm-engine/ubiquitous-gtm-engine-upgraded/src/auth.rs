use axum::http::StatusCode;
use jsonwebtoken::{decode, DecodingKey, Validation, Algorithm};
use serde::{Serialize, Deserialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct Claims { pub sub: String, pub role: String, pub exp: usize }

pub fn validate_jwt(token: &str) -> Result<Claims, StatusCode> {
    let secret = std::env::var("JWT_HS256_SECRET").unwrap_or_else(|_| "dev-secret".into());
    let data = decode::<Claims>(token, &DecodingKey::from_secret(secret.as_bytes()), &Validation::new(Algorithm::HS256))
        .map_err(|_| StatusCode::UNAUTHORIZED)?;
    Ok(data.claims)
}

pub fn role_allows(c: &Claims, needed: &str) -> bool {
    if needed == "viewer" { return true; }
    if needed == "ops" { return c.role == "ops" || c.role == "admin"; }
    if needed == "admin" { return c.role == "admin"; }
    false
}
