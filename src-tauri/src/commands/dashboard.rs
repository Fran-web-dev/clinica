use serde::Serialize;
use tauri::State;
use crate::database::DbConnection;
use crate::services::session::AuthState;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExamTypeCounts {
    pub heces: i64,
    pub orina: i64,
    pub hematologia: i64,
    pub quimica: i64,
    pub bacteriologia: i64,
    pub diversos: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardStats {
    pub total_patients: i64,
    pub total_doctors: i64,
    pub total_exams: i64,
    pub pending_results: i64,
    pub recent_patients: i64,
    pub counts_by_type: ExamTypeCounts,
}

#[tauri::command]
pub fn get_dashboard_stats(state: State<DbConnection>, auth: State<AuthState>) -> Result<DashboardStats, String> {
    auth.require_auth()?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;

    let total_patients: i64 = conn
        .query_row(
            "SELECT count(*) FROM pacientes WHERE NOT (nombres = 'PACIENTE' AND apellidos LIKE 'EXPEDIENTE #%')",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);

    let total_doctors: i64 = conn
        .query_row("SELECT count(*) FROM medicos", [], |r| r.get(0))
        .unwrap_or(0);

    let heces: i64 = conn.query_row("SELECT count(*) FROM resultados_heces", [], |r| r.get(0)).unwrap_or(0);
    let orina: i64 = conn.query_row("SELECT count(*) FROM resultados_orina", [], |r| r.get(0)).unwrap_or(0);
    let quimica: i64 = conn.query_row("SELECT count(*) FROM resultados_quimica", [], |r| r.get(0)).unwrap_or(0);
    let hematologia: i64 = conn.query_row("SELECT count(*) FROM resultados_hematologia", [], |r| r.get(0)).unwrap_or(0);
    let bacteriologia: i64 = conn.query_row("SELECT count(*) FROM resultados_bacteriologia", [], |r| r.get(0)).unwrap_or(0);
    let diversos: i64 = conn.query_row("SELECT count(*) FROM resultados_diversos", [], |r| r.get(0)).unwrap_or(0);

    let total_exams = heces + orina + quimica + hematologia + bacteriologia + diversos;

    let pending_results: i64 = conn
        .query_row("SELECT count(*) FROM ordenes WHERE validada = 0", [], |r| r.get(0))
        .unwrap_or(0);

    Ok(DashboardStats {
        total_patients,
        total_doctors,
        total_exams,
        pending_results,
        recent_patients: total_patients.min(25),
        counts_by_type: ExamTypeCounts {
            heces,
            orina,
            hematologia,
            quimica,
            bacteriologia,
            diversos,
        },
    })
}
