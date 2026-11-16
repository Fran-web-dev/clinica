use std::collections::HashMap;
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use rusqlite::Connection;
use tauri::State;
use crate::database::DbConnection;
use crate::services::audit::log_action;

#[derive(Clone, Debug)]
struct DbfField {
    name: String,
    field_type: char,
    length: usize,
}

fn decode_latin1(bytes: &[u8]) -> String {
    bytes
        .iter()
        .take_while(|&&b| b != 0)
        .map(|&b| b as char)
        .collect::<String>()
        .trim()
        .to_string()
}

fn decode_vfp_datetime(bytes: &[u8]) -> String {
    if bytes.len() < 8 {
        return "2026-11-01 08:00:00".to_string();
    }
    let jdn = u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]);
    let ms = u32::from_le_bytes([bytes[4], bytes[5], bytes[6], bytes[7]]);
    if !(2_400_000..=2_500_000).contains(&jdn) {
        return "2026-11-01 08:00:00".to_string();
    }
    let unix_secs = (jdn as i64 - 2_440_588) * 86_400 + (ms as i64 / 1_000);
    if let Some(dt) = chrono::DateTime::from_timestamp(unix_secs, 0) {
        dt.format("%Y-%m-%d %H:%M:%S").to_string()
    } else {
        "2026-11-01 08:00:00".to_string()
    }
}

fn format_vfp_date(raw: &str) -> Option<String> {
    let s = raw.trim();
    if s.len() == 8 && s.chars().all(|c| c.is_ascii_digit()) {
        Some(format!("{}-{}-{}", &s[0..4], &s[4..6], &s[6..8]))
    } else if s.is_empty() {
        None
    } else {
        Some(s.to_string())
    }
}

fn normalize_vfp_birth_date(raw_birth: Option<&String>, edad: Option<i64>, fecha_alta: Option<&String>) -> Option<String> {
    let formatted = raw_birth.and_then(|s| format_vfp_date(s));
    let ref_year: i64 = fecha_alta
        .and_then(|s| s.get(0..4))
        .and_then(|y| y.parse::<i64>().ok())
        .unwrap_or(2026);
    let mm_dd = formatted
        .as_deref()
        .and_then(|s| s.get(5..10))
        .or_else(|| fecha_alta.and_then(|s| s.get(5..10)))
        .unwrap_or("01-01");

    if let Some(e) = edad {
        if e > 0 {
            let birth_year = formatted
                .as_deref()
                .and_then(|s| s.get(0..4))
                .and_then(|y| y.parse::<i64>().ok());
            match birth_year {
                Some(by) if (ref_year - by - e).abs() <= 1 => return formatted,
                _ => {
                    let corrected_year = ref_year - e;
                    return Some(format!("{:04}-{}", corrected_year, mm_dd));
                }
            }
        }
    }
    formatted
}

fn read_dbf_tail(path: &Path, max_records: usize) -> Result<Vec<HashMap<String, String>>, String> {
    let mut file = File::open(path).map_err(|e| e.to_string())?;
    let mut header_meta = [0u8; 32];
    file.read_exact(&mut header_meta).map_err(|e| e.to_string())?;

    let num_records = u32::from_le_bytes([header_meta[4], header_meta[5], header_meta[6], header_meta[7]]) as usize;
    let header_len = u16::from_le_bytes([header_meta[8], header_meta[9]]) as usize;
    let rec_len = u16::from_le_bytes([header_meta[10], header_meta[11]]) as usize;

    if header_len < 32 || rec_len == 0 {
        return Ok(Vec::new());
    }

    let mut desc_buf = vec![0u8; header_len - 32];
    file.read_exact(&mut desc_buf).map_err(|e| e.to_string())?;

    let mut fields = Vec::new();
    let mut off = 0;
    while off + 32 <= desc_buf.len() {
        if desc_buf[off] == 0x0D || desc_buf[off] == 0x00 {
            break;
        }
        let name = decode_latin1(&desc_buf[off..off + 11]).to_uppercase();
        let field_type = desc_buf[off + 11] as char;
        let length = desc_buf[off + 16] as usize;
        fields.push(DbfField {
            name,
            field_type,
            length,
        });
        off += 32;
    }

    let start_idx = num_records.saturating_sub(max_records);
    let count = num_records - start_idx;
    if count == 0 {
        return Ok(Vec::new());
    }

    let byte_offset = (header_len + start_idx * rec_len) as u64;
    file.seek(SeekFrom::Start(byte_offset)).map_err(|e| e.to_string())?;

    let mut raw_records = vec![0u8; count * rec_len];
    let bytes_read = file.read(&mut raw_records).map_err(|e| e.to_string())?;
    let actual_count = bytes_read / rec_len;

    let mut rows = Vec::with_capacity(actual_count);
    for i in 0..actual_count {
        let rec = &raw_records[i * rec_len..(i + 1) * rec_len];
        if rec[0] == 0x2A {
            continue;
        }
        let mut p = 1;
        let mut map = HashMap::with_capacity(fields.len());
        for f in &fields {
            if p + f.length > rec.len() {
                break;
            }
            let slice = &rec[p..p + f.length];
            let val = if f.field_type == 'T' {
                decode_vfp_datetime(slice)
            } else {
                decode_latin1(slice)
            };
            map.insert(f.name.clone(), val);
            p += f.length;
        }
        rows.push(map);
    }

    Ok(rows)
}

