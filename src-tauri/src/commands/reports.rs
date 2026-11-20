use crate::database::DbConnection;
use crate::services::audit::log_action;
use crate::services::session::AuthState;
use crate::shared::types::{LabOrder, NewLabOrder};
use tauri::State;

#[tauri::command]
pub fn get_orders(state: State<DbConnection>, auth: State<AuthState>) -> Result<Vec<LabOrder>, String> {
    auth.require_auth()?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT o.id, o.legacy_id, o.paciente_id, \
                    COALESCE(p.nombres || ' ' || p.apellidos, 'Paciente #' || o.paciente_id), \
                    o.medico_id, \
                    CASE WHEN m.id IS NOT NULL THEN (m.nombres || ' ' || m.apellidos) ELSE NULL END, \
                    o.usuario_id, o.fecha_orden, o.validada, o.fecha_validacion, o.observaciones \
             FROM ordenes o \
             LEFT JOIN pacientes p ON p.id = o.paciente_id OR p.legacy_id = o.paciente_id \
             LEFT JOIN medicos m ON m.id = o.medico_id OR m.legacy_id = o.medico_id \
             ORDER BY o.id DESC LIMIT 200",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            let validada_int: i64 = row.get::<_, Option<i64>>(8)?.unwrap_or(0);
            Ok(LabOrder {
                id: row.get(0)?,
                legacy_id: row.get(1)?,
                paciente_id: row.get(2)?,
                paciente_nombre: row.get(3)?,
                medico_id: row.get(4)?,
                medico_nombre: row.get(5)?,
                usuario_id: row.get(6)?,
                fecha_orden: row.get(7)?,
                validada: validada_int != 0,
                fecha_validacion: row.get(9)?,
                observaciones: row.get(10)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut orders = Vec::new();
    for o in rows {
        orders.push(o.map_err(|e| e.to_string())?);
    }
    Ok(orders)
}

#[tauri::command]
pub fn create_order(new_order: NewLabOrder, state: State<DbConnection>, auth: State<AuthState>) -> Result<i64, String> {
    let session = auth.require_auth()?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let validada = if new_order.validada.unwrap_or(false) && session.role_id <= 2 { 1 } else { 0 };
    conn.execute(
        "INSERT INTO ordenes (paciente_id, medico_id, usuario_id, validada, observaciones) \
         VALUES (?1, ?2, ?3, ?4, ?5)",
        (
            new_order.paciente_id,
            new_order.medico_id,
            session.user_id,
            validada,
            &new_order.observaciones,
        ),
    )
    .map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    log_action(&conn, session.user_id, "create_order", &format!("Created order {}", id));
    Ok(id)
}

#[tauri::command]
pub fn validate_order(order_id: i64, validada: bool, state: State<DbConnection>, auth: State<AuthState>) -> Result<bool, String> {
    let session = auth.require_roles(&[1, 2])?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let val_int = if validada { 1 } else { 0 };
    conn.execute(
        "UPDATE ordenes SET validada = ?1, fecha_validacion = CASE WHEN ?1 = 1 THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id = ?2",
        (val_int, order_id),
    )
    .map_err(|e| e.to_string())?;
    log_action(&conn, session.user_id, "validate_order", &format!("Order {} validada={}", order_id, validada));
    Ok(true)
}

#[tauri::command]
pub fn delete_order(order_id: i64, state: State<DbConnection>, auth: State<AuthState>) -> Result<bool, String> {
    let session = auth.require_roles(&[1, 2])?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM ordenes WHERE id = ?1", [order_id])
        .map_err(|e| e.to_string())?;
    log_action(&conn, session.user_id, "delete_order", &format!("Deleted order {}", order_id));
    Ok(true)
}

#[tauri::command]
pub fn get_reports(state: State<DbConnection>, auth: State<AuthState>) -> Result<Vec<LabOrder>, String> {
    get_orders(state, auth)
}

#[tauri::command]
pub fn create_report(state: State<DbConnection>, auth: State<AuthState>, data: String) -> Result<String, String> {
    let session = auth.require_auth()?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    log_action(&conn, session.user_id, "create_report", &data);
    Ok("Reporte generado exitosamente".to_string())
}

#[tauri::command]
pub fn delete_report(state: State<DbConnection>, auth: State<AuthState>, report_id: i64) -> Result<String, String> {
    let session = auth.require_roles(&[1, 2])?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    log_action(&conn, session.user_id, "delete_report", &format!("{}", report_id));
    Ok("Reporte eliminado".to_string())
}
