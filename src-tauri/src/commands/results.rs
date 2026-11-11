use serde::{Deserialize, Serialize};
use tauri::State;
use crate::database::DbConnection;
use crate::shared::types::{ExamResult, NewExamResult};
use crate::services::audit::log_action;

#[tauri::command]
pub fn get_results(state: State<DbConnection>) -> Result<Vec<ExamResult>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, patient_id, doctor_id, exam_id, performed_at, result_data, notes FROM resultados ORDER BY id DESC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], |row| {
        Ok(ExamResult {
            id: row.get(0)?,
            patient_id: row.get(1)?,
            doctor_id: row.get(2)?,
            exam_id: row.get(3)?,
            performed_at: row.get(4)?,
            result_data: row.get(5)?,
            notes: row.get(6)?,
        })
    }).map_err(|e| e.to_string())?;
    let mut results = Vec::new();
    for r in rows { results.push(r.map_err(|e| e.to_string())?); }
    Ok(results)
}

#[tauri::command]
pub fn create_result(new_result: NewExamResult, state: State<DbConnection>) -> Result<i64, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO resultados (patient_id, doctor_id, exam_id, performed_at, result_data, notes) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        (
            new_result.patient_id,
            new_result.doctor_id,
            new_result.exam_id,
            new_result.performed_at,
            new_result.result_data,
            new_result.notes,
        ),
    ).map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    let _ = log_action(&conn, "create_result", "system", &format!("Created result {id}"));
    Ok(id)
}

#[tauri::command]
pub fn update_result(result: ExamResult, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE resultados SET patient_id = ?1, doctor_id = ?2, exam_id = ?3, performed_at = ?4, result_data = ?5, notes = ?6 WHERE id = ?7",
        (
            result.patient_id,
            result.doctor_id,
            result.exam_id,
            result.performed_at,
            result.result_data,
            result.notes,
            result.id,
        ),
    ).map_err(|e| e.to_string())?;
    let _ = log_action(&conn, "update_result", "system", &format!("Updated result {}", result.id));
    Ok(true)
}

#[tauri::command]
pub fn delete_result(result_id: i64, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM resultados WHERE id = ?1", [result_id])
        .map_err(|e| e.to_string())?;
    let _ = log_action(&conn, "delete_result", "system", &format!("Deleted result {result_id}"));
    Ok(true)
}
