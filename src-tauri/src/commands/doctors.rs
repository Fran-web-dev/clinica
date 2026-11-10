use serde::{Deserialize, Serialize};
use tauri::State;
use crate::database::DbConnection;

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Doctor {
    pub id: i64,
    pub legacy_id: Option<i64>,
    pub nombres: String,
    pub apellidos: String,
    pub sexo: Option<String>,
    pub consultorio: Option<String>,
    pub telefono_consultorio: Option<String>,
    pub estado: Option<String>,
}

#[tauri::command]
pub fn get_doctors(state: State<DbConnection>) -> Result<Vec<Doctor>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn.prepare(
        "SELECT id, legacy_id, nombres, apellidos, sexo, consultorio, telefono_consultorio, estado 
         FROM medicos 
         ORDER BY apellidos, nombres"
    ).map_err(|e| e.to_string())?;

    let rows = stmt.query_map([], |row| {
        Ok(Doctor {
            id: row.get(0)?,
            legacy_id: row.get(1)?,
            nombres: row.get(2)?,
            apellidos: row.get(3)?,
            sexo: row.get(4)?,
            consultorio: row.get(5)?,
            telefono_consultorio: row.get(6)?,
            estado: row.get(7)?,
        })
    }).map_err(|e| e.to_string())?;

    let mut doctors = Vec::new();
    for d in rows {
        doctors.push(d.map_err(|e| e.to_string())?);
    }
    Ok(doctors)
}
