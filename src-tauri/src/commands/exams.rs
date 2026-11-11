use serde::{Deserialize, Serialize};
use tauri::State;
use crate::database::DbConnection;
use crate::shared::types::{Exam, NewExam};
use crate::services::audit::log_action;

#[tauri::command]
pub fn get_exams(state: State<DbConnection>) -> Result<Vec<Exam>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, code, name, description, fee FROM examenes ORDER BY id DESC")
        .map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], |row| {
        Ok(Exam {
            id: row.get(0)?,
            code: row.get(1)?,
            name: row.get(2)?,
            description: row.get(3)?,
            fee: row.get(4)?,
        })
    }).map_err(|e| e.to_string())?;
    let mut exams = Vec::new();
    for e in rows { exams.push(e.map_err(|e| e.to_string())?); }
    Ok(exams)
}

#[tauri::command]
pub fn create_exam(new_exam: NewExam, state: State<DbConnection>) -> Result<i64, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO examenes (code, name, description, fee) VALUES (?1, ?2, ?3, ?4)",
        (new_exam.code, new_exam.name, new_exam.description, new_exam.fee),
    ).map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    let _ = log_action(&conn, "create_exam", "system", &format!("Created exam {id}"));
    Ok(id)
}

#[tauri::command]
pub fn update_exam(exam: Exam, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE examenes SET code = ?1, name = ?2, description = ?3, fee = ?4 WHERE id = ?5",
        (exam.code, exam.name, exam.description, exam.fee, exam.id),
    ).map_err(|e| e.to_string())?;
    let _ = log_action(&conn, "update_exam", "system", &format!("Updated exam {}", exam.id));
    Ok(true)
}

#[tauri::command]
pub fn delete_exam(exam_id: i64, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM examenes WHERE id = ?1", [exam_id])
        .map_err(|e| e.to_string())?;
    let _ = log_action(&conn, "delete_exam", "system", &format!("Deleted exam {exam_id}"));
    Ok(true)
}
