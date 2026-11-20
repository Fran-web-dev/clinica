use tauri::State;
use crate::database::{hash_password_argon2, DbConnection};
use crate::services::audit::log_action;
use crate::services::session::AuthState;
use crate::shared::types::{NewUser, UpdateUserPayload, User};

#[tauri::command]
pub fn get_users(state: State<DbConnection>, auth: State<AuthState>) -> Result<Vec<User>, String> {
    auth.require_roles(&[1])?;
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
pub fn create_user(
    new_user: NewUser,
    state: State<DbConnection>,
    auth: State<AuthState>,
) -> Result<i64, String> {
    let session = auth.require_roles(&[1])?;
    let clean_username = new_user.username.trim();
    if clean_username.is_empty() {
        return Err("El nombre de usuario es requerido.".to_string());
    }
    if new_user.password.trim().len() < 4 {
        return Err("La contraseña debe tener al menos 4 caracteres.".to_string());
    }

    let rol_id = new_user.rol_id.unwrap_or_else(|| match new_user.role.as_deref() {
        Some("1") | Some("Administrador") => 1,
        Some("2") | Some("Bioquímico / Laboratorista") => 2,
        _ => 3,
    });
    if !(1..=3).contains(&rol_id) {
        return Err("Rol inválido.".to_string());
    }

    let estado = new_user.estado.unwrap_or_else(|| "A".to_string());
    if estado != "A" && estado != "D" {
        return Err("Estado de usuario inválido.".to_string());
    }

    let hash = hash_password_argon2(&new_user.password)?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO usuarios (username, rol_id, password_hash, estado) VALUES (?1, ?2, ?3, ?4)",
        (clean_username, rol_id, hash, estado),
    )
    .map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    log_action(&conn, session.user_id, "create_user", clean_username);
    Ok(id)
}

#[tauri::command]
pub fn update_user(
    user: UpdateUserPayload,
    state: State<DbConnection>,
    auth: State<AuthState>,
) -> Result<bool, String> {
    let session = auth.require_roles(&[1])?;
    let clean_username = user.username.trim();
    if clean_username.is_empty() {
        return Err("El nombre de usuario es requerido.".to_string());
    }
    if !(1..=3).contains(&user.rol_id) {
        return Err("Rol inválido.".to_string());
    }
    if user.estado != "A" && user.estado != "D" {
        return Err("Estado de usuario inválido.".to_string());
    }

    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    if let Some(pw) = &user.password {
        if !pw.trim().is_empty() {
            if pw.trim().len() < 4 {
                return Err("La contraseña debe tener al menos 4 caracteres.".to_string());
            }
            let hash = hash_password_argon2(pw)?;
            conn.execute(
                "UPDATE usuarios SET username = ?1, rol_id = ?2, password_hash = ?3, estado = ?4 WHERE id = ?5",
                (clean_username, user.rol_id, hash, &user.estado, user.id),
            )
            .map_err(|e| e.to_string())?;
            log_action(&conn, session.user_id, "update_user", clean_username);
            return Ok(true);
        }
    }

    conn.execute(
        "UPDATE usuarios SET username = ?1, rol_id = ?2, estado = ?3 WHERE id = ?4",
        (clean_username, user.rol_id, &user.estado, user.id),
    )
    .map_err(|e| e.to_string())?;
    log_action(&conn, session.user_id, "update_user", clean_username);
    Ok(true)
}

#[tauri::command]
pub fn delete_user(
    user_id: i64,
    state: State<DbConnection>,
    auth: State<AuthState>,
) -> Result<bool, String> {
    let session = auth.require_roles(&[1])?;
    if user_id == session.user_id {
        return Err("No puede eliminar su propio usuario con sesión activa.".to_string());
    }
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
    log_action(&conn, session.user_id, "delete_user", &format!("Deleted user {}", user_id));
    Ok(true)
}
