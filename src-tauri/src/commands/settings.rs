use tauri::State;
use crate::database::DbConnection;
use crate::shared::types::ClinicSettings;
use crate::services::audit::log_action;

#[tauri::command]
pub fn get_settings(state: State<DbConnection>) -> Result<ClinicSettings, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let res = conn.query_row(
        "SELECT id, nombre, direccion, cod_regente, nombre_regente, \
                COALESCE(telefono, ''), COALESCE(fax, ''), COALESCE(ruta_logo, '') \
         FROM clinica_info ORDER BY id ASC LIMIT 1",
        [],
        |row| {
            Ok(ClinicSettings {
                id: row.get(0)?,
                nombre: row.get(1)?,
                direccion: row.get(2)?,
                cod_regente: row.get(3)?,
                nombre_regente: row.get(4)?,
                telefono: row.get(5)?,
                fax: row.get(6)?,
                ruta_logo: row.get(7)?,
            })
        },
    );

    match res {
        Ok(s) => Ok(s),
        Err(_) => Ok(ClinicSettings {
            id: 1,
            nombre: "LABORATORIO CLINICO MARIA AUXILIADORA - SALESIANOS".to_string(),
            direccion: "3a. Avenida Norte y Pasaje Don Rúa, San Salvador".to_string(),
            cod_regente: 1173,
            nombre_regente: "Lic. Margarita Lara Posada".to_string(),
            telefono: "2526-9734".to_string(),
            fax: "".to_string(),
            ruta_logo: "C:\\APLIOCON\\IMAGENES\\MARIA09.JPG".to_string(),
        }),
    }
}

#[tauri::command]
pub fn update_settings(settings: ClinicSettings, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let count: i64 = conn
        .query_row("SELECT count(*) FROM clinica_info", [], |r| r.get(0))
        .unwrap_or(0);

    if count == 0 {
        conn.execute(
            "INSERT INTO clinica_info (nombre, direccion, cod_regente, nombre_regente, telefono, fax, ruta_logo) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            (
                &settings.nombre,
                &settings.direccion,
                settings.cod_regente,
                &settings.nombre_regente,
                &settings.telefono,
                &settings.fax,
                &settings.ruta_logo,
            ),
        )
        .map_err(|e| e.to_string())?;
    } else {
        conn.execute(
            "UPDATE clinica_info SET nombre = ?1, direccion = ?2, cod_regente = ?3, \
                    nombre_regente = ?4, telefono = ?5, fax = ?6, ruta_logo = ?7, \
                    updated_at = CURRENT_TIMESTAMP WHERE id = (SELECT id FROM clinica_info ORDER BY id ASC LIMIT 1)",
            (
                &settings.nombre,
                &settings.direccion,
                settings.cod_regente,
                &settings.nombre_regente,
                &settings.telefono,
                &settings.fax,
                &settings.ruta_logo,
            ),
        )
        .map_err(|e| e.to_string())?;
    }

    log_action(&conn, 0, "update_settings", &settings.nombre);
    Ok(true)
}

#[tauri::command]
pub fn backup_database(state: State<DbConnection>) -> Result<String, String> {
    let backup_dir = std::path::PathBuf::from("backups");
    std::fs::create_dir_all(&backup_dir).map_err(|e| e.to_string())?;
    let ts = chrono::Utc::now().format("%Y%m%d_%H%M%S");
    let target = backup_dir.join(format!("apliocon_backup_{}.db", ts));
    std::fs::copy(&state.path, &target).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().to_string())
}
