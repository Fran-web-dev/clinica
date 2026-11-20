pub fn log_action(conn: &rusqlite::Connection, user_id: i64, action: &str, details: &str) {
    let _ = conn.execute(
        "INSERT INTO audit_log (user_id, username, action, details) \
         VALUES (?1, COALESCE((SELECT username FROM usuarios WHERE id = ?1 LIMIT 1), 'sistema'), ?2, ?3)",
        rusqlite::params![user_id, action, details],
    );
}
