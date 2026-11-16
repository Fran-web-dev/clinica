use tauri::State;
use crate::database::DbConnection;
use crate::shared::types::{User, NewUser, UpdateUserPayload};
use crate::services::audit::log_action;
use argon2::{Argon2, PasswordHasher};
use argon2::password_hash::SaltString;
use rand::thread_rng;

#[tauri::command]
pub fn get_users(state: State<DbConnection>) -> Result<Vec<User>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT u.id, u.legacy_id, u.username, u.rol_id, r.nombre, u.estado, u.created_at \
             FROM usuarios u \
             JOIN roles r ON u.rol_id = r.id \
             ORDER BY u.id ASC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(User {
                id: row.get(0)?,
                legacy_id: row.get(1)?,
                username: row.get(2)?,
                rol_id: row.get(3)?,
                rol_nombre: row.get(4)?,
                estado: row.get(5)?,
                created_at: row.get(6)?,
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
    let salt = SaltString::generate(&mut thread_rng());
    let argon2 = Argon2::default();
    let hash = argon2
        .hash_password(new_user.password.as_bytes(), &salt)
        .map_err(|e| e.to_string())?
        .to_string();

    let rol_id = new_user.rol_id.unwrap_or_else(|| match new_user.role.as_deref() {
        Some("1") | Some("Administrador") => 1,
        Some("2") | Some("Bioquímico / Laboratorista") => 2,
        _ => 3,
    });
    let estado = new_user.estado.unwrap_or_else(|| "A".to_string());

    conn.execute(
        "INSERT INTO usuarios (username, rol_id, password_hash, estado) VALUES (?1, ?2, ?3, ?4)",
        (&new_user.username, rol_id, hash, estado),
    )
    .map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    log_action(&conn, 0, "create_user", &new_user.username);
    Ok(id)
}

#[tauri::command]
pub fn update_user(user: UpdateUserPayload, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    if let Some(pw) = &user.password {
        if !pw.trim().is_empty() {
            let salt = SaltString::generate(&mut thread_rng());
            let hash = Argon2::default()
                .hash_password(pw.as_bytes(), &salt)
                .map_err(|e| e.to_string())?
                .to_string();
            conn.execute(
                "UPDATE usuarios SET username = ?1, rol_id = ?2, password_hash = ?3, estado = ?4 WHERE id = ?5",
                (&user.username, user.rol_id, hash, &user.estado, user.id),
            )
            .map_err(|e| e.to_string())?;
            log_action(&conn, 0, "update_user", &user.username);
            return Ok(true);
        }
    }

    conn.execute(
        "UPDATE usuarios SET username = ?1, rol_id = ?2, estado = ?3 WHERE id = ?4",
        (&user.username, user.rol_id, &user.estado, user.id),
    )
    .map_err(|e| e.to_string())?;
    log_action(&conn, 0, "update_user", &user.username);
    Ok(true)
}

#[tauri::command]
pub fn delete_user(user_id: i64, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    for table in [
        "ordenes",
        "resultados_heces",
        "resultados_orina",
        "resultados_hematologia",
        "resultados_quimica",
        "resultados_bacteriologia",
        "resultados_diversos",
    ] {
        let sql = format!("UPDATE {} SET usuario_id = NULL WHERE usuario_id = ?1", table);
        let _ = conn.execute(&sql, [user_id]);
    }
    conn.execute("DELETE FROM usuarios WHERE id = ?1", [user_id])
        .map_err(|e| e.to_string())?;
    log_action(&conn, 0, "delete_user", &format!("Deleted user {}", user_id));
    Ok(true)
}
