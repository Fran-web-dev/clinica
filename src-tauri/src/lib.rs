use tauri::Manager;

pub mod commands;
pub mod database;
pub mod services;
pub mod shared;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            // Inicialización de la base de datos local SQLite en el directorio seguro del usuario
            let app_data_dir = app.path().app_data_dir().expect("Error al obtener directorio de datos");
            if !app_data_dir.exists() {
                std::fs::create_dir_all(&app_data_dir).expect("Error al crear directorio de datos de la app");
            }
            let db_path = app_data_dir.join("apliocon.db");
            log::info!("Iniciando base de datos SQLite en: {:?}", db_path);
            
            // Inicializar esquema
            database::init_database(&db_path).expect("Error al inicializar la base de datos SQLite");
            
            // Administrar estado de la conexión SQLite
            app.manage(database::DbConnection::new(db_path));
            
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_app_info,
            commands::ping_db,
            commands::auth::login,
            commands::auth::verify_session,
            commands::patients::get_patients,
            commands::patients::create_patient,
            commands::patients::update_patient,
            commands::doctors::get_doctors,
            commands::dashboard::get_dashboard_stats,
            commands::users::get_users,
            commands::users::create_user,
            commands::users::update_user,
            commands::users::delete_user,
            commands::exams::get_exams,
            commands::exams::create_exam,
            commands::exams::update_exam,
            commands::exams::delete_exam,
            commands::results::get_results,
            commands::results::create_result,
            commands::results::update_result,
            commands::results::delete_result,
            commands::reports::get_reports,
            commands::reports::create_report,
            commands::reports::delete_report,
            commands::settings::get_settings,
            commands::settings::update_settings,
            commands::migration::run_migration,
        ])
        .run(tauri::generate_context!())
        .expect("Error al ejecutar la aplicación ApliOcon");
}
