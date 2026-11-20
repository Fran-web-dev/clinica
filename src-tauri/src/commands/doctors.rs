use tauri::State;
use crate::database::DbConnection;
use crate::services::audit::log_action;
use crate::services::session::AuthState;
use crate::shared::types::{Doctor, NewDoctor};

#[tauri::command]
pub fn get_doctors(state: State<DbConnection>, auth: State<AuthState>) -> Result<Vec<Doctor>, String> {
    auth.require_auth()?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, legacy_id, nombres, apellidos, sexo, consultorio, direccion, \
                    telefono_consultorio, telefono_secundario, telefono_movil, estado \
             FROM medicos ORDER BY apellidos ASC, nombres ASC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(Doctor {
                id: row.get(0)?,
                legacy_id: row.get(1)?,
                nombres: row.get(2)?,
                apellidos: row.get(3)?,
                sexo: row.get(4)?,
                consultorio: row.get(5)?,
                direccion: row.get(6)?,
                telefono_consultorio: row.get(7)?,
                telefono_secundario: row.get(8)?,
                telefono_movil: row.get(9)?,
                estado: row.get(10)?,
            })
        })
        .map_err(|e| e.to_string())?;
    let mut doctors = Vec::new();
    for d in rows {
        doctors.push(d.map_err(|e| e.to_string())?);
    }
    Ok(doctors)
}

#[tauri::command]
pub fn create_doctor(new_doctor: NewDoctor, state: State<DbConnection>, auth: State<AuthState>) -> Result<i64, String> {
    let session = auth.require_roles(&[1, 2])?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO medicos (nombres, apellidos, sexo, consultorio, direccion, \
                              telefono_consultorio, telefono_secundario, telefono_movil, estado) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        (
            &new_doctor.nombres,
            &new_doctor.apellidos,
            &new_doctor.sexo,
            &new_doctor.consultorio,
            &new_doctor.direccion,
            &new_doctor.telefono_consultorio,
            &new_doctor.telefono_secundario,
            &new_doctor.telefono_movil,
            new_doctor.estado.as_deref().unwrap_or("A"),
        ),
    )
    .map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    log_action(&conn, session.user_id, "create_doctor", &format!("Created doctor {}", id));
    Ok(id)
}

#[tauri::command]
pub fn update_doctor(doctor: Doctor, state: State<DbConnection>, auth: State<AuthState>) -> Result<bool, String> {
    let session = auth.require_roles(&[1, 2])?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE medicos SET nombres = ?1, apellidos = ?2, sexo = ?3, consultorio = ?4, \
                direccion = ?5, telefono_consultorio = ?6, telefono_secundario = ?7, \
                telefono_movil = ?8, estado = ?9 WHERE id = ?10",
        (
            &doctor.nombres,
            &doctor.apellidos,
            &doctor.sexo,
            &doctor.consultorio,
            &doctor.direccion,
            &doctor.telefono_consultorio,
            &doctor.telefono_secundario,
            &doctor.telefono_movil,
            doctor.estado.as_deref().unwrap_or("A"),
            doctor.id,
        ),
    )
    .map_err(|e| e.to_string())?;
    log_action(&conn, session.user_id, "update_doctor", &format!("Updated doctor {}", doctor.id));
    Ok(true)
}

#[tauri::command]
pub fn delete_doctor(doctor_id: i64, state: State<DbConnection>, auth: State<AuthState>) -> Result<bool, String> {
    let session = auth.require_roles(&[1, 2])?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let _ = conn.execute("UPDATE pacientes SET medico_id = NULL WHERE medico_id = ?1", [doctor_id]);
    let _ = conn.execute("UPDATE ordenes SET medico_id = NULL WHERE medico_id = ?1", [doctor_id]);
    conn.execute("DELETE FROM medicos WHERE id = ?1", [doctor_id])
        .map_err(|e| e.to_string())?;
    log_action(&conn, session.user_id, "delete_doctor", &format!("Deleted doctor {}", doctor_id));
    Ok(true)
}
