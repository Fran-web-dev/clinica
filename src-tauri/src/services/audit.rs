// Simple audit logging service
pub fn log_action(_conn: &rusqlite::Connection, user_id: i64, action: &str, details: &str) {
    // In a real implementation, you would insert into an audit table.
    log::info!("AUDIT: User {} performed '{}': {}", user_id, action, details);
}