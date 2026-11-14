use serde::{Deserialize, Serialize};
use tauri::State;
use crate::database::DbConnection;

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Patient {
    pub id: Option<i64>,
    pub legacy_id: Option<i64>,
    pub nombres: String,
    pub apellidos: String,
    pub sexo: String,
    pub fecha_nacimiento: Option<String>,
    pub edad_anos: Option<i64>,
    pub edad_meses: Option<i64>,
    pub medico_id: Option<i64>,
    pub direccion: Option<String>,
    pub telefono: Option<String>,
    pub observaciones: Option<String>,
    pub created_at: Option<String>,
}

#[tauri::command]
pub fn get_patients(
    query: Option<String>,
    limit: Option<i64>,
    offset: Option<i64>,
    state: State<DbConnection>,
) -> Result<Vec<Patient>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let limit = limit.unwrap_or(100);
    let offset = offset.unwrap_or(0);

    let search_term = format!("%{}%", query.unwrap_or_default().trim());
    let mut stmt = conn
        .prepare(
            "SELECT id, legacy_id, nombres, apellidos, sexo, fecha_nacimiento, edad_anos, edad_meses, \
                    medico_id, direccion, telefono, observaciones, created_at \
             FROM pacientes \
             WHERE nombres LIKE ?1 OR apellidos LIKE ?1 OR (nombres || ' ' || apellidos) LIKE ?1 \
                   OR CAST(COALESCE(legacy_id, id) AS TEXT) LIKE ?1 \
             ORDER BY COALESCE(legacy_id, id) DESC \
             LIMIT ?2 OFFSET ?3",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(rusqlite::params![search_term, limit, offset], |row| {
            Ok(Patient {
                id: Some(row.get(0)?),
                legacy_id: row.get(1)?,
                nombres: row.get(2)?,
                apellidos: row.get(3)?,
                sexo: row.get(4)?,
                fecha_nacimiento: row.get(5)?,
                edad_anos: row.get(6)?,
                edad_meses: row.get(7)?,
                medico_id: row.get(8)?,
                direccion: row.get(9)?,
                telefono: row.get(10)?,
                observaciones: row.get(11)?,
                created_at: row.get(12)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut patients = Vec::new();
    for p in rows {
        patients.push(p.map_err(|e| e.to_string())?);
    }
    Ok(patients)
}

#[tauri::command]
pub fn create_patient(
    patient: Patient,
    state: State<DbConnection>,
) -> Result<i64, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let next_legacy: i64 = conn
        .query_row("SELECT COALESCE(MAX(COALESCE(legacy_id, id)), 70937) + 1 FROM pacientes", [], |r| r.get(0))
        .unwrap_or(70938);

    conn.execute(
        "INSERT INTO pacientes (legacy_id, nombres, apellidos, sexo, fecha_nacimiento, edad_anos, edad_meses, \
                                medico_id, direccion, telefono, observaciones) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
        (
            patient.legacy_id.unwrap_or(next_legacy),
            &patient.nombres,
            &patient.apellidos,
            &patient.sexo,
            &patient.fecha_nacimiento,
            &patient.edad_anos,
            &patient.edad_meses,
            &patient.medico_id,
            &patient.direccion,
            &patient.telefono,
            &patient.observaciones,
        ),
    )
    .map_err(|e| e.to_string())?;

    Ok(conn.last_insert_rowid())
}

#[tauri::command]
pub fn update_patient(
    patient: Patient,
    state: State<DbConnection>,
) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let id = patient
        .id
        .ok_or_else(|| "El ID del paciente es requerido para actualizar".to_string())?;

    conn.execute(
        "UPDATE pacientes SET nombres=?1, apellidos=?2, sexo=?3, fecha_nacimiento=?4, \
                edad_anos=?5, edad_meses=?6, medico_id=?7, direccion=?8, telefono=?9, observaciones=?10 \
         WHERE id=?11",
        (
            &patient.nombres,
            &patient.apellidos,
            &patient.sexo,
            &patient.fecha_nacimiento,
            &patient.edad_anos,
            &patient.edad_meses,
            &patient.medico_id,
            &patient.direccion,
            &patient.telefono,
            &patient.observaciones,
            &id,
        ),
    )
    .map_err(|e| e.to_string())?;

    Ok(true)
}

#[tauri::command]
pub fn delete_patient(
    patient_id: i64,
    state: State<DbConnection>,
) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM pacientes WHERE id = ?1", [patient_id])
        .map_err(|e| e.to_string())?;
    Ok(true)
}
