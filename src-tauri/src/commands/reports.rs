// Placeholder implementations for report commands
use crate::services::audit::log_action;
use crate::database::DbConnection;
use tauri::State;

#[tauri::command]
pub fn get_reports(state: State<DbConnection>) -> Result<String, String> {
    // TODO: implement actual DB query
    let _ = state; // suppress unused warning
    Ok("[]".to_string())
}

#[tauri::command]
pub fn create_report(state: State<DbConnection>, data: String) -> Result<String, String> {
    // placeholder: log action and return success
    let conn = &state.conn.lock().map_err(|e| e.to_string())?;
    let _ = log_action(conn, 0, "create_report", &data);
    Ok("Report created".to_string())
}

#[tauri::command]
pub fn delete_report(state: State<DbConnection>, report_id: i64) -> Result<String, String> {
    let conn = &state.conn.lock().map_err(|e| e.to_string())?;
    let _ = log_action(conn, 0, "delete_report", &format!("{}", report_id));
    Ok("Report deleted".to_string())
}
