use serde::{Deserialize, Serialize};
use tauri::State;
use crate::database::DbConnection;
use argon2::{Argon2, PasswordHash, PasswordVerifier};
use chrono::Utc;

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

fn decode_vfp_password(obf: &str) -> String {
    let chars: Vec<char> = obf.chars().collect();
    let mut out = String::new();
    let mut i = 0;
    while i < chars.len() {
        let code = chars[i] as u32;
        if code >= 17 {
            if let Some(c) = char::from_u32(code - 17) {
                out.push(c);
            }
        }
        i += 2;
    }
    out
}

#[tauri::command]
pub fn login(
    payload: Option<LoginPayload>,
    username: Option<String>,
    password: Option<String>,
    state: State<DbConnection>,
) -> Result<UserSession, String> {
    let (user_in, pass_in) = if let Some(p) = payload {
        (p.username, p.password)
    } else {
        (
            username.unwrap_or_default(),
            password.unwrap_or_default(),
        )
    };

    let clean_user = user_in.trim();
    if clean_user.is_empty() {
        return Err("Ingrese el nombre de usuario.".to_string());
    }

    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT u.id, u.username, u.rol_id, r.nombre, u.password_hash, u.estado \
             FROM usuarios u \
             JOIN roles r ON u.rol_id = r.id \
             WHERE LOWER(u.username) = LOWER(?1)",
        )
        .map_err(|e| e.to_string())?;

    let user_row = stmt.query_row([clean_user], |row| {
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
        Ok((id, db_username, role_id, role_name, password_hash, estado)) => {
            if estado != "A" {
                return Err("Usuario desactivado. Contacte al administrador.".to_string());
            }
            let is_valid = if password_hash.starts_with("$argon2") {
                Argon2::default()
                    .verify_password(
                        pass_in.as_bytes(),
                        &PasswordHash::new(&password_hash).map_err(|e| e.to_string())?,
                    )
                    .is_ok()
            } else if password_hash.contains('û') {
                decode_vfp_password(&password_hash).eq_ignore_ascii_case(&pass_in)
            } else {
                password_hash == pass_in || password_hash.eq_ignore_ascii_case(&pass_in)
            };

            if is_valid {
                Ok(UserSession {
                    id,
                    username: db_username,
                    role_id,
                    role_name,
                    token: format!("session_{}_{}", id, Utc::now().timestamp()),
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
