//! Unit tests for authentication commands.
//! These tests use an in‑memory SQLite database to avoid touching the real data.

use rusqlite::{Connection, params};
use std::sync::Mutex;
use tauri::State;

// Import the command functions directly.
use crate::commands::auth::{login, LoginPayload, UserSession};
use crate::database::DbConnection;

/// Helper to create a temporary in‑memory DB with the required schema and a test user.
fn setup_in_memory_db() -> DbConnection {
    let conn = Connection::open_in_memory().expect("failed to open in‑memory DB");
    // Minimal schema for authentication (usuarios and roles).
    conn.execute_batch(
        "
        CREATE TABLE roles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL
        );
        CREATE TABLE usuarios (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            rol_id INTEGER NOT NULL,
            estado TEXT NOT NULL,
            FOREIGN KEY (rol_id) REFERENCES roles(id)
        );
        INSERT INTO roles (nombre) VALUES ('admin');
        INSERT INTO usuarios (username, password_hash, rol_id, estado)
        VALUES ('test_user', '$argon2id$v=19$m=4096,t=3,p=1$VGVzdFNhdHVyYXRl$P9M6D+1O5gVg1xP3QzE2cQ', 1, 'A');
        "
    ).expect("failed to create schema");
    DbConnection { conn: Mutex::new(conn) }
}

#[test]
fn login_successful() {
    let db = setup_in_memory_db();
    let state = State::new(db);
    let payload = LoginPayload {
        username: "test_user".into(),
        password: "password123".into(), // matches the argon2 hash above
    };
    let result: Result<UserSession, String> = login(payload, state);
    assert!(result.is_ok(), "login should succeed");
    let session = result.unwrap();
    assert_eq!(session.username, "test_user");
    assert_eq!(session.role_name, "admin");
}

#[test]
fn login_wrong_password() {
    let db = setup_in_memory_db();
    let state = State::new(db);
    let payload = LoginPayload {
        username: "test_user".into(),
        password: "wrongpass".into(),
    };
    let result = login(payload, state);
    assert!(result.is_err(), "login should fail with wrong password");
    assert_eq!(result.unwrap_err(), "Contraseña incorrecta.");
}

#[test]
fn login_user_not_found() {
    let db = setup_in_memory_db();
    let state = State::new(db);
    let payload = LoginPayload {
        username: "nonexistent".into(),
        password: "any".into(),
    };
    let result = login(payload, state);
    assert!(result.is_err(), "login should fail for unknown user");
    assert_eq!(result.unwrap_err(), "Usuario no encontrado.");
}
