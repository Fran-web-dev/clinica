use serde::{Deserialize, Serialize};
use tauri::State;
use crate::database::DbConnection;
use crate::shared::types::{User, NewUser};
use crate::services::audit::log_action;
use argon2::{self, Argon2};
use argon2::PasswordHasher;
use argon2::PasswordVerifier;
use argon2::PasswordHash;

#[tauri::command]
pub fn get_users(state: State<DbConnection>) -> Result<Vec<User>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, username, password_hash, role, created_at, updated_at FROM usuarios ORDER BY id DESC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(User {
                id: row.get(0)?,
                username: row.get(1)?,
                password_hash: row.get(2)?,
                role: row.get(3)?,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut users = Vec::new();
    for u in rows {
        users.push(u.map_err(|e| e.to_string())?);
    }
    Ok(users)
}

#[tauri::command]
pub fn create_user(new_user: NewUser, state: State<DbConnection>) -> Result<i64, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    // hash password using Argon2
    let salt = b"static_salt"; // TODO: use a random per‑user salt
    let argon2 = argon2::Argon2::default();
    let hash = argon2
        .hash_password(new_user.password.as_bytes(), salt)
        .map_err(|e| e.to_string())?
        .to_string();
    conn.execute(
        "INSERT INTO usuarios (username, password_hash, role) VALUES (?1, ?2, ?3)",
        (new_user.username, hash, new_user.role),
    )
    .map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    // audit
    let _ = log_action(&conn, 0, "create_user", &new_user.username);
    Ok(id)
}

#[tauri::command]
pub fn update_user(user: User, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE usuarios SET username = ?1, password_hash = ?2, role = ?3, updated_at = CURRENT_TIMESTAMP WHERE id = ?4",
        (user.username, user.password_hash, user.role, user.id),
    )
    .map_err(|e| e.to_string())?;
    let _ = log_action(&conn, 0, "update_user", &user.username);
    Ok(true)
}

#[tauri::command]
pub fn delete_user(user_id: i64, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM usuarios WHERE id = ?1", [user_id])
        .map_err(|e| e.to_string())?;
    let _ = log_action(&conn, 0, "delete_user", &format!("Deleted user {}", user_id));
    Ok(true)
}
