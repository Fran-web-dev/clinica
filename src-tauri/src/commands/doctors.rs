use serde::{Deserialize, Serialize};
use tauri::State;
use crate::database::DbConnection;
use crate::shared::types::{Doctor, NewDoctor};
use crate::services::audit::log_action;

#[tauri::command]
pub fn get_doctors(state: State<DbConnection>) -> Result<Vec<Doctor>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, first_name, last_name, specialty, license_number, phone, email FROM medicos ORDER BY id DESC")
        .map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], |row| {
        Ok(Doctor {
            id: row.get(0)?,
            first_name: row.get(1)?,
            last_name: row.get(2)?,
            specialty: row.get(3)?,
            license_number: row.get(4)?,
            phone: row.get(5)?,
            email: row.get(6)?,
        })
    }).map_err(|e| e.to_string())?;
    let mut doctors = Vec::new();
    for d in rows { doctors.push(d.map_err(|e| e.to_string())?); }
    Ok(doctors)
}

#[tauri::command]
pub fn create_doctor(new_doctor: NewDoctor, state: State<DbConnection>) -> Result<i64, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO medicos (first_name, last_name, specialty, license_number, phone, email) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        (
            new_doctor.first_name,
            new_doctor.last_name,
            new_doctor.specialty,
            new_doctor.license_number,
            new_doctor.phone,
            new_doctor.email,
        ),
    ).map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    let _ = log_action(&conn, "create_doctor", "system", &format!("Created doctor {id}"));
    Ok(id)
}

#[tauri::command]
pub fn update_doctor(doctor: Doctor, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE medicos SET first_name = ?1, last_name = ?2, specialty = ?3, license_number = ?4, phone = ?5, email = ?6 WHERE id = ?7",
        (
            doctor.first_name,
            doctor.last_name,
            doctor.specialty,
            doctor.license_number,
            doctor.phone,
            doctor.email,
            doctor.id,
        ),
    ).map_err(|e| e.to_string())?;
    let _ = log_action(&conn, "update_doctor", "system", &format!("Updated doctor {}", doctor.id));
    Ok(true)
}

#[tauri::command]
pub fn delete_doctor(doctor_id: i64, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM medicos WHERE id = ?1", [doctor_id])
        .map_err(|e| e.to_string())?;
    let _ = log_action(&conn, "delete_doctor", "system", &format!("Deleted doctor {doctor_id}"));
    Ok(true)
}
