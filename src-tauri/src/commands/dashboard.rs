use serde::Serialize;
use tauri::State;
use crate::database::DbConnection;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardStats {
    pub total_patients: i64,
    pub total_doctors: i64,
    pub total_exams: i64,
    pub pending_results: i64,
    pub recent_patients: i64,
}

#[tauri::command]
pub fn get_dashboard_stats(state: State<DbConnection>) -> Result<DashboardStats, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;

    let total_patients: i64 = conn
        .query_row("SELECT count(*) FROM pacientes", [], |r| r.get(0))
        .unwrap_or(0);

    let total_doctors: i64 = conn
        .query_row("SELECT count(*) FROM medicos", [], |r| r.get(0))
        .unwrap_or(0);

    let total_heces: i64 = conn.query_row("SELECT count(*) FROM resultados_heces", [], |r| r.get(0)).unwrap_or(0);
    let total_orina: i64 = conn.query_row("SELECT count(*) FROM resultados_orina", [], |r| r.get(0)).unwrap_or(0);
    let total_quimica: i64 = conn.query_row("SELECT count(*) FROM resultados_quimica", [], |r| r.get(0)).unwrap_or(0);
    let total_hematologia: i64 = conn.query_row("SELECT count(*) FROM resultados_hematologia", [], |r| r.get(0)).unwrap_or(0);
    let total_bacteriologia: i64 = conn.query_row("SELECT count(*) FROM resultados_bacteriologia", [], |r| r.get(0)).unwrap_or(0);
    let total_diversos: i64 = conn.query_row("SELECT count(*) FROM resultados_diversos", [], |r| r.get(0)).unwrap_or(0);

    let total_exams = total_heces + total_orina + total_quimica + total_hematologia + total_bacteriologia + total_diversos;

    let pending_results: i64 = conn
        .query_row("SELECT count(*) FROM ordenes WHERE validada = 0", [], |r| r.get(0))
        .unwrap_or(0);

    Ok(DashboardStats {
        total_patients,
        total_doctors,
        total_exams,
        pending_results,
        recent_patients: total_patients.min(10),
    })
}
