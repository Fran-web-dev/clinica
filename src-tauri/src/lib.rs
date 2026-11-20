use tauri::Manager;

pub mod commands;
pub mod database;
pub mod services;
pub mod shared;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(services::session::AuthState::default())
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir().expect("Error al obtener directorio de datos");
            if let Err(e) = std::fs::create_dir_all(&app_data_dir) {
                println!("Failed to create app data dir ({:?}): {}. Falling back to ./apliocon_data", app_data_dir, e);
                let fallback = std::path::PathBuf::from("apliocon_data");
                std::fs::create_dir_all(&fallback).expect("Failed to create fallback data dir");
                let db_path = fallback.join("apliocon.db");
                println!("Iniciando base de datos SQLite en: {:?}", db_path);
                database::init_database(&db_path).expect("Error al iniciar la base de datos SQLite");
                app.manage(database::DbConnection::new(db_path));
                return Ok(());
            }
            let db_path = app_data_dir.join("apliocon.db");
            println!("Iniciando base de datos SQLite en: {:?}", db_path);
            match database::init_database(&db_path) {
                Ok(_) => {
                    app.manage(database::DbConnection::new(db_path));
                }
                Err(e) => {
                    println!("Failed to initialize DB at {:?}: {}. Falling back to ./apliocon_data", db_path, e);
                    let fallback = std::path::PathBuf::from("apliocon_data");
                    std::fs::create_dir_all(&fallback).expect("Failed to create fallback data dir");
                    let fallback_db = fallback.join("apliocon.db");
                    println!("Iniciando base de datos SQLite en fallback: {:?}", fallback_db);
                    database::init_database(&fallback_db).expect("Error al inicializar la base de datos SQLite en fallback");
                    app.manage(database::DbConnection::new(fallback_db));
                }
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_app_info,
            commands::ping_db,
            commands::auth::login,
            commands::auth::logout,
            commands::auth::verify_session,
            commands::auth::get_verified_session,
            commands::patients::get_patients,
            commands::patients::create_patient,
            commands::patients::update_patient,
            commands::patients::delete_patient,
            commands::doctors::get_doctors,
            commands::doctors::create_doctor,
            commands::doctors::update_doctor,
            commands::doctors::delete_doctor,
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
            commands::reports::get_orders,
            commands::reports::create_order,
            commands::reports::validate_order,
            commands::reports::delete_order,
            commands::reports::get_reports,
            commands::reports::create_report,
            commands::reports::delete_report,
            commands::settings::get_settings,
            commands::settings::update_settings,
            commands::settings::backup_database,
            commands::migration::run_migration,
            commands::sync::merge_database,
        ])
        .run(tauri::generate_context!())
        .expect("Error al ejecutar la aplicación ClinicaSuite Pro");
}
