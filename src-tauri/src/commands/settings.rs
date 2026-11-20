use tauri::State;
use crate::database::DbConnection;
use crate::services::audit::log_action;
use crate::services::session::AuthState;
use crate::shared::types::ClinicSettings;

#[tauri::command]
pub fn get_settings(state: State<DbConnection>, auth: State<AuthState>) -> Result<ClinicSettings, String> {
    auth.require_auth()?;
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
pub fn update_settings(
    settings: ClinicSettings,
    state: State<DbConnection>,
    auth: State<AuthState>,
) -> Result<bool, String> {
    let session = auth.require_roles(&[1, 2])?;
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

    log_action(&conn, session.user_id, "update_settings", &settings.nombre);
    Ok(true)
}

pub fn create_backup_snapshot(
    conn: &rusqlite::Connection,
    db_path: &std::path::Path,
    prefix: &str,
) -> Result<String, String> {
    let base_dir = db_path
        .parent()
        .map(|p| p.to_path_buf())
        .unwrap_or_else(|| std::path::PathBuf::from("apliocon_data"));
    let backup_dir = base_dir.join("backups");
    std::fs::create_dir_all(&backup_dir).map_err(|e| e.to_string())?;
    let ts = chrono::Utc::now().format("%Y%m%d_%H%M%S");
    let target = backup_dir.join(format!("{}_{}.db", prefix, ts));
    conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);").ok();
    std::fs::copy(db_path, &target).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub fn backup_database(state: State<DbConnection>, auth: State<AuthState>) -> Result<String, String> {
    let session = auth.require_roles(&[1, 2])?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let dest = create_backup_snapshot(&conn, &state.path, "apliocon_backup")?;
    log_action(&conn, session.user_id, "backup_database", &dest);
    Ok(dest)
}
