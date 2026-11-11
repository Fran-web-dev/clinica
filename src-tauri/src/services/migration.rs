//! Service to migrate legacy Visual FoxPro .dbf tables into the SQLite database.

use std::fs::{self, File};
use std::io::Write;
use std::path::PathBuf;
use rusqlite::{params, Transaction};
use dbf::Reader;
use serde::Serialize;
use crate::database::DbConnection;
use crate::services::audit::log_action;
use crate::services::Error;

#[derive(Serialize)]
struct TableReport {
    table: String,
    rows_inserted: usize,
    errors: Vec<String>,
}

#[derive(Serialize)]
struct MigrationReport {
    tables: Vec<TableReport>,
    generated_at: String,
}

/// Reads a .dbf file and returns a vector of rows where each row is a Vec<(String, String)>
/// mapping column name -> stringified value. This is a generic, simple conversion for the demo.
fn read_dbf(path: &PathBuf) -> Result<Vec<std::collections::HashMap<String, String>>, Error> {
    let file = File::open(path).map_err(|e| Error::Migration(e.to_string()))?;
    let mut reader = Reader::new(file).map_err(|e| Error::Migration(e.to_string()))?;
    let mut rows = Vec::new();
    while let Some(record) = reader.next()? {
        let mut map = std::collections::HashMap::new();
        for (field, value) in reader.fields().iter().zip(record.iter()) {
            let val_str = match value {
                dbf::FieldValue::Character(s) => s.clone(),
                dbf::FieldValue::Numeric(n) => n.to_string(),
                dbf::FieldValue::Float(f) => f.to_string(),
                dbf::FieldValue::Logical(b) => b.to_string(),
                dbf::FieldValue::Date(d) => d.format("%Y-%m-%d").to_string(),
                dbf::FieldValue::Integer(i) => i.to_string(),
                dbf::FieldValue::Double(d) => d.to_string(),
                dbf::FieldValue::Currency(c) => c.to_string(),
                dbf::FieldValue::DateTime(dt) => dt.to_string(),
                _ => "".to_string(),
            };
            map.insert(field.name.clone(), val_str);
        }
        rows.push(map);
    }
    Ok(rows)
}

/// Generic function to insert rows into a target SQLite table. The caller must ensure column names match.
fn insert_rows(
    tx: &Transaction,
    table: &str,
    rows: &[std::collections::HashMap<String, String>],
) -> Result<usize, Error> {
    if rows.is_empty() {
        return Ok(0);
    }
    // Build column list from first row keys
    let columns: Vec<&String> = rows[0].keys().collect();
    let col_names = columns.join(", ");
    let placeholders: Vec<String> = (0..columns.len()).map(|_| "?".to_string()).collect();
    let placeholder_str = placeholders.join(", ");
    let sql = format!("INSERT INTO {} ({}) VALUES ({})", table, col_names, placeholder_str);
    let mut stmt = tx.prepare(&sql).map_err(|e| Error::Migration(e.to_string()))?;
    let mut inserted = 0usize;
    for row in rows {
        let values: Vec<&str> = columns.iter().map(|c| row.get(*c).map(|s| s.as_str()).unwrap_or("")) .collect();
        stmt.execute(params_from_iter(values.iter()))
            .map_err(|e| Error::Migration(e.to_string()))?;
        inserted += 1;
    }
    Ok(inserted)
}

/// Helper to convert an iterator of & &str into rusqlite params.
fn params_from_iter<'a, I>(iter: I) -> Vec<&'a dyn rusqlite::ToSql>
where
    I: IntoIterator<Item = &'a &'a str>,
{
    iter.into_iter().map(|s| s as &dyn rusqlite::ToSql).collect()
}

/// Run the full migration process.
/// Returns the path to a JSON report file.
#[tauri::command]
pub fn run_migration(state: tauri::State<DbConnection>) -> Result<String, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    let mut report = MigrationReport {
        tables: Vec::new(),
        generated_at: chrono::Utc::now().to_rfc3339(),
    };

    // Directory where the legacy .dbf files are expected.
    let legacy_dir = PathBuf::from("C:/Users/SUITES MASFERRER/Desktop/ApliOcon/clinica/legacy_dbf");
    let entries = match fs::read_dir(&legacy_dir) {
        Ok(e) => e,
        Err(_) => return Err("Legacy DBF directory not found".to_string()),
    };

    for entry in entries {
        let entry = match entry { Ok(e) => e, Err(_) => continue };
        let path = entry.path();
        if path.extension().and_then(|s| s.to_str()) != Some("dbf") {
            continue;
        }
        let table_name = path.file_stem().and_then(|s| s.to_str()).unwrap_or("unknown");
        let mut table_report = TableReport {
            table: table_name.to_string(),
            rows_inserted: 0,
            errors: Vec::new(),
        };
        match read_dbf(&path) {
            Ok(rows) => match insert_rows(&tx, table_name, &rows) {
                Ok(count) => table_report.rows_inserted = count,
                Err(e) => table_report.errors.push(e.to_string()),
            },
            Err(e) => table_report.errors.push(e.to_string()),
        }
        report.tables.push(table_report);
    }

    // Commit transaction
    if let Err(e) = tx.commit() {
        return Err(e.to_string());
    }

    // Write JSON report to a file in the project root
    let report_path = PathBuf::from("migration_report.json");
    let json = serde_json::to_string_pretty(&report).map_err(|e| e.to_string())?;
    let mut file = File::create(&report_path).map_err(|e| e.to_string())?;
    file.write_all(json.as_bytes()).map_err(|e| e.to_string())?;

    // Audit entry
    if let Err(e) = log_action(&conn, "migration", "system", "Executed legacy DBF migration") {
        eprintln!("Audit log error: {}", e);
    }

    Ok(report_path.to_string_lossy().to_string())
}
