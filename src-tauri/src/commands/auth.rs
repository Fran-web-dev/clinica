use argon2::{Argon2, PasswordHash, PasswordVerifier};
use chrono::Utc;
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use tauri::State;
use crate::database::{decode_vfp_password, hash_password_argon2, DbConnection};
use crate::services::audit::log_action;
use crate::services::session::{generate_secure_token, ActiveSession, AuthState, SESSION_TTL_SECONDS};

#[derive(Deserialize)]
pub struct LoginPayload {
    pub username: String,
    pub password: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserSession {
    pub id: i64,
    pub username: String,
    pub role_id: i64,
    pub role_name: String,
    pub token: String,
}

pub fn authenticate_user(
    conn: &Connection,
    auth: &AuthState,
    user_in: &str,
    pass_in: &str,
) -> Result<UserSession, String> {
    let clean_user = user_in.trim();
    if clean_user.is_empty() || pass_in.is_empty() {
        return Err("Ingrese el nombre de usuario y la contraseña.".to_string());
    }

    // Bloqueo temporal por fuerza bruta aplicado en backend
    auth.check_lockout(clean_user)?;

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
    drop(stmt);

    match user_row {
        Ok((id, db_username, role_id, role_name, password_hash, estado)) => {
            if estado != "A" {
                let _ = auth.record_failed_attempt(clean_user);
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
                let decoded = decode_vfp_password(&password_hash);
                let ok = decoded.eq_ignore_ascii_case(pass_in);
                if ok {
                    if let Ok(upgraded) = hash_password_argon2(pass_in) {
                        let _ = conn.execute(
                            "UPDATE usuarios SET password_hash = ?1 WHERE id = ?2",
                            rusqlite::params![upgraded, id],
                        );
                    }
                }
                ok
            } else {
                false
            };

            if is_valid {
                auth.clear_failed_attempts(clean_user);
                let token = generate_secure_token();
                let active = ActiveSession {
                    user_id: id,
                    username: db_username.clone(),
                    role_id,
                    role_name: role_name.clone(),
                    token: token.clone(),
                    expires_at: Utc::now().timestamp() + SESSION_TTL_SECONDS,
                };
                auth.set_session(active)?;
                log_action(conn, id, "login", &format!("Inicio de sesión exitoso: {}", db_username));

                Ok(UserSession {
                    id,
                    username: db_username,
                    role_id,
                    role_name,
                    token,
                })
            } else {
                let (attempts, locked_until) = auth.record_failed_attempt(clean_user);
                log_action(
                    conn,
                    id,
                    "login_failed",
                    &format!("Intento fallido #{} para {}", attempts, clean_user),
                );
                if locked_until.is_some() {
                    Err("Acceso bloqueado temporalmente por 3 intentos fallidos. Espere 60 segundos.".to_string())
                } else {
                    Err("Usuario o contraseña incorrectos.".to_string())
                }
            }
        }
        Err(_) => {
            let (_attempts, locked_until) = auth.record_failed_attempt(clean_user);
            if locked_until.is_some() {
                Err("Acceso bloqueado temporalmente por 3 intentos fallidos. Espere 60 segundos.".to_string())
            } else {
                Err("Usuario o contraseña incorrectos.".to_string())
            }
        }
    }
}

#[tauri::command]
pub fn login(
    payload: Option<LoginPayload>,
    username: Option<String>,
    password: Option<String>,
    state: State<DbConnection>,
    auth: State<AuthState>,
) -> Result<UserSession, String> {
    let (user_in, pass_in) = if let Some(p) = payload {
        (p.username, p.password)
    } else {
        (
            username.unwrap_or_default(),
            password.unwrap_or_default(),
        )
    };
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    authenticate_user(&conn, &auth, &user_in, &pass_in)
}

#[tauri::command]
pub fn logout(state: State<DbConnection>, auth: State<AuthState>) -> Result<bool, String> {
    if let Some(prev) = auth.clear_session() {
        if let Ok(conn) = state.conn.lock() {
            log_action(&conn, prev.user_id, "logout", &format!("Cierre de sesión: {}", prev.username));
        }
    }
    Ok(true)
}

#[tauri::command]
pub fn verify_session(token: String, auth: State<AuthState>) -> Result<bool, String> {
    Ok(auth.verify_token(&token).is_some())
}

#[tauri::command]
pub fn get_verified_session(token: String, auth: State<AuthState>) -> Result<Option<UserSession>, String> {
    Ok(auth.verify_token(&token).map(|s| UserSession {
        id: s.user_id,
        username: s.username,
        role_id: s.role_id,
        role_name: s.role_name,
        token: s.token,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::migrate_plaintext_passwords_to_argon2;

    fn setup_auth_db() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE roles (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL);
             INSERT INTO roles VALUES (1, 'Administrador'), (2, 'Bioquímico'), (3, 'Digitador');
             CREATE TABLE usuarios (
                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                 legacy_id INTEGER UNIQUE,
                 username TEXT UNIQUE NOT NULL,
                 rol_id INTEGER NOT NULL REFERENCES roles(id),
                 password_hash TEXT NOT NULL,
                 estado TEXT NOT NULL DEFAULT 'A',
                 created_at TEXT DEFAULT CURRENT_TIMESTAMP
             );
             CREATE TABLE audit_log (
                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                 user_id INTEGER NOT NULL,
                 username TEXT,
                 action TEXT NOT NULL,
                 details TEXT,
                 created_at TEXT DEFAULT CURRENT_TIMESTAMP
             );
             INSERT INTO usuarios (legacy_id, username, rol_id, password_hash, estado) VALUES
             (5, 'doris', 2, 'doris', 'A'),
             (4, 'joel', 1, 'joel', 'D');",
        )
        .unwrap();
        migrate_plaintext_passwords_to_argon2(&conn);
        conn
    }

    #[test]
    fn authenticates_argon2_user_and_locks_out_after_three_failures() {
        let conn = setup_auth_db();
        let auth = AuthState::default();

        // 3 intentos fallidos bloquean el acceso aunque luego se ingrese la clave correcta
        assert!(authenticate_user(&conn, &auth, "doris", "mal1").is_err());
        assert!(authenticate_user(&conn, &auth, "doris", "mal2").is_err());
        assert!(authenticate_user(&conn, &auth, "doris", "mal3").is_err());
        let locked = authenticate_user(&conn, &auth, "doris", "doris");
        assert!(locked.is_err());
        assert!(locked.unwrap_err().contains("bloqueado"));

        // Nuevo AuthState permite login correcto y rechaza usuario deshabilitado o clave con mayúsculas erróneas
        let auth2 = AuthState::default();
        assert!(authenticate_user(&conn, &auth2, "joel", "joel").is_err());
        assert!(authenticate_user(&conn, &auth2, "doris", "DORIS").is_err());
        let ok = authenticate_user(&conn, &auth2, "doris", "doris").unwrap();
        assert_eq!(ok.role_id, 2);
        assert_eq!(ok.token.len(), 64);
    }
}
