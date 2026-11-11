// src-tauri/src/services/auth.rs
use argon2::{self, Config};
use jsonwebtoken::{decode, encode, Algorithm, DecodingKey, EncodingKey, Header, Validation};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::time::{SystemTime, UNIX_EPOCH};
use crate::database::DbConnection;
use tauri::State;
use crate::services::audit::log_action;

// -----------------------------------------------------------------------------
// Configuration (could be loaded from a config file in a real app)
// -----------------------------------------------------------------------------
/// Session timeout in seconds (default 1 hour). Change as needed.
pub const SESSION_TIMEOUT: i64 = 60 * 60;
/// Secret key used to sign JWTs. In production this must be stored securely.
pub const JWT_SECRET: &str = "replace_this_with_a_secure_random_secret";

// -----------------------------------------------------------------------------
// JWT claims
// -----------------------------------------------------------------------------
#[derive(Debug, Serialize, Deserialize)]
struct Claims {
    sub: i64,          // user id
    role: String,      // role name
    exp: i64,          // expiration timestamp (unix epoch seconds)
}

// -----------------------------------------------------------------------------
// Public API
// -----------------------------------------------------------------------------
/// Verify a username/password pair and return a signed JWT token.
pub fn login_user(username: &str, password: &str, state: State<DbConnection>) -> Result<String, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    // Fetch user record
    let mut stmt = conn
        .prepare("SELECT id, password_hash, rol_id FROM usuarios WHERE username = ?1")
        .map_err(|e| e.to_string())?;
    let row = stmt
        .query_row(params![username], |row| {
            Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?, row.get::<_, i64>(2)?))
        })
        .map_err(|_| "Usuario o contraseña incorrectos".to_string())?;
    let (user_id, stored_hash, role_id) = row;

    // Verify password with Argon2id
    if !argon2::verify_encoded(&stored_hash, password.as_bytes())
        .map_err(|e| e.to_string())?
    {
        return Err("Usuario o contraseña incorrectos".to_string());
    }

    // Get role name
    let role_name: String = conn
        .query_row(
            "SELECT nombre FROM roles WHERE id = ?1",
            params![role_id],
            |r| r.get(0),
        )
        .map_err(|e| e.to_string())?;

    // Build JWT claims
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_secs() as i64;
    let claims = Claims {
        sub: user_id,
        role: role_name.clone(),
        exp: now + SESSION_TIMEOUT,
    };

    let token = encode(
        &Header::new(Algorithm::HS256),
        &claims,
        &EncodingKey::from_secret(JWT_SECRET.as_ref()),
    )
    .map_err(|e| e.to_string())?;

    // Audit the successful login
    let _ = log_action(&conn, "login", username, "User logged in");

    Ok(token)
}

/// Verify a JWT token and return the contained user id and role.
pub fn verify_session_token(token: &str, state: State<DbConnection>) -> Result<(i64, String), String> {
    let validation = Validation::new(Algorithm::HS256);
    let token_data = decode::<Claims>(
        token,
        &DecodingKey::from_secret(JWT_SECRET.as_ref()),
        &validation,
    )
    .map_err(|_| "Token inválido o expirado".to_string())?;
    let claims = token_data.claims;
    Ok((claims.sub, claims.role))
}

/// Refresh a token (optional). Returns a new token with extended expiry.
pub fn refresh_token(token: &str, state: State<DbConnection>) -> Result<String, String> {
    let (user_id, role) = verify_session_token(token, state)?;
    // Issue a new token with fresh expiry
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_secs() as i64;
    let claims = Claims {
        sub: user_id,
        role,
        exp: now + SESSION_TIMEOUT,
    };
    encode(
        &Header::new(Algorithm::HS256),
        &claims,
        &EncodingKey::from_secret(JWT_SECRET.as_ref()),
    )
    .map_err(|e| e.to_string())
}
