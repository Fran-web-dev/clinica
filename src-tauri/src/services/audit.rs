//! Servicio de Auditoría y Registro de Actividades Clínicas

pub fn log_action(user_id: i64, action: &str, details: &str) {
    log::info!("AUDIT: User {} performed '{}': {}", user_id, action, details);
}
