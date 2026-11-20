pub mod auth;
pub mod patients;
pub mod doctors;
pub mod dashboard;
pub mod users;
pub mod exams;
pub mod results;
pub mod reports;
pub mod settings;
pub mod migration;
pub mod sync;
use serde::Serialize;

#[derive(Serialize)]
pub struct AppInfo {
    pub name: String,
    pub version: String,
    pub description: String,
}

#[tauri::command]
pub fn get_app_info() -> AppInfo {
    AppInfo {
        name: "ClinicaSuite Pro".to_string(),
        version: "1.0.0".to_string(),
        description: "Sistema Clínico y de Laboratorio".to_string(),
    }
}

#[tauri::command]
pub fn ping_db(
    state: tauri::State<crate::database::DbConnection>,
    auth: tauri::State<crate::services::session::AuthState>,
) -> Result<String, String> {
    auth.require_auth()?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let count: i64 = conn
        .query_row("SELECT count(*) FROM pacientes", [], |row| row.get(0))
        .map_err(|e| e.to_string())?;
    Ok(format!("Conexión a SQLite activa. Total pacientes: {}", count))
}
