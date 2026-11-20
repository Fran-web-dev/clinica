use std::collections::HashMap;
use std::sync::Mutex;
use chrono::Utc;
use rand::rngs::OsRng;
use rand::RngCore;

pub const SESSION_TTL_SECONDS: i64 = 30 * 60;
pub const MAX_FAILED_ATTEMPTS: u32 = 3;
pub const LOCKOUT_SECONDS: i64 = 60;

#[derive(Clone, Debug)]
pub struct ActiveSession {
    pub user_id: i64,
    pub username: String,
    pub role_id: i64,
    pub role_name: String,
    pub token: String,
    pub expires_at: i64,
}

#[derive(Clone, Debug, Default)]
pub struct FailedAttemptState {
    pub count: u32,
    pub locked_until: Option<i64>,
}

pub struct AuthState {
    pub session: Mutex<Option<ActiveSession>>,
    pub failed_attempts: Mutex<HashMap<String, FailedAttemptState>>,
}

impl Default for AuthState {
    fn default() -> Self {
        Self {
            session: Mutex::new(None),
            failed_attempts: Mutex::new(HashMap::new()),
        }
    }
}

pub fn generate_secure_token() -> String {
    let mut bytes = [0u8; 32];
    OsRng.fill_bytes(&mut bytes);
    let mut hex = String::with_capacity(64);
    for b in bytes {
        hex.push_str(&format!("{:02x}", b));
    }
    hex
}

fn constant_time_eq(a: &str, b: &str) -> bool {
    let ab = a.as_bytes();
    let bb = b.as_bytes();
    if ab.len() != bb.len() {
        return false;
    }
    let mut diff: u8 = 0;
    for (&x, &y) in ab.iter().zip(bb.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

impl AuthState {
    pub fn check_lockout(&self, username: &str) -> Result<(), String> {
        let key = username.trim().to_lowercase();
        let now = Utc::now().timestamp();
        let mut map = self.failed_attempts.lock().map_err(|e| e.to_string())?;
        if let Some(entry) = map.get_mut(&key) {
            if let Some(until) = entry.locked_until {
                if now < until {
                    let remaining = until - now;
                    return Err(format!(
                        "Acceso bloqueado temporalmente por 3 intentos fallidos. Espere {} segundos.",
                        remaining
                    ));
                } else {
                    entry.count = 0;
                    entry.locked_until = None;
                }
            }
        }
        Ok(())
    }

    pub fn record_failed_attempt(&self, username: &str) -> (u32, Option<i64>) {
        let key = username.trim().to_lowercase();
        let now = Utc::now().timestamp();
        if let Ok(mut map) = self.failed_attempts.lock() {
            let entry = map.entry(key).or_default();
            entry.count = entry.count.saturating_add(1);
            if entry.count >= MAX_FAILED_ATTEMPTS {
                let until = now + LOCKOUT_SECONDS;
                entry.locked_until = Some(until);
                return (entry.count, Some(until));
            }
            return (entry.count, None);
        }
        (1, None)
    }

    pub fn clear_failed_attempts(&self, username: &str) {
        let key = username.trim().to_lowercase();
        if let Ok(mut map) = self.failed_attempts.lock() {
            map.remove(&key);
        }
    }

    pub fn set_session(&self, session: ActiveSession) -> Result<(), String> {
        let mut guard = self.session.lock().map_err(|e| e.to_string())?;
        *guard = Some(session);
        Ok(())
    }

    pub fn clear_session(&self) -> Option<ActiveSession> {
        if let Ok(mut guard) = self.session.lock() {
            return guard.take();
        }
        None
    }

    pub fn verify_token(&self, token: &str) -> Option<ActiveSession> {
        if token.trim().is_empty() {
            return None;
        }
        let now = Utc::now().timestamp();
        let mut guard = self.session.lock().ok()?;
        let session = guard.as_mut()?;
        if now > session.expires_at {
            *guard = None;
            return None;
        }
        if !constant_time_eq(&session.token, token.trim()) {
            return None;
        }
        session.expires_at = now + SESSION_TTL_SECONDS;
        Some(session.clone())
    }

    pub fn require_auth(&self) -> Result<ActiveSession, String> {
        let now = Utc::now().timestamp();
        let mut guard = self.session.lock().map_err(|e| e.to_string())?;
        let Some(session) = guard.as_mut() else {
            return Err("Sesión no iniciada. Inicie sesión para continuar.".to_string());
        };
        if now > session.expires_at {
            *guard = None;
            return Err("La sesión ha expirado por inactividad. Inicie sesión nuevamente.".to_string());
        }
        session.expires_at = now + SESSION_TTL_SECONDS;
        Ok(session.clone())
    }

    pub fn require_roles(&self, allowed_roles: &[i64]) -> Result<ActiveSession, String> {
        let session = self.require_auth()?;
        if !allowed_roles.contains(&session.role_id) {
            return Err(format!(
                "Acceso denegado: su rol ({}) no tiene permisos para ejecutar esta operación.",
                session.role_name
            ));
        }
        Ok(session)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_session(role_id: i64, role_name: &str) -> ActiveSession {
        ActiveSession {
            user_id: 5,
            username: "doris".to_string(),
            role_id,
            role_name: role_name.to_string(),
            token: generate_secure_token(),
            expires_at: Utc::now().timestamp() + SESSION_TTL_SECONDS,
        }
    }

    #[test]
    fn rejects_unauthenticated_commands() {
        let auth = AuthState::default();
        assert!(auth.require_auth().is_err());
        assert!(auth.require_roles(&[1]).is_err());
    }

    #[test]
    fn enforces_role_based_access_control() {
        let auth = AuthState::default();
        auth.set_session(sample_session(3, "Asistente / Digitador"))
            .unwrap();

        assert!(auth.require_auth().is_ok());
        assert!(auth.require_roles(&[1]).is_err());
        assert!(auth.require_roles(&[1, 2]).is_err());
        assert!(auth.require_roles(&[1, 2, 3]).is_ok());
    }

    #[test]
    fn verifies_secure_token_and_rejects_forged_tokens() {
        let auth = AuthState::default();
        let sess = sample_session(1, "Administrador");
        let valid_token = sess.token.clone();
        assert_eq!(valid_token.len(), 64);

        auth.set_session(sess).unwrap();
        assert!(auth.verify_token(&valid_token).is_some());
        assert!(auth.verify_token("forged_token").is_none());
        assert!(auth.verify_token("session_1_1700000000").is_none());
    }

    #[test]
    fn enforces_backend_lockout_after_three_failures() {
        let auth = AuthState::default();
        assert!(auth.check_lockout("doris").is_ok());
        assert_eq!(auth.record_failed_attempt("doris").0, 1);
        assert!(auth.check_lockout("doris").is_ok());
        assert_eq!(auth.record_failed_attempt("doris").0, 2);
        assert!(auth.check_lockout("doris").is_ok());
        let (count, locked_until) = auth.record_failed_attempt("doris");
        assert_eq!(count, 3);
        assert!(locked_until.is_some());
        assert!(auth.check_lockout("DORIS").is_err());
    }
}
