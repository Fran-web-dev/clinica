use serde::{Deserialize, Serialize};
use tauri::State;
use crate::database::DbConnection;
use crate::services::audit::log_action;
use crate::services::session::AuthState;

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

fn strip_accents_lower(s: &str) -> String {
    s.chars()
        .map(|c| match c {
            'á' | 'à' | 'ä' | 'â' | 'Á' | 'À' | 'Ä' | 'Â' => 'a',
            'é' | 'è' | 'ë' | 'ê' | 'É' | 'È' | 'Ë' | 'Ê' => 'e',
            'í' | 'ì' | 'ï' | 'î' | 'Í' | 'Ì' | 'Ï' | 'Î' => 'i',
            'ó' | 'ò' | 'ö' | 'ô' | 'Ó' | 'Ò' | 'Ö' | 'Ô' => 'o',
            'ú' | 'ù' | 'ü' | 'û' | 'Ú' | 'Ù' | 'Ü' | 'Û' => 'u',
            'ñ' | 'Ñ' => 'n',
            _ => c.to_ascii_lowercase(),
        })
        .collect()
}

fn sql_unaccent(col: &str) -> String {
    format!(
        "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER({}), \
        'á','a'),'é','e'),'í','i'),'ó','o'),'ú','u'),'ñ','n'), \
        'Á','a'),'É','e'),'Í','i'),'Ó','o'),'Ú','u'),'Ñ','n')",
        col
    )
}

#[tauri::command]
pub fn get_patients(
    query: Option<String>,
    limit: Option<i64>,
    offset: Option<i64>,
    state: State<DbConnection>,
    auth: State<AuthState>,
) -> Result<Vec<Patient>, String> {
    auth.require_auth()?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    query_patients(&conn, query, limit.unwrap_or(100), offset.unwrap_or(0))
}

/// Consulta pacientes aplicando normalización de búsqueda y ocultando expedientes placeholder en la vista inicial.
pub(crate) fn query_patients(
    conn: &rusqlite::Connection,
    query: Option<String>,
    limit: i64,
    offset: i64,
) -> Result<Vec<Patient>, String> {
    let raw_norm = strip_accents_lower(query.unwrap_or_default().trim());
    let cleaned_code = raw_norm
        .trim_start_matches("codigo")
        .trim_start_matches("cod.")
        .trim_start_matches("cod")
        .trim()
        .trim_start_matches('#')
        .trim();
    let normalized_query = if raw_norm.starts_with("cod") || raw_norm.starts_with('#') {
        cleaned_code.to_string()
    } else {
        raw_norm
    };
    let is_empty_search = normalized_query.is_empty();
    let sql = if is_empty_search {
        "SELECT id, legacy_id, nombres, apellidos, sexo, fecha_nacimiento, edad_anos, edad_meses, \
                medico_id, direccion, telefono, observaciones, created_at \
         FROM pacientes \
         WHERE NOT (nombres = 'PACIENTE' AND apellidos LIKE 'EXPEDIENTE #%') \
         ORDER BY COALESCE(legacy_id, id) DESC \
         LIMIT ?1 OFFSET ?2"
            .to_string()
    } else {
        format!(
            "SELECT id, legacy_id, nombres, apellidos, sexo, fecha_nacimiento, edad_anos, edad_meses, \
                    medico_id, direccion, telefono, observaciones, created_at \
             FROM pacientes \
             WHERE ({} LIKE ?1 OR {} LIKE ?1 OR {} LIKE ?1 \
                    OR CAST(COALESCE(legacy_id, id) AS TEXT) LIKE ?1 \
                    OR {} LIKE ?1 OR {} LIKE ?1) \
             ORDER BY CASE WHEN nombres = 'PACIENTE' AND apellidos LIKE 'EXPEDIENTE #%' THEN 1 ELSE 0 END ASC, \
                      COALESCE(legacy_id, id) DESC \
             LIMIT ?2 OFFSET ?3",
            sql_unaccent("nombres"),
            sql_unaccent("apellidos"),
            sql_unaccent("(nombres || ' ' || apellidos)"),
            sql_unaccent("COALESCE(telefono, '')"),
            sql_unaccent("COALESCE(direccion, '')"),
        )
    };
    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let search_term = format!("%{}%", normalized_query);

    let map_row = |row: &rusqlite::Row<'_>| -> rusqlite::Result<Patient> {
        let fecha_nacimiento: Option<String> = row.get(5)?;
        let stored_edad_anos: Option<i64> = row.get(6)?;
        let stored_edad_meses: Option<i64> = row.get(7)?;
        let created_at: Option<String> = row.get(12)?;
        let (edad_anos, edad_meses) = crate::shared::resolve_display_age(
            stored_edad_anos,
            stored_edad_meses,
            fecha_nacimiento.as_deref(),
        );

        Ok(Patient {
            id: Some(row.get(0)?),
            legacy_id: row.get(1)?,
            nombres: row.get(2)?,
            apellidos: row.get(3)?,
            sexo: row.get(4)?,
            fecha_nacimiento,
            edad_anos,
            edad_meses,
            medico_id: row.get(8)?,
            direccion: row.get(9)?,
            telefono: row.get(10)?,
            observaciones: row.get(11)?,
            created_at,
        })
    };

    let mut patients = Vec::new();
    if is_empty_search {
        let rows = stmt
            .query_map(rusqlite::params![limit, offset], map_row)
            .map_err(|e| e.to_string())?;
        for p in rows {
            patients.push(p.map_err(|e| e.to_string())?);
        }
    } else {
        let rows = stmt
            .query_map(rusqlite::params![search_term, limit, offset], map_row)
            .map_err(|e| e.to_string())?;
        for p in rows {
            patients.push(p.map_err(|e| e.to_string())?);
        }
    }
    Ok(patients)
}

