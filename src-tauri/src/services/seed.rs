use rusqlite::params;
use crate::database::DbConnection;
use crate::services::audit::log_action;
use argon2::{self, Config};

/// Seed the database with default roles and an admin user.
/// This is called after `init_database`.
pub fn seed_database(conn: &DbConnection) -> Result<(), crate::services::Error> {
    let db = conn.conn.lock().unwrap();

    // Roles are already created with INSERT OR IGNORE in init_database.
    // Insert admin user if it does not exist.
    let admin_exists: bool = db
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM usuarios WHERE username = 'admin')",
            [],
            |row| row.get(0),
        )
        .unwrap_or(false);

    if !admin_exists {
        // Simple seed password – must be changed after first login.
        let password = "admin123";
        let salt = b"static_salt"; // In production use a random per‑user salt.
        let config = Config::default();
        let hash = argon2::hash_encoded(password.as_bytes(), salt, &config)
            .map_err(|e| crate::services::Error::PasswordHash(e.to_string()))?;

        db.execute(
            "INSERT INTO usuarios (username, rol_id, password_hash, estado) VALUES (?1, 1, ?2, 'A')",
            params!["admin", hash],
        )?;

        // Audit log entry.
        log_action(&db, "seed", "admin", "Created default admin user")?;
    }

    Ok(())
}
