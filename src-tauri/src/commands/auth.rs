use serde::{Deserialize, Serialize};
use tauri::State;
use crate::database::DbConnection;
use argon2::PasswordVerifier;
use argon2::PasswordHash;

#[derive(Deserialize)]
pub struct LoginPayload {
    pub username: String,
    pub password: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserSession {
    pub id: i64,
    pub username: String,
    pub role_id: i64,
    pub role_name: String,
    pub token: String,
}

#[tauri::command]
pub fn login(
    payload: LoginPayload,
    state: State<DbConnection>,
) -> Result<UserSession, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    
    let mut stmt = conn.prepare(
        "SELECT u.id, u.username, u.rol_id, r.nombre, u.password_hash, u.estado 
         FROM usuarios u 
         JOIN roles r ON u.rol_id = r.id 
         WHERE u.username = ?1"
    ).map_err(|e| e.to_string())?;

    let user_row = stmt.query_row([&payload.username], |row| {
        Ok((
            row.get::<_, i64>(0)?,
            row.get::<_, String>(1)?,
            row.get::<_, i64>(2)?,
            row.get::<_, String>(3)?,
            row.get::<_, String>(4)?,
            row.get::<_, String>(5)?,
        ))
    });

    match user_row {
        Ok((id, username, role_id, role_name, password_hash, estado)) => {
            if estado != "A" {
                return Err("Usuario desactivado. Contacte al administrador.".to_string());
            }

            // Verificación con Argon2id
            // En desarrollo o migración inicial si la contraseña coincide directamente o mediante argon2
            let is_valid = if password_hash.starts_with("$argon2") {
                argon2::Argon2::default()
                    .verify_password(
                        payload.password.as_bytes(),
                        &argon2::PasswordHash::new(&password_hash).map_err(|e| e.to_string())?
                    )
                    .is_ok()
            } else {
                // Fallback de compatibilidad durante migración previa
                password_hash == payload.password
            };

            if is_valid {
                Ok(UserSession {
                    id,
                    username,
                    role_id,
                    role_name,
                    token: format!("session_{}_{}", id, chrono::Utc::now().timestamp()),
                })
            } else {
                Err("Contraseña incorrecta.".to_string())
            }
        }
        Err(_) => Err("Usuario no encontrado.".to_string()),
    }
}

#[tauri::command]
pub fn verify_session(token: String) -> Result<bool, String> {
    Ok(!token.is_empty())
}