fn find_proyecto_dir() -> Option<PathBuf> {
    let candidates = [
        PathBuf::from("Proyecto"),
        PathBuf::from("../Proyecto"),
        PathBuf::from("C:/Users/SUITES MASFERRER/Desktop/ApliOcon/clinica/Proyecto"),
        PathBuf::from("C:/Users/SUITES MASFERRER/Desktop/ApliOcon/Proyecto"),
    ];
    for c in candidates {
        if c.join("paciente.dbf").exists() {
            return Some(c);
        }
    }
    None
}

fn parse_i64(map: &HashMap<String, String>, key: &str) -> Option<i64> {
    map.get(key)
        .and_then(|s| s.trim().parse::<f64>().ok())
        .map(|n| n as i64)
        .filter(|&n| n > 0)
}

fn parse_f64(map: &HashMap<String, String>, key: &str) -> Option<f64> {
    map.get(key)
        .and_then(|s| s.trim().parse::<f64>().ok())
        .filter(|&n| n > 0.0)
}

pub fn seed_from_dbf(conn: &Connection, max_records: usize) -> Result<String, String> {
    let Some(dir) = find_proyecto_dir() else {
        return Err("No se encontró el directorio Proyecto con archivos .dbf".to_string());
    };

    conn.execute_batch("PRAGMA foreign_keys = OFF; BEGIN IMMEDIATE;")
        .map_err(|e| e.to_string())?;

    let mut summary = Vec::new();

    // 1. Pacientes
    if let Ok(rows) = read_dbf_tail(&dir.join("paciente.dbf"), max_records) {
        let mut count = 0;
        for r in &rows {
            let Some(cod) = parse_i64(r, "COD_PACIEN") else { continue };
            let nombres = r.get("NOMBRES").cloned().unwrap_or_default();
            let apellidos = r.get("APELLIDOS").cloned().unwrap_or_default();
            if nombres.is_empty() && apellidos.is_empty() {
                continue;
            }
            let sexo_raw = r.get("SEXO").cloned().unwrap_or_else(|| "FEMENINO".to_string());
            let sexo = if sexo_raw.starts_with('M') { "MASCULINO" } else { "FEMENINO" };
            let edad = parse_i64(r, "EDAD");
            let meses = parse_i64(r, "MESES");
            let direccion = r.get("DIRECCION").cloned();
            let telefono = r.get("TELEFONO").cloned();
            let obs: Option<String> = r.get("EXAMENES").cloned();
            let fecha_alta = r.get("FECHA").cloned();
            let fecha_nac = normalize_vfp_birth_date(r.get("FECHA_NACI"), edad, fecha_alta.as_ref());

            if conn
                .execute(
                    "INSERT OR IGNORE INTO pacientes \
                     (id, legacy_id, nombres, apellidos, sexo, fecha_nacimiento, edad_anos, edad_meses, direccion, telefono, observaciones, created_at) \
                     VALUES (?1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, COALESCE(?11, CURRENT_TIMESTAMP))",
                    rusqlite::params![cod, nombres, apellidos, sexo, fecha_nac, edad, meses, direccion, telefono, obs, fecha_alta],
                )
                .is_ok()
            {
                count += 1;
            }
        }
        summary.push(format!("Pacientes: {}", count));
    }

    let ensure_patient = |conn: &Connection, cod_pac: i64| {
        let _ = conn.execute(
            "INSERT OR IGNORE INTO pacientes (id, legacy_id, nombres, apellidos, sexo) \
             VALUES (?1, ?1, 'PACIENTE', 'EXPEDIENTE #' || ?1, 'FEMENINO')",
            [cod_pac],
        );
    };

    // 2. Heces
    if let Ok(rows) = read_dbf_tail(&dir.join("heces_enca.dbf"), max_records / 2) {
        let mut count = 0;
        for r in &rows {
            let Some(cod_heces) = parse_i64(r, "COD_HECES") else { continue };
            let Some(cod_pac) = parse_i64(r, "COD_PACIEN") else { continue };
            ensure_patient(conn, cod_pac);
            let fecha = r.get("FECHA_EXAM").cloned().unwrap_or_else(|| "2026-11-01 08:00:00".to_string());
            if conn
                .execute(
                    "INSERT OR IGNORE INTO resultados_heces \
                     (legacy_id, paciente_id, fecha_examen, color, consistencia, mucus, sangre_oculta, \
                      leucocitos, hematies, bacterias, levaduras, macroscopico, microscopico, observaciones) \
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)",
                    rusqlite::params![
                        cod_heces,
                        cod_pac,
                        fecha,
                        r.get("COLOR"),
                        r.get("CONSISTENC"),
                        r.get("MUCUS"),
                        r.get("SANGRE_OCU"),
                        r.get("LEUCOCITOS"),
                        r.get("HEMATIES"),
                        r.get("BACTERIAS"),
                        r.get("LEVADURAS"),
                        r.get("MACROSCOPI"),
                        r.get("MICROSCOPI"),
                        r.get("OBSERVACIO"),
                    ],
                )
                .is_ok()
            {
                count += 1;
            }
        }
        summary.push(format!("Heces: {}", count));
    }

    // 3. Orina
    if let Ok(rows) = read_dbf_tail(&dir.join("orina_fis.dbf"), max_records / 2) {
        let mut count = 0;
        for r in &rows {
            let Some(cod_orina) = parse_i64(r, "COD_ORINA") else { continue };
            let Some(cod_pac) = parse_i64(r, "COD_PACIEN") else { continue };
            ensure_patient(conn, cod_pac);
            let fecha = r.get("FECHA_EXAM").cloned().unwrap_or_else(|| "2026-11-01 08:00:00".to_string());
            if conn
                .execute(
                    "INSERT OR IGNORE INTO resultados_orina \
                     (legacy_id, paciente_id, fecha_examen, color, aspecto, ph, densidad, nitritos, \
                      glucosa, proteina, pigmentos_biliares, cuerpos_cetonicos, urobilinogeno, \
                      hemoglobina, sangre_oculta, hematies, leucocitos, celulas_epiteliales, bacterias, observaciones) \
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20)",
                    rusqlite::params![
                        cod_orina,
                        cod_pac,
                        fecha,
                        r.get("COLOR"),
                        r.get("ASPECTO"),
                        parse_f64(r, "PH"),
                        parse_i64(r, "DENSIDAD"),
                        r.get("NITRITOS"),
                        r.get("GLUCOSA"),
                        r.get("PROTEINA"),
                        r.get("P_BILIARES"),
                        r.get("CUERPOS_CE"),
                        r.get("UROBILINOG"),
                        r.get("HEMOGLOBIN"),
                        r.get("SANGRE_OCU"),
                        r.get("HEMATIES"),
                        r.get("LEUCOCITOS"),
                        r.get("CELULAS_EP"),
                        r.get("BACTERIAS"),
                        r.get("OBSERVACIO"),
                    ],
                )
                .is_ok()
            {
                count += 1;
            }
        }
        summary.push(format!("Orina: {}", count));
    }

    // 4. Hematología
    if let Ok(rows) = read_dbf_tail(&dir.join("hematologia.dbf"), max_records / 2) {
        let mut count = 0;
        for r in &rows {
            let Some(cod_hem) = parse_i64(r, "COD_HEMATO").or_else(|| parse_i64(r, "COD_PACIEN")) else { continue };
            let Some(cod_pac) = parse_i64(r, "COD_PACIEN") else { continue };
            ensure_patient(conn, cod_pac);
            let fecha = r.get("FECHA_EXAM").cloned().unwrap_or_else(|| "2026-11-01 08:00:00".to_string());
            if conn
                .execute(
                    "INSERT OR IGNORE INTO resultados_hematologia \
                     (legacy_id, paciente_id, fecha_examen, globulos_rojos, hemoglobina, hematocrito, \
                      vcm, gbcm, chbcm, globulos_blancos, neutrofilos_banda, neutrofilos_segmentados, \
                      linfocitos, eosinofilos, basofilos, monocitos, plaquetas, eritrosedimentacion, observaciones) \
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19)",
                    rusqlite::params![
                        cod_hem,
                        cod_pac,
                        fecha,
                        parse_i64(r, "GLOBULOS_R"),
                        parse_f64(r, "HEMOGLOBIN"),
                        parse_i64(r, "HEMATOCRIT"),
                        parse_f64(r, "VCM"),
                        parse_f64(r, "GBCM"),
                        parse_f64(r, "CHBCM"),
                        parse_f64(r, "GLOBULOS_B"),
                        parse_f64(r, "NEUTROFILO"),
                        parse_f64(r, "NEUTROFIL2"),
                        parse_f64(r, "LINFOCITOS"),
                        parse_f64(r, "EOSINOFILO"),
                        parse_f64(r, "BASOFILOS"),
                        parse_f64(r, "MONOCITOS"),
                        parse_i64(r, "PLAQUETAS"),
                        parse_i64(r, "ERITROSEDI"),
                        r.get("OBSERVACIO"),
                    ],
                )
                .is_ok()
            {
                count += 1;
            }
        }
        summary.push(format!("Hematología: {}", count));
    }

    // 5. Química Sanguínea
    if let Ok(rows) = read_dbf_tail(&dir.join("quimica.dbf"), max_records / 2) {
        let mut count = 0;
        for r in &rows {
            let Some(cod_qui) = parse_i64(r, "COD_QUIMIC").or_else(|| parse_i64(r, "COD_PACIEN")) else { continue };
            let Some(cod_pac) = parse_i64(r, "COD_PACIEN") else { continue };
            ensure_patient(conn, cod_pac);
            let fecha = r.get("FECHA_EXAM").cloned().unwrap_or_else(|| "2026-11-01 08:00:00".to_string());
            if conn
                .execute(
                    "INSERT OR IGNORE INTO resultados_quimica \
                     (legacy_id, paciente_id, fecha_examen, glucosa, creatinina, acido_urico, \
                      nitrogeno_ureico, urea, colesterol, trigliceridos, colesterol_hdl, colesterol_ldl, \
                      got, gpt, bilirrubina_total, bilirrubina_directa, bilirrubina_indirecta, \
                      proteinas_totales, albumina, globulina, relacion_ag) \
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21)",
                    rusqlite::params![
                        cod_qui,
                        cod_pac,
                        fecha,
                        parse_f64(r, "GLUCOSA"),
                        parse_f64(r, "CREATININA"),
                        parse_f64(r, "ACIDO_URIC"),
                        parse_f64(r, "NITROGENO_"),
                        parse_f64(r, "UREA"),
                        parse_f64(r, "COLESTEROL"),
                        parse_f64(r, "TRIGLICERI"),
                        parse_f64(r, "HDL"),
                        parse_f64(r, "LDL"),
                        parse_f64(r, "GOT"),
                        parse_f64(r, "GPT"),
                        parse_f64(r, "BILIRRUBIN"),
                        parse_f64(r, "BILIRRUBI3"),
                        parse_f64(r, "BILIRRUBI2"),
                        parse_f64(r, "PROTEINAS_"),
                        parse_f64(r, "ALBUMINA"),
                        parse_f64(r, "GLOBULINA"),
                        parse_f64(r, "RELACION_A"),
                    ],
                )
                .is_ok()
            {
                count += 1;
            }
        }
        summary.push(format!("Química: {}", count));
    }

    // 6. Bacteriología
    if let Ok(rows) = read_dbf_tail(&dir.join("bacteriolo.dbf"), max_records / 2) {
        let mut count = 0;
        for r in &rows {
            let Some(cod_bac) = parse_i64(r, "COD_BATELO") else { continue };
            let Some(cod_pac) = parse_i64(r, "COD_PACIEN") else { continue };
            ensure_patient(conn, cod_pac);
            let fecha = r.get("FECHA_EXAM").cloned().unwrap_or_else(|| "2026-11-01 08:00:00".to_string());
            let mut obs_parts = Vec::new();
            for k in ["A_SENSIBLE", "A_SENSIBL2", "A_SENSIBL3", "A_SENSIBL4"] {
                if let Some(v) = r.get(k) {
                    if !v.is_empty() {
                        obs_parts.push(format!("Sensible: {}", v));
                    }
                }
            }
            for k in ["A_RESISTEN", "A_RESISTE2", "A_RESISTE3", "A_RESISTE4"] {
                if let Some(v) = r.get(k) {
                    if !v.is_empty() {
                        obs_parts.push(format!("Resistente: {}", v));
                    }
                }
            }
            let obs = obs_parts.join(" | ");
            if conn
                .execute(
                    "INSERT OR IGNORE INTO resultados_bacteriologia \
                     (legacy_id, paciente_id, fecha_examen, muestra, tipo_cultivo, bacteria_aislada, recuento_colonias, observaciones) \
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                    rusqlite::params![
                        cod_bac,
                        cod_pac,
                        fecha,
                        r.get("NOMBRE_MUE"),
                        r.get("NOMBRE_MUE"),
                        r.get("NOMBRE_BAC"),
                        r.get("RECUENTO"),
                        obs,
                    ],
                )
                .is_ok()
            {
                count += 1;
            }
        }
        summary.push(format!("Bacteriología: {}", count));
    }

    // 7. Diversos
    if let Ok(rows) = read_dbf_tail(&dir.join("diversos.dbf"), max_records / 2) {
        let mut count = 0;
        for r in &rows {
            let Some(cod_div) = parse_i64(r, "COD_DIVERS") else { continue };
            let Some(cod_pac) = parse_i64(r, "COD_PACIEN") else { continue };
            ensure_patient(conn, cod_pac);
            let fecha = r.get("FECHA_EXAM").cloned().unwrap_or_else(|| "2026-11-01 08:00:00".to_string());
            let examen = r.get("EXA_REALIZ").cloned().unwrap_or_else(|| "EXAMEN DIVERSO".to_string());
            if conn
                .execute(
                    "INSERT OR IGNORE INTO resultados_diversos \
                     (legacy_id, paciente_id, fecha_examen, examen_realizado, muestra, \
                      observacion_1, observacion_2, observacion_3, observacion_4) \
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                    rusqlite::params![
                        cod_div,
                        cod_pac,
                        fecha,
                        examen,
                        r.get("MUESTRA"),
                        r.get("OBSERVACIO"),
                        r.get("OBSERVACI2"),
                        r.get("OBSERVACI3"),
                        r.get("OBSERVACI4"),
                    ],
                )
                .is_ok()
            {
                count += 1;
            }
        }
        summary.push(format!("Diversos: {}", count));
    }

    conn.execute_batch("COMMIT; PRAGMA foreign_keys = ON;")
        .map_err(|e| e.to_string())?;

    Ok(format!("Migración DBF completada ({})", summary.join(", ")))
}

#[tauri::command]
pub fn run_migration(state: State<DbConnection>) -> Result<String, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let res = seed_from_dbf(&conn, 1000)?;
    log_action(&conn, 0, "run_migration", &res);
    Ok(res)
}