fn resolve_valid_medico_id(conn: &rusqlite::Connection, medico_id: Option<i64>) -> Option<i64> {
    let mid = medico_id?;
    if mid <= 0 {
        return None;
    }
    conn.query_row("SELECT id FROM medicos WHERE id = ?1 LIMIT 1", [mid], |r| r.get(0))
        .ok()
}

#[tauri::command]
pub fn create_patient(
    patient: Patient,
    state: State<DbConnection>,
    auth: State<AuthState>,
) -> Result<i64, String> {
    let session = auth.require_auth()?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let next_legacy: i64 = conn
        .query_row("SELECT COALESCE(MAX(COALESCE(legacy_id, id)), 70937) + 1 FROM pacientes", [], |r| r.get(0))
        .unwrap_or(70938);
    let valid_medico_id = resolve_valid_medico_id(&conn, patient.medico_id);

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
            &valid_medico_id,
            &patient.direccion,
            &patient.telefono,
            &patient.observaciones,
        ),
    )
    .map_err(|e| e.to_string())?;

    let id = conn.last_insert_rowid();
    log_action(&conn, session.user_id, "create_patient", &format!("Created patient {}", id));
    Ok(id)
}

#[tauri::command]
pub fn update_patient(
    patient: Patient,
    state: State<DbConnection>,
    auth: State<AuthState>,
) -> Result<bool, String> {
    let session = auth.require_auth()?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let id = patient
        .id
        .ok_or_else(|| "El ID del paciente es requerido para actualizar".to_string())?;
    let valid_medico_id = resolve_valid_medico_id(&conn, patient.medico_id);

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
            &valid_medico_id,
            &patient.direccion,
            &patient.telefono,
            &patient.observaciones,
            &id,
        ),
    )
    .map_err(|e| e.to_string())?;

    log_action(&conn, session.user_id, "update_patient", &format!("Updated patient {}", id));
    Ok(true)
}

#[tauri::command]
pub fn delete_patient(
    patient_id: i64,
    state: State<DbConnection>,
    auth: State<AuthState>,
) -> Result<bool, String> {
    let session = auth.require_roles(&[1, 2])?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;

    let (real_id, legacy_id): (i64, i64) = conn
        .query_row(
            "SELECT id, COALESCE(legacy_id, id) FROM pacientes WHERE id = ?1 OR legacy_id = ?1 LIMIT 1",
            [patient_id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .unwrap_or((patient_id, patient_id));

    let _ = conn.execute(
        "DELETE FROM antibiograma_detalle WHERE bacteriologia_id IN (SELECT id FROM resultados_bacteriologia WHERE paciente_id = ?1 OR paciente_id = ?2)",
        [real_id, legacy_id],
    );
    for table in [
        "ordenes",
        "resultados_heces",
        "resultados_orina",
        "resultados_hematologia",
        "resultados_quimica",
        "resultados_bacteriologia",
        "resultados_diversos",
    ] {
        let sql = format!("DELETE FROM {} WHERE paciente_id = ?1 OR paciente_id = ?2", table);
        let _ = conn.execute(&sql, [real_id, legacy_id]);
    }

    conn.execute(
        "DELETE FROM pacientes WHERE id = ?1 OR legacy_id = ?2",
        [real_id, legacy_id],
    )
    .map_err(|e| e.to_string())?;
    log_action(&conn, session.user_id, "delete_patient", &format!("Deleted patient {}", real_id));
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::Connection;

    #[test]
    fn empty_search_excludes_placeholders_and_ranks_real_patients_first() {
        let conn = Connection::open_in_memory().unwrap();
        crate::database::create_schema(&conn).unwrap();

        conn.execute(
            "INSERT INTO pacientes (id, legacy_id, nombres, apellidos, sexo, fecha_nacimiento, edad_anos) \
             VALUES (70937, 70937, 'ANA', 'GOMEZ', 'FEMENINO', '1990-05-10', 35)",
            [],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO pacientes (id, legacy_id, nombres, apellidos, sexo, fecha_nacimiento, edad_anos) \
             VALUES (82509, 82509, 'PACIENTE', 'EXPEDIENTE #82509', 'FEMENINO', NULL, NULL)",
            [],
        )
        .unwrap();

        let default_list = query_patients(&conn, None, 100, 0).unwrap();
        assert_eq!(default_list.len(), 1);
        assert_eq!(default_list[0].nombres, "ANA");
        assert!(default_list[0].edad_anos.unwrap_or(0) >= 36);

        let by_code = query_patients(&conn, Some("#82509".to_string()), 100, 0).unwrap();
        assert_eq!(by_code.len(), 1);
        assert_eq!(by_code[0].apellidos, "EXPEDIENTE #82509");

        let ranked = query_patients(&conn, Some("0".to_string()), 100, 0).unwrap();
        assert_eq!(ranked.len(), 2);
        assert_eq!(ranked[0].legacy_id, Some(70937));
        assert_eq!(ranked[1].legacy_id, Some(82509));
    }
}
