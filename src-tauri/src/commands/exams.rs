use tauri::State;
use crate::database::DbConnection;
use crate::shared::types::{Exam, NewExam};
use crate::services::audit::log_action;

#[tauri::command]
pub fn get_exams(state: State<DbConnection>) -> Result<Vec<Exam>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, legacy_id, nombre, categoria, activo FROM cat_examenes ORDER BY id ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            let activo_int: i64 = row.get::<_, Option<i64>>(4)?.unwrap_or(1);
            Ok(Exam {
                id: row.get(0)?,
                legacy_id: row.get(1)?,
                nombre: row.get(2)?,
                categoria: row.get(3)?,
                activo: activo_int != 0,
            })
        })
        .map_err(|e| e.to_string())?;
    let mut exams = Vec::new();
    for e in rows {
        exams.push(e.map_err(|e| e.to_string())?);
    }
    Ok(exams)
}

#[tauri::command]
pub fn create_exam(new_exam: NewExam, state: State<DbConnection>) -> Result<i64, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let activo = if new_exam.activo.unwrap_or(true) { 1 } else { 0 };
    conn.execute(
        "INSERT INTO cat_examenes (nombre, categoria, activo) VALUES (?1, ?2, ?3)",
        (&new_exam.nombre, &new_exam.categoria, activo),
    )
    .map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    log_action(&conn, 0, "create_exam", &format!("Created exam {}", id));
    Ok(id)
}

#[tauri::command]
pub fn update_exam(exam: Exam, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let activo = if exam.activo { 1 } else { 0 };
    conn.execute(
        "UPDATE cat_examenes SET nombre = ?1, categoria = ?2, activo = ?3 WHERE id = ?4",
        (&exam.nombre, &exam.categoria, activo, exam.id),
    )
    .map_err(|e| e.to_string())?;
    log_action(&conn, 0, "update_exam", &format!("Updated exam {}", exam.id));
    Ok(true)
}

#[tauri::command]
pub fn delete_exam(exam_id: i64, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM cat_examenes WHERE id = ?1", [exam_id])
        .map_err(|e| e.to_string())?;
    log_action(&conn, 0, "delete_exam", &format!("Deleted exam {}", exam_id));
    Ok(true)
}
