use crate::commands::settings::create_backup_snapshot;
use crate::database::{
    decode_vfp_password, hash_password_argon2, migrate_plaintext_passwords_to_argon2, DbConnection,
};
use crate::services::audit::log_action;
use crate::services::session::AuthState;
use chrono::Datelike;
use rusqlite::Connection;
use serde_json::{Map, Value};
use std::collections::{HashMap, HashSet};
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use tauri::State;

const DBF_CHUNK_RECORDS: usize = 2048;

const SENSIBLE_COLS: &[&str] = &[
    "A_SENSIBLE",
    "A_SENSIBL2",
    "A_SENSIBL3",
    "A_SENSIBL4",
    "A_SENSIBL5",
    "A_SENSIBL6",
    "A_SENSIBL7",
    "A_SENSIBL8",
    "A_SENSIBL9",
    "A_SENSIB10",
    "A_SENSIB11",
    "A_SENSIB12",
    "A_SENSIB13",
    "A_SENSIB14",
    "A_SENSIB15",
];

const RESISTENTE_COLS: &[&str] = &[
    "A_RESISTEN",
    "A_RESISTE2",
    "A_RESISTE3",
    "A_RESISTE4",
    "A_RESISTE5",
    "A_RESISTE6",
    "A_RESISTE7",
    "A_RESISTE8",
    "A_RESISTE9",
    "A_RESIST10",
    "A_RESIST11",
    "A_RESIST12",
    "A_RESIST13",
    "A_RESIST14",
    "A_RESIST15",
];

const PARASITE_COLS: &[(&str, &str, &str)] = &[
    ("ASCARIS_HU", "VA_ASHUEVO", "Ascaris huevos"),
    ("LARVAS_ASC", "VA_LAASCAR", "Ascaris larvas"),
    ("TRICHURIS_", "VA_TRHUEVO", "Trichuris huevos"),
    ("LARVAS_TRI", "VA_LATRICH", "Trichuris larvas"),
    ("UNCINA_HUE", "VA_UNHUEVO", "Uncinaria huevos"),
    ("LARVAS_UNC", "VA_LAUNCIN", "Uncinaria larvas"),
    ("HYMEN_HUEV", "VA_HYHUEVO", "Hymenolepis huevos"),
    ("LARVAS_HYM", "VA_LAHYMEN", "Hymenolepis larvas"),
    ("STRONGY_HU", "VA_STHUEVO", "Strongyloides huevos"),
    ("LARVAS_STR", "VA_LASTRON", "Strongyloides larvas"),
    ("OTROS_HUEV", "VA_OTHUEVO", "Otros huevos"),
    ("LARVAS_OTR", "VA_LAOTROS", "Otras larvas"),
    ("ENTAMOH_QU", "VA_ENHQUIS", "Entamoeba histolytica quistes"),
    ("ACTI_ENTAM", "VA_ACENTAM", "Entamoeba histolytica activos"),
    ("ENTAMOC_QU", "VA_ENCQUIS", "Entamoeba coli quistes"),
    ("ACTI_ENTA2", "VA_ACENTA2", "Entamoeba coli activos"),
    ("GIARDIA_QU", "VA_GIQUIST", "Giardia lamblia quistes"),
    ("ACTI_GIARD", "VA_ACGIARD", "Giardia lamblia activos"),
    ("CHILOMA_QU", "VA_CHQUIST", "Chilomastix quistes"),
    ("ACTI_CHILO", "VA_ACCHILO", "Chilomastix activos"),
    ("ENDOLIMA_Q", "VA_ENQUIST", "Endolimax nana quistes"),
    ("ACTI_ENDOL", "VA_ACENDOL", "Endolimax nana activos"),
    ("OTRO_QUIS", "VA_OTQUIST", "Otros quistes"),
    ("ACTI_OTRO", "VA_ACOTRO", "Otros activos"),
];

const SEDIMENT_COLS: &[(&str, &str)] = &[
    ("CILINDROS", "Cilindros"),
    ("GRANULOSOS", "Granulosos"),
    ("LEUCOCITAR", "Leucocitarios"),
    ("HEMATICOS", "Hemáticos"),
    ("HIALINOS", "Hialinos"),
    ("OTROS", "Otros cilindros"),
    ("ELEMENTOS_", "Otros elementos"),
];

const QUIMICA_RANGE_COLS: &[(&str, &str, &str)] = &[
    ("RANGO_GLUC", "M_RANGLUCO", "glucosa"),
    ("RANGO_GLUP", "M_RANGLUPP", "glucosaPp"),
    ("RANGO_GLUT", "M_RANGLUTA", "glucosaTamizaje"),
    ("RANGO_CREA", "M_RANCREAT", "creatinina"),
    ("RANGO_ACUR", "M_RANACURI", "acidoUrico"),
    ("RANGO_NITR", "M_RANNITRO", "nitrogenoUreico"),
    ("RANGO_UREA", "M_RANUREA", "urea"),
    ("RANGO_COLE", "M_RANCOLES", "colesterol"),
    ("RANGO_TRIG", "M_RANTRIGL", "trigliceridos"),
    ("RANGO_PROT", "M_RANPROTE", "proteinasTotales"),
    ("RANGO_CALC", "M_RANCALC", "calcio"),
    ("RANGO_FOSF", "M_RANFOSF", "fosforo"),
    ("RANGO_CLOR", "M_RANCLORO", "cloro"),
    ("RANGO_POTA", "M_RANPOTA", "potasio"),
    ("RANGO_MAGN", "M_RANMAGN", "magnesio"),
    ("RANGO_SODI", "M_RANSODIO", "sodio"),
    ("RANGO_LIPA", "M_RANLIPA", "lipasa"),
    ("RANGO_FOSA", "M_RANFOSAL", "fosfatasaAlcalina"),
    ("RANGO_FOS2", "M_RANFOSAC", "fosfatasaAcida"),
    ("RANGO_AMIL", "M_RANAMIL", "amilasa"),
    ("RANGO_DESH", "M_RANDESH", "deshidrogenasa"),
    ("RANGO_HDL", "M_RANHDL", "colesterolHdl"),
    ("RANGO_LDL", "M_RANLDL", "colesterolLdl"),
    ("RANGO_GOT", "M_RANGOT", "got"),
    ("RANGO_GPT", "M_RANGPT", "gpt"),
    ("RANGO_BILT", "M_RANBILTO", "bilirrubinaTotal"),
    ("RANGO_BILI", "M_RANBILIN", "bilirrubinaIndirecta"),
    ("RANGO_BILD", "M_RANBILDI", "bilirrubinaDirecta"),
    ("RANGO_ALBU", "M_RANALBU", "albumina"),
    ("RANGO_GLOB", "M_RANGLOB", "globulina"),
    ("RANGO_RELA", "M_RANRELAG", "relacionAg"),
];

#[derive(Clone, Copy)]
struct DbfFieldSpan {
    offset: usize,
    length: usize,
    field_type: char,
}

struct DbfSchema {
    fields: HashMap<String, DbfFieldSpan>,
}

struct DbfRow<'a> {
    rec: &'a [u8],
    schema: &'a DbfSchema,
}

impl<'a> DbfRow<'a> {
    fn slice(&self, key: &str) -> Option<(&'a [u8], char)> {
        let span = self.schema.fields.get(key)?;
        if span.offset + span.length > self.rec.len() {
            return None;
        }
        Some((&self.rec[span.offset..span.offset + span.length], span.field_type))
    }

    fn get_str(&self, key: &str) -> Option<String> {
        let (bytes, ftype) = self.slice(key)?;
        if ftype == 'T' {
            return decode_vfp_datetime(bytes);
        }
        let s = decode_latin1(bytes);
        if s.is_empty() {
            None
        } else {
            Some(s)
        }
    }

    fn get_ascii_trimmed(&self, key: &str) -> Option<&'a str> {
        let (bytes, _) = self.slice(key)?;
        let raw = match bytes.iter().position(|&b| b == 0) {
            Some(pos) => &bytes[..pos],
            None => bytes,
        };
        let s = std::str::from_utf8(raw).ok()?.trim();
        if s.is_empty() {
            None
        } else {
            Some(s)
        }
    }

    fn get_i64(&self, key: &str) -> Option<i64> {
        self.get_non_neg_i64(key).filter(|&n| n > 0)
    }

    fn get_non_neg_i64(&self, key: &str) -> Option<i64> {
        let s = self.get_ascii_trimmed(key)?;
        s.parse::<i64>()
            .or_else(|_| s.parse::<f64>().map(|n| n as i64))
            .ok()
            .filter(|&n| n >= 0)
    }

    fn get_f64(&self, key: &str) -> Option<f64> {
        let s = self.get_ascii_trimmed(key)?;
        s.parse::<f64>().ok().filter(|&n| n > 0.0)
    }

    fn get_bool(&self, key: &str) -> bool {
        let Some((bytes, _)) = self.slice(key) else {
            return false;
        };
        matches!(bytes.first(), Some(b'T' | b't' | b'Y' | b'y' | b'1'))
    }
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

fn decode_vfp_datetime(bytes: &[u8]) -> Option<String> {
    if bytes.len() < 8 {
        return None;
    }
    let jdn = u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]);
    let ms = u32::from_le_bytes([bytes[4], bytes[5], bytes[6], bytes[7]]);
    if !(2_400_000..=2_500_000).contains(&jdn) {
        return None;
    }
    let unix_secs = (jdn as i64 - 2_440_588) * 86_400 + (ms as i64 / 1_000);
    chrono::DateTime::from_timestamp(unix_secs, 0)
        .map(|dt| dt.format("%Y-%m-%d %H:%M:%S").to_string())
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

struct ResolvedPatientDates {
    fecha_nacimiento: Option<String>,
    edad_anos: Option<i64>,
    edad_meses: Option<i64>,
    created_at: Option<String>,
}

fn resolve_vfp_patient_dates(
    raw_fn: Option<&str>,
    raw_edad: Option<i64>,
    raw_meses: Option<i64>,
    fecha_alta: Option<&str>,
    last_visit_date: &mut Option<String>,
) -> ResolvedPatientDates {
    let cur_year = chrono::Local::now().year() as i64;
    let formatted_fn = raw_fn.and_then(format_vfp_date);
    let formatted_alta = fecha_alta.and_then(format_vfp_date);
    let fn_ymd = formatted_fn
        .as_deref()
        .and_then(|s| s.get(0..10))
        .and_then(|d| chrono::NaiveDate::parse_from_str(d, "%Y-%m-%d").ok());

    let effective_meses = raw_meses.filter(|&m| m >= 0);
    let effective_edad = match (raw_edad, effective_meses) {
        (Some(e), _) => Some(e),
        (None, Some(m)) if m > 0 => Some(0),
        _ => None,
    };

    let last_visit_year = last_visit_date
        .as_deref()
        .and_then(|s| s.get(0..4))
        .and_then(|y| y.parse::<i64>().ok());

    let mut visit_date: Option<String> = formatted_alta
        .as_deref()
        .and_then(|s| s.get(0..10))
        .map(|s| s.to_string())
        .or_else(|| last_visit_date.clone());

    let mut true_birth: Option<String> = formatted_fn.clone();

    if let Some(d) = fn_ymd {
        let by = d.year() as i64;
        let e = effective_edad.unwrap_or(0);
        let m = effective_meses.unwrap_or(0);

        let fn_is_visit_date = if let Some(alta) = formatted_alta.as_deref() {
            let vy = alta.get(0..4).and_then(|y| y.parse::<i64>().ok());
            vy.map_or(false, |v| (v - by).abs() <= 1 && (e > 1 || m > 0))
        } else if e > 0 && (by + e) > cur_year {
            true
        } else if last_visit_year.map_or(false, |lv| (by - lv).abs() <= 1) && (e > 1 || m > 0) {
            true
        } else if e == 0 && m > 0 && by >= cur_year - 1 {
            crate::shared::calculate_age_from_iso_date(&d.format("%Y-%m-%d").to_string())
                .map_or(false, |(cy, cm)| cy * 12 + cm < m)
        } else {
            false
        };

        if fn_is_visit_date {
            let fn_iso = d.format("%Y-%m-%d").to_string();
            visit_date = Some(fn_iso.clone());
            *last_visit_date = Some(fn_iso.clone());
            if e > 0 {
                true_birth = crate::shared::subtract_years_clamped_iso(
                    d.year(),
                    d.month(),
                    d.day(),
                    e,
                );
            } else if e == 0 && m > 0 {
                true_birth = crate::shared::subtract_months_from_iso_date(&fn_iso, m);
            } else {
                true_birth = None;
            }
        }
    } else if let Some(e) = effective_edad {
        if e > 0 {
            if let Some(ref vd) = visit_date {
                if let Ok(d) = chrono::NaiveDate::parse_from_str(vd, "%Y-%m-%d") {
                    true_birth = crate::shared::subtract_years_clamped_iso(
                        d.year(),
                        d.month(),
                        d.day(),
                        e,
                    );
                }
            }
        }
    }

    let (edad_anos, edad_meses) = crate::shared::resolve_display_age(
        effective_edad,
        effective_meses,
        true_birth.as_deref(),
    );

    ResolvedPatientDates {
        fecha_nacimiento: true_birth,
        edad_anos,
        edad_meses,
        created_at: formatted_alta.or(visit_date),
    }
}

fn stream_dbf<F>(path: &Path, max_records: Option<usize>, mut on_row: F) -> Result<(), String>
where
    F: FnMut(DbfRow<'_>) -> Result<(), String>,
{
    let mut file = File::open(path).map_err(|e| format!("{}: {}", path.display(), e))?;
    let mut header_meta = [0u8; 32];
    file.read_exact(&mut header_meta).map_err(|e| e.to_string())?;

    let num_records = u32::from_le_bytes([
        header_meta[4],
        header_meta[5],
        header_meta[6],
        header_meta[7],
    ]) as usize;
    let header_len = u16::from_le_bytes([header_meta[8], header_meta[9]]) as usize;
    let rec_len = u16::from_le_bytes([header_meta[10], header_meta[11]]) as usize;

    if header_len < 32 || rec_len == 0 || num_records == 0 {
        return Ok(());
    }

    let mut desc_buf = vec![0u8; header_len - 32];
    file.read_exact(&mut desc_buf).map_err(|e| e.to_string())?;

    let mut fields = HashMap::new();
    let mut off = 0;
    let mut rec_offset = 1usize;
    while off + 32 <= desc_buf.len() {
        if desc_buf[off] == 0x0D || desc_buf[off] == 0x00 {
            break;
        }
        let name = decode_latin1(&desc_buf[off..off + 11]).to_uppercase();
        let field_type = desc_buf[off + 11] as char;
        let length = desc_buf[off + 16] as usize;
        if rec_offset + length <= rec_len {
            fields.insert(
                name,
                DbfFieldSpan {
                    offset: rec_offset,
                    length,
                    field_type,
                },
            );
        }
        rec_offset += length;
        off += 32;
    }

    let start_idx = match max_records {
        Some(limit) => num_records.saturating_sub(limit),
        None => 0,
    };
    let total_to_read = num_records - start_idx;
    if total_to_read == 0 {
        return Ok(());
    }

    let byte_offset = (header_len + start_idx * rec_len) as u64;
    file.seek(SeekFrom::Start(byte_offset))
        .map_err(|e| e.to_string())?;

    let schema = DbfSchema { fields };
    let mut buf = vec![0u8; DBF_CHUNK_RECORDS * rec_len];
    let mut remaining = total_to_read;

    while remaining > 0 {
        let batch_recs = remaining.min(DBF_CHUNK_RECORDS);
        let target_bytes = batch_recs * rec_len;
        let slice = &mut buf[..target_bytes];
        let mut read_total = 0;
        while read_total < target_bytes {
            let n = file.read(&mut slice[read_total..]).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            read_total += n;
        }
        let actual_recs = read_total / rec_len;
        if actual_recs == 0 {
            break;
        }
        for i in 0..actual_recs {
            let rec = &slice[i * rec_len..(i + 1) * rec_len];
            if rec[0] == 0x2A {
                continue;
            }
            on_row(DbfRow {
                rec,
                schema: &schema,
            })?;
        }
        remaining -= actual_recs;
        if actual_recs < batch_recs {
            break;
        }
    }

    Ok(())
}

fn find_proyecto_dir() -> Option<PathBuf> {
    let mut candidates = vec![
        PathBuf::from("Proyecto"),
        PathBuf::from("../Proyecto"),
        PathBuf::from("../../Proyecto"),
    ];
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(parent) = exe_path.parent() {
            candidates.push(parent.join("Proyecto"));
        }
    }
    candidates.extend([
        PathBuf::from("C:/APLIOCON/Proyecto"),
        PathBuf::from("C:/Users/SUITES MASFERRER/Desktop/ApliOcon/clinica/Proyecto"),
        PathBuf::from("C:/Users/SUITES MASFERRER/Desktop/ApliOcon/Proyecto"),
    ]);
    for c in candidates {
        if c.join("paciente.dbf").is_file() {
            return Some(c);
        }
    }
    None
}

fn resolve_source_dir(custom_dir: Option<&str>) -> Result<PathBuf, String> {
    if let Some(raw) = custom_dir {
        let trimmed = raw.trim().trim_matches('"');
        if !trimmed.is_empty() {
            let p = PathBuf::from(trimmed);
            let canonical = std::fs::canonicalize(&p).map_err(|_| {
                format!(
                    "No se encontró la carpeta especificada: '{}'. Verifique la ruta.",
                    trimmed
                )
            })?;
            if !canonical.is_dir() || !canonical.join("paciente.dbf").is_file() {
                return Err(format!(
                    "La carpeta '{}' no contiene el archivo requerido 'paciente.dbf'.",
                    trimmed
                ));
            }
            return Ok(canonical);
        }
    }

    find_proyecto_dir().ok_or_else(|| {
        "No se encontró el directorio Proyecto con archivos .dbf. Indique la ruta de la carpeta Proyecto.".to_string()
    })
}

struct MigrationContext {
    user_by_name: HashMap<String, i64>,
    doctor_by_legacy: HashMap<i64, i64>,
    occupied_doctor_ids: HashSet<i64>,
    patient_by_legacy: HashMap<i64, i64>,
    occupied_patient_ids: HashSet<i64>,
}

impl MigrationContext {
    fn load(conn: &Connection) -> Result<Self, String> {
        let mut user_by_name = HashMap::new();
        {
            let mut stmt = conn
                .prepare("SELECT id, username FROM usuarios")
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))
                .map_err(|e| e.to_string())?;
            for r in rows {
                let (id, name) = r.map_err(|e| e.to_string())?;
                user_by_name.insert(name.trim().to_lowercase(), id);
            }
        }

        let mut doctor_by_legacy = HashMap::new();
        let mut occupied_doctor_ids = HashSet::new();
        {
            let mut stmt = conn
                .prepare("SELECT id, legacy_id FROM medicos")
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, Option<i64>>(1)?)))
                .map_err(|e| e.to_string())?;
            for r in rows {
                let (id, leg) = r.map_err(|e| e.to_string())?;
                occupied_doctor_ids.insert(id);
                if let Some(l) = leg {
                    doctor_by_legacy.insert(l, id);
                }
            }
        }

        let mut patient_by_legacy = HashMap::new();
        let mut occupied_patient_ids = HashSet::new();
        {
            let mut stmt = conn
                .prepare("SELECT id, legacy_id FROM pacientes")
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, Option<i64>>(1)?)))
                .map_err(|e| e.to_string())?;
            for r in rows {
                let (id, leg) = r.map_err(|e| e.to_string())?;
                occupied_patient_ids.insert(id);
                if let Some(l) = leg {
                    patient_by_legacy.insert(l, id);
                }
            }
        }

        Ok(Self {
            user_by_name,
            doctor_by_legacy,
            occupied_doctor_ids,
            patient_by_legacy,
            occupied_patient_ids,
        })
    }

    fn resolve_user(&self, raw: Option<&str>) -> Option<i64> {
        let key = raw?.trim().to_lowercase();
        if key.is_empty() {
            None
        } else {
            self.user_by_name.get(&key).copied()
        }
    }

    fn ensure_patient(&mut self, conn: &Connection, cod_pac: i64) -> Result<i64, String> {
        if let Some(&id) = self.patient_by_legacy.get(&cod_pac) {
            return Ok(id);
        }
        let assigned_id = if !self.occupied_patient_ids.contains(&cod_pac) {
            let mut stmt = conn
                .prepare_cached(
                    "INSERT INTO pacientes (id, legacy_id, nombres, apellidos, sexo) \
                     VALUES (?1, ?1, 'PACIENTE', ?2, 'FEMENINO')",
                )
                .map_err(|e| e.to_string())?;
            stmt.execute(rusqlite::params![cod_pac, format!("EXPEDIENTE #{}", cod_pac)])
                .map_err(|e| e.to_string())?;
            cod_pac
        } else {
            let mut stmt = conn
                .prepare_cached(
                    "INSERT INTO pacientes (legacy_id, nombres, apellidos, sexo) \
                     VALUES (?1, 'PACIENTE', ?2, 'FEMENINO')",
                )
                .map_err(|e| e.to_string())?;
            stmt.execute(rusqlite::params![cod_pac, format!("EXPEDIENTE #{}", cod_pac)])
                .map_err(|e| e.to_string())?;
            conn.last_insert_rowid()
        };
        self.occupied_patient_ids.insert(assigned_id);
        self.patient_by_legacy.insert(cod_pac, assigned_id);
        Ok(assigned_id)
    }
}

fn load_existing_legacy_set(conn: &Connection, table: &str) -> Result<HashSet<i64>, String> {
    let mut stmt = conn
        .prepare(&format!(
            "SELECT legacy_id FROM \"{}\" WHERE legacy_id IS NOT NULL",
            table
        ))
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |r| r.get::<_, i64>(0))
        .map_err(|e| e.to_string())?;
    let mut set = HashSet::new();
    for r in rows {
        set.insert(r.map_err(|e| e.to_string())?);
    }
    Ok(set)
}

fn migrate_users_dbf(
    conn: &Connection,
    dir: &Path,
    ctx: &mut MigrationContext,
    allow_user_insert: bool,
) -> Result<usize, String> {
    let path = dir.join("usuario.dbf");
    if !allow_user_insert || !path.is_file() {
        return Ok(0);
    }
    let mut legacy_used = load_existing_legacy_set(conn, "usuarios")?;
    let mut added = 0usize;
    stream_dbf(&path, None, |row| {
        let Some(username) = row.get_str("USUARIO") else {
            return Ok(());
        };
        let key = username.trim().to_lowercase();
        if ctx.user_by_name.contains_key(&key) {
            return Ok(());
        }
        let legacy_id = row
            .get_i64("COD_USUARI")
            .filter(|l| !legacy_used.contains(l));
        let nivel = row.get_i64("NIVEL").filter(|n| (1..=3).contains(n)).unwrap_or(3);
        let estado = match row.get_str("ESTADO").as_deref() {
            Some("D") | Some("d") => "D",
            _ => "A",
        };
        let raw_clave = row.get_str("CLAVE").unwrap_or_default();
        let plain = if raw_clave.contains('û') {
            decode_vfp_password(&raw_clave).to_lowercase()
        } else if !raw_clave.is_empty() {
            raw_clave
        } else {
            key.clone()
        };
        let pw_hash = hash_password_argon2(&plain).unwrap_or(plain);

        let mut stmt = conn
            .prepare_cached(
                "INSERT INTO usuarios (legacy_id, username, rol_id, password_hash, estado) \
                 VALUES (?1, ?2, ?3, ?4, ?5)",
            )
            .map_err(|e| e.to_string())?;
        stmt.execute(rusqlite::params![
            legacy_id,
            username.trim(),
            nivel,
            pw_hash,
            estado
        ])
        .map_err(|e| e.to_string())?;
        let new_id = conn.last_insert_rowid();
        if let Some(l) = legacy_id {
            legacy_used.insert(l);
        }
        ctx.user_by_name.insert(key, new_id);
        added += 1;
        Ok(())
    })?;
    Ok(added)
}

fn migrate_doctors_dbf(
    conn: &Connection,
    dir: &Path,
    ctx: &mut MigrationContext,
) -> Result<usize, String> {
    let path = dir.join("medico.dbf");
    if !path.is_file() {
        return Ok(0);
    }
    let mut added = 0usize;
    stream_dbf(&path, None, |row| {
        let Some(cod) = row.get_i64("CODIGO_MED") else {
            return Ok(());
        };
        if ctx.doctor_by_legacy.contains_key(&cod) {
            return Ok(());
        }
        let nombres = row.get_str("NOMBRES").unwrap_or_default();
        let apellidos = row.get_str("APELLIDOS").unwrap_or_default();
        if nombres.is_empty() && apellidos.is_empty() {
            return Ok(());
        }
        let estado = if row.get_str("DESACTIVAD").is_some() {
            "D"
        } else {
            "A"
        };
        let assigned_id = if !ctx.occupied_doctor_ids.contains(&cod) {
            let mut stmt = conn
                .prepare_cached(
                    "INSERT INTO medicos (id, legacy_id, nombres, apellidos, sexo, consultorio, direccion, \
                                          telefono_consultorio, telefono_secundario, telefono_movil, estado) \
                     VALUES (?1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
                )
                .map_err(|e| e.to_string())?;
            stmt.execute(rusqlite::params![
                cod,
                nombres,
                apellidos,
                row.get_str("SEXO"),
                row.get_str("CONSULTORI"),
                row.get_str("DIRECCION_"),
                row.get_str("TELEFONO_C"),
                row.get_str("TELEFONO_2"),
                row.get_str("TELEFONO_3"),
                estado
            ])
            .map_err(|e| e.to_string())?;
            cod
        } else {
            let mut stmt = conn
                .prepare_cached(
                    "INSERT INTO medicos (legacy_id, nombres, apellidos, sexo, consultorio, direccion, \
                                          telefono_consultorio, telefono_secundario, telefono_movil, estado) \
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
                )
                .map_err(|e| e.to_string())?;
            stmt.execute(rusqlite::params![
                cod,
                nombres,
                apellidos,
                row.get_str("SEXO"),
                row.get_str("CONSULTORI"),
                row.get_str("DIRECCION_"),
                row.get_str("TELEFONO_C"),
                row.get_str("TELEFONO_2"),
                row.get_str("TELEFONO_3"),
                estado
            ])
            .map_err(|e| e.to_string())?;
            conn.last_insert_rowid()
        };
        ctx.occupied_doctor_ids.insert(assigned_id);
        ctx.doctor_by_legacy.insert(cod, assigned_id);
        added += 1;
        Ok(())
    })?;
    Ok(added)
}

fn migrate_exams_dbf(conn: &Connection, dir: &Path) -> Result<usize, String> {
    let path = dir.join("examenes.dbf");
    if !path.is_file() {
        return Ok(0);
    }
    let mut existing_legacy = load_existing_legacy_set(conn, "cat_examenes")?;
    let mut existing_names = HashSet::new();
    {
        let mut stmt = conn
            .prepare("SELECT nombre FROM cat_examenes")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |r| r.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        for r in rows {
            existing_names.insert(r.map_err(|e| e.to_string())?.trim().to_uppercase());
        }
    }
    let mut added = 0usize;
    stream_dbf(&path, None, |row| {
        let Some(nombre) = row.get_str("AGREGADO") else {
            return Ok(());
        };
        let norm = nombre.trim().to_uppercase();
        let legacy_id = row.get_i64("COD_EXAMEN");
        if legacy_id.map_or(false, |l| existing_legacy.contains(&l)) || existing_names.contains(&norm) {
            return Ok(());
        }
        let safe_leg = legacy_id.filter(|l| !existing_legacy.contains(l));
        let mut stmt = conn
            .prepare_cached(
                "INSERT INTO cat_examenes (legacy_id, nombre, categoria, activo) VALUES (?1, ?2, 'General', 1)",
            )
            .map_err(|e| e.to_string())?;
        stmt.execute(rusqlite::params![safe_leg, nombre.trim()])
            .map_err(|e| e.to_string())?;
        if let Some(l) = safe_leg {
            existing_legacy.insert(l);
        }
        existing_names.insert(norm);
        added += 1;
        Ok(())
    })?;
    Ok(added)
}

fn migrate_patients_dbf(
    conn: &Connection,
    dir: &Path,
    ctx: &mut MigrationContext,
    max_records: Option<usize>,
    repair_existing_legacy: bool,
) -> Result<(usize, usize), String> {
    let path = dir.join("paciente.dbf");
    if !path.is_file() {
        return Ok((0, 0));
    }
    let mut added = 0usize;
    let mut repaired = 0usize;
    let mut last_visit_date: Option<String> = None;

    stream_dbf(&path, max_records, |row| {
        let Some(cod) = row.get_i64("COD_PACIEN") else {
            return Ok(());
        };

        let existing_id = ctx.patient_by_legacy.get(&cod).copied();
        if existing_id.is_some() && !repair_existing_legacy {
            return Ok(());
        }

        let raw_edad = row.get_non_neg_i64("EDAD");
        let raw_meses = row.get_non_neg_i64("MESES");
        let fecha_alta = row.get_str("FECHA");
        let raw_fn = row.get_str("FECHA_NACI");

        let resolved = resolve_vfp_patient_dates(
            raw_fn.as_deref(),
            raw_edad,
            raw_meses,
            fecha_alta.as_deref(),
            &mut last_visit_date,
        );

        let nombres = row.get_str("NOMBRES").unwrap_or_default();
        let apellidos = row.get_str("APELLIDOS").unwrap_or_default();
        let has_identity = !(nombres.is_empty() && apellidos.is_empty());
        let sexo_raw = row.get_str("SEXO").unwrap_or_else(|| "FEMENINO".to_string());
        let sexo = if sexo_raw.starts_with('M') || sexo_raw.starts_with('m') {
            "MASCULINO"
        } else {
            "FEMENINO"
        };
        let medico_id = row
            .get_i64("CODIGO_MED")
            .and_then(|m| ctx.doctor_by_legacy.get(&m).copied());
        let direccion = row.get_str("DIRECCION");
        let telefono = row.get_str("TELEFONO");
        let obs = row.get_str("EXAMENES");

        if let Some(dst_id) = existing_id {
            let mut stmt = conn
                .prepare_cached(
                    "UPDATE pacientes \
                     SET fecha_nacimiento = ?1, edad_anos = ?2, edad_meses = ?3, \
                         created_at = COALESCE(?4, created_at), \
                         nombres = CASE WHEN ?5 = 1 AND nombres = 'PACIENTE' AND apellidos LIKE 'EXPEDIENTE #%' THEN ?6 ELSE nombres END, \
                         apellidos = CASE WHEN ?5 = 1 AND nombres = 'PACIENTE' AND apellidos LIKE 'EXPEDIENTE #%' THEN ?7 ELSE apellidos END, \
                         sexo = CASE WHEN ?5 = 1 AND nombres = 'PACIENTE' AND apellidos LIKE 'EXPEDIENTE #%' THEN ?8 ELSE sexo END, \
                         medico_id = CASE WHEN ?5 = 1 AND nombres = 'PACIENTE' AND apellidos LIKE 'EXPEDIENTE #%' THEN ?9 ELSE medico_id END, \
                         direccion = CASE WHEN ?5 = 1 AND nombres = 'PACIENTE' AND apellidos LIKE 'EXPEDIENTE #%' THEN ?10 ELSE direccion END, \
                         telefono = CASE WHEN ?5 = 1 AND nombres = 'PACIENTE' AND apellidos LIKE 'EXPEDIENTE #%' THEN ?11 ELSE telefono END, \
                         observaciones = CASE WHEN ?5 = 1 AND nombres = 'PACIENTE' AND apellidos LIKE 'EXPEDIENTE #%' THEN ?12 ELSE observaciones END \
                     WHERE id = ?13 \
                       AND (fecha_nacimiento IS NOT ?1 \
                            OR edad_anos IS NOT ?2 \
                            OR edad_meses IS NOT ?3 \
                            OR (?4 IS NOT NULL AND created_at IS NOT ?4) \
                            OR (?5 = 1 AND nombres = 'PACIENTE' AND apellidos LIKE 'EXPEDIENTE #%'))",
                )
                .map_err(|e| e.to_string())?;
            let changed = stmt
                .execute(rusqlite::params![
                    resolved.fecha_nacimiento,
                    resolved.edad_anos,
                    resolved.edad_meses,
                    resolved.created_at,
                    if has_identity { 1i64 } else { 0i64 },
                    nombres,
                    apellidos,
                    sexo,
                    medico_id,
                    direccion,
                    telefono,
                    obs,
                    dst_id
                ])
                .map_err(|e| e.to_string())?;
            repaired += changed;
            return Ok(());
        }

        if !has_identity {
            return Ok(());
        }

        let assigned_id = if !ctx.occupied_patient_ids.contains(&cod) {
            let mut stmt = conn
                .prepare_cached(
                    "INSERT INTO pacientes \
                     (id, legacy_id, nombres, apellidos, sexo, fecha_nacimiento, edad_anos, edad_meses, medico_id, direccion, telefono, observaciones, created_at) \
                     VALUES (?1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, COALESCE(?12, CURRENT_TIMESTAMP))",
                )
                .map_err(|e| e.to_string())?;
            stmt.execute(rusqlite::params![
                cod,
                nombres,
                apellidos,
                sexo,
                resolved.fecha_nacimiento,
                resolved.edad_anos,
                resolved.edad_meses,
                medico_id,
                direccion,
                telefono,
                obs,
                resolved.created_at
            ])
            .map_err(|e| e.to_string())?;
            cod
        } else {
            let mut stmt = conn
                .prepare_cached(
                    "INSERT INTO pacientes \
                     (legacy_id, nombres, apellidos, sexo, fecha_nacimiento, edad_anos, edad_meses, medico_id, direccion, telefono, observaciones, created_at) \
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, COALESCE(?12, CURRENT_TIMESTAMP))",
                )
                .map_err(|e| e.to_string())?;
            stmt.execute(rusqlite::params![
                cod,
                nombres,
                apellidos,
                sexo,
                resolved.fecha_nacimiento,
                resolved.edad_anos,
                resolved.edad_meses,
                medico_id,
                direccion,
                telefono,
                obs,
                resolved.created_at
            ])
            .map_err(|e| e.to_string())?;
            conn.last_insert_rowid()
        };

        ctx.occupied_patient_ids.insert(assigned_id);
        ctx.patient_by_legacy.insert(cod, assigned_id);
        added += 1;
        Ok(())
    })?;
    Ok((added, repaired))
}

fn migrate_orders_dbf(
    conn: &Connection,
    dir: &Path,
    ctx: &mut MigrationContext,
) -> Result<usize, String> {
    let path = dir.join("orden_de.dbf");
    if !path.is_file() {
        return Ok(0);
    }
    let mut existing = load_existing_legacy_set(conn, "ordenes")?;
    let mut count = 0usize;
    stream_dbf(&path, None, |row| {
        let Some(id_orden) = row.get_i64("ID_ORDEN") else {
            return Ok(());
        };
        let Some(cod_pac) = row.get_i64("COD_PACIEN") else {
            return Ok(());
        };
        if existing.contains(&id_orden) {
            return Ok(());
        }
        let pac_id = ctx.ensure_patient(conn, cod_pac)?;
        let med_id = row
            .get_i64("CODIGO_MED")
            .and_then(|m| ctx.doctor_by_legacy.get(&m).copied());
        let usr_id = ctx.resolve_user(row.get_str("COD_USUARI").as_deref());
        let validada = row.get_bool("VALIDACION");
        let fecha = row
            .get_str("FECHA_VAL")
            .unwrap_or_else(|| "2026-11-01 08:00:00".to_string());
        let fecha_val = if validada { Some(fecha.clone()) } else { None };
        let obs = row.get_str("DESCRIPCIO");

        let mut stmt = conn
            .prepare_cached(
                "INSERT INTO ordenes (legacy_id, paciente_id, medico_id, usuario_id, fecha_orden, validada, fecha_validacion, observaciones) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            )
            .map_err(|e| e.to_string())?;
        stmt.execute(rusqlite::params![
            id_orden,
            pac_id,
            med_id,
            usr_id,
            fecha,
            if validada { 1 } else { 0 },
            fecha_val,
            obs
        ])
        .map_err(|e| e.to_string())?;
        existing.insert(id_orden);
        count += 1;
        Ok(())
    })?;
    Ok(count)
}

fn migrate_heces_dbf(
    conn: &Connection,
    dir: &Path,
    ctx: &mut MigrationContext,
    max_records: Option<usize>,
) -> Result<usize, String> {
    let path = dir.join("heces_enca.dbf");
    if !path.is_file() {
        return Ok(0);
    }
    let mut existing = load_existing_legacy_set(conn, "resultados_heces")?;
    let mut count = 0usize;
    stream_dbf(&path, max_records, |row| {
        let Some(cod_heces) = row.get_i64("COD_HECES") else {
            return Ok(());
        };
        let Some(cod_pac) = row.get_i64("COD_PACIEN") else {
            return Ok(());
        };
        if existing.contains(&cod_heces) {
            return Ok(());
        }
        let pac_id = ctx.ensure_patient(conn, cod_pac)?;
        let usr_id = ctx.resolve_user(row.get_str("COD_USUARI").as_deref());
        let fecha = row
            .get_str("FECHA_EXAM")
            .unwrap_or_else(|| "2026-11-01 08:00:00".to_string());

        let mut parasitos = Map::new();
        for &(flag_col, val_col, label) in PARASITE_COLS {
            let val = row.get_str(val_col);
            if row.get_bool(flag_col) || val.is_some() {
                parasitos.insert(
                    label.to_string(),
                    Value::String(val.unwrap_or_else(|| "POSITIVO".to_string())),
                );
            }
        }
        let parasitos_json = Value::Object(parasitos).to_string();

        let mut stmt = conn
            .prepare_cached(
                "INSERT INTO resultados_heces \
                 (legacy_id, paciente_id, usuario_id, fecha_examen, color, consistencia, mucus, sangre_oculta, \
                  leucocitos, hematies, bacterias, levaduras, macroscopico, microscopico, observaciones, parasitos_json) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)",
            )
            .map_err(|e| e.to_string())?;
        stmt.execute(rusqlite::params![
            cod_heces,
            pac_id,
            usr_id,
            fecha,
            row.get_str("COLOR"),
            row.get_str("CONSISTENC"),
            row.get_str("MUCUS"),
            row.get_str("SANGRE_OCU"),
            row.get_str("LEUCOCITOS"),
            row.get_str("HEMATIES"),
            row.get_str("BACTERIAS"),
            row.get_str("LEVADURAS"),
            row.get_str("MACROSCOPI"),
            row.get_str("MICROSCOPI"),
            row.get_str("OBSERVACIO"),
            parasitos_json,
        ])
        .map_err(|e| e.to_string())?;
        existing.insert(cod_heces);
        count += 1;
        Ok(())
    })?;
    Ok(count)
}

fn migrate_orina_dbf(
    conn: &Connection,
    dir: &Path,
    ctx: &mut MigrationContext,
    max_records: Option<usize>,
) -> Result<usize, String> {
    let path = dir.join("orina_fis.dbf");
    if !path.is_file() {
        return Ok(0);
    }
    let mut existing = load_existing_legacy_set(conn, "resultados_orina")?;
    let mut count = 0usize;
    stream_dbf(&path, max_records, |row| {
        let Some(cod_orina) = row.get_i64("COD_ORINA") else {
            return Ok(());
        };
        let Some(cod_pac) = row.get_i64("COD_PACIEN") else {
            return Ok(());
        };
        if existing.contains(&cod_orina) {
            return Ok(());
        }
        let pac_id = ctx.ensure_patient(conn, cod_pac)?;
        let usr_id = ctx.resolve_user(row.get_str("COD_USUARI").as_deref());
        let fecha = row
            .get_str("FECHA_EXAM")
            .unwrap_or_else(|| "2026-11-01 08:00:00".to_string());

        let mut sedimentos = Map::new();
        for &(col, label) in SEDIMENT_COLS {
            if let Some(val) = row.get_str(col) {
                if !val.eq_ignore_ascii_case("NO SE OBSERVAN") {
                    sedimentos.insert(label.to_string(), Value::String(val));
                }
            }
        }
        let sedimentos_json = Value::Object(sedimentos).to_string();

        let mut stmt = conn
            .prepare_cached(
                "INSERT INTO resultados_orina \
                 (legacy_id, paciente_id, usuario_id, fecha_examen, color, aspecto, ph, densidad, nitritos, \
                  glucosa, proteina, pigmentos_biliares, cuerpos_cetonicos, urobilinogeno, \
                  hemoglobina, sangre_oculta, hematies, leucocitos, celulas_epiteliales, bacterias, sedimentos_json, observaciones) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22)",
            )
            .map_err(|e| e.to_string())?;
        stmt.execute(rusqlite::params![
            cod_orina,
            pac_id,
            usr_id,
            fecha,
            row.get_str("COLOR"),
            row.get_str("ASPECTO"),
            row.get_f64("PH"),
            row.get_i64("DENSIDAD"),
            row.get_str("NITRITOS"),
            row.get_str("GLUCOSA"),
            row.get_str("PROTEINA"),
            row.get_str("P_BILIARES"),
            row.get_str("CUERPOS_CE"),
            row.get_str("UROBILINOG"),
            row.get_str("HEMOGLOBIN"),
            row.get_str("SANGRE_OCU"),
            row.get_str("HEMATIES"),
            row.get_str("LEUCOCITOS"),
            row.get_str("CELULAS_EP"),
            row.get_str("BACTERIAS"),
            sedimentos_json,
            row.get_str("OBSERVACIO"),
        ])
        .map_err(|e| e.to_string())?;
        existing.insert(cod_orina);
        count += 1;
        Ok(())
    })?;
    Ok(count)
}

fn migrate_hematologia_dbf(
    conn: &Connection,
    dir: &Path,
    ctx: &mut MigrationContext,
    max_records: Option<usize>,
) -> Result<usize, String> {
    let path = dir.join("hematologia.dbf");
    if !path.is_file() {
        return Ok(0);
    }
    let mut existing = load_existing_legacy_set(conn, "resultados_hematologia")?;
    let mut count = 0usize;
    stream_dbf(&path, max_records, |row| {
        let Some(cod_hem) = row
            .get_i64("COD_HEMO")
            .or_else(|| row.get_i64("COD_HEMATO"))
            .or_else(|| row.get_i64("COD_PACIEN"))
        else {
            return Ok(());
        };
        let Some(cod_pac) = row.get_i64("COD_PACIEN") else {
            return Ok(());
        };
        if existing.contains(&cod_hem) {
            return Ok(());
        }
        let pac_id = ctx.ensure_patient(conn, cod_pac)?;
        let usr_id = ctx.resolve_user(
            row.get_str("INGRESADOX")
                .or_else(|| row.get_str("COD_USUARI"))
                .as_deref(),
        );
        let fecha = row
            .get_str("FECHA_EXAM")
            .unwrap_or_else(|| "2026-11-01 08:00:00".to_string());

        let banda = row.get_f64("NEUTRO_BAN").or_else(|| row.get_f64("NEUTROFILO"));
        let seg = row.get_f64("NEUTRO_SEG").or_else(|| row.get_f64("NEUTROFIL2"));

        let mut stmt = conn
            .prepare_cached(
                "INSERT INTO resultados_hematologia \
                 (legacy_id, paciente_id, usuario_id, fecha_examen, globulos_rojos, hemoglobina, hematocrito, \
                  vcm, gbcm, chbcm, globulos_blancos, neutrofilos_banda, neutrofilos_segmentados, \
                  linfocitos, eosinofilos, basofilos, monocitos, reticulocitos, plaquetas, eritrosedimentacion, observaciones) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21)",
            )
            .map_err(|e| e.to_string())?;
        stmt.execute(rusqlite::params![
            cod_hem,
            pac_id,
            usr_id,
            fecha,
            row.get_i64("GLOBULOS_R"),
            row.get_f64("HEMOGLOBIN"),
            row.get_i64("HEMATOCRIT"),
            row.get_f64("VCM"),
            row.get_f64("GBCM"),
            row.get_f64("CHBCM"),
            row.get_f64("GLOBULOS_B"),
            banda,
            seg,
            row.get_f64("LINFOCITOS"),
            row.get_f64("EOSINOFILO"),
            row.get_f64("BASOFILOS"),
            row.get_f64("MONOCITOS"),
            row.get_f64("RETICULOCI"),
            row.get_i64("PLAQUETAS"),
            row.get_i64("ERITROSEDI"),
            row.get_str("OBSERVACIO"),
        ])
        .map_err(|e| e.to_string())?;
        existing.insert(cod_hem);
        count += 1;
        Ok(())
    })?;
    Ok(count)
}

fn migrate_quimica_dbf(
    conn: &Connection,
    dir: &Path,
    ctx: &mut MigrationContext,
    max_records: Option<usize>,
) -> Result<usize, String> {
    let path = dir.join("quimica.dbf");
    if !path.is_file() {
        return Ok(0);
    }
    let mut existing = load_existing_legacy_set(conn, "resultados_quimica")?;
    let mut count = 0usize;
    stream_dbf(&path, max_records, |row| {
        let Some(cod_qui) = row
            .get_i64("COD_QUIMIC")
            .or_else(|| row.get_i64("COD_PACIEN"))
        else {
            return Ok(());
        };
        let Some(cod_pac) = row.get_i64("COD_PACIEN") else {
            return Ok(());
        };
        if existing.contains(&cod_qui) {
            return Ok(());
        }
        let pac_id = ctx.ensure_patient(conn, cod_pac)?;
        let usr_id = ctx.resolve_user(row.get_str("COD_USUARI").as_deref());
        let fecha = row
            .get_str("FECHA_EXAM")
            .unwrap_or_else(|| "2026-11-01 08:00:00".to_string());

        let mut rangos = Map::new();
        for &(r_col, u_col, key) in QUIMICA_RANGE_COLS {
            if let Some(r_val) = row.get_str(r_col) {
                let text = match row.get_str(u_col) {
                    Some(unit) => format!("{} {}", r_val, unit),
                    None => r_val,
                };
                rangos.insert(key.to_string(), Value::String(text));
            }
        }
        let rangos_json = Value::Object(rangos).to_string();

        let mut stmt = conn
            .prepare_cached(
                "INSERT INTO resultados_quimica \
                 (legacy_id, paciente_id, usuario_id, fecha_examen, glucosa, glucosa_pp, glucosa_tamizaje, \
                  creatinina, acido_urico, nitrogeno_ureico, urea, colesterol, trigliceridos, colesterol_hdl, \
                  colesterol_ldl, got, gpt, bilirrubina_total, bilirrubina_directa, bilirrubina_indirecta, \
                  proteinas_totales, albumina, globulina, relacion_ag, calcio, fosforo, magnesio, sodio, \
                  potasio, cloro, lipasa, amilasa, fosfatasa_alcalina, fosfatasa_acida, deshidrogenasa, \
                  hierro_serico, porcentaje_saturacion, rangos_json) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, \
                         ?21, ?22, ?23, ?24, ?25, ?26, ?27, ?28, ?29, ?30, ?31, ?32, ?33, ?34, ?35, ?36, ?37, ?38)",
            )
            .map_err(|e| e.to_string())?;
        stmt.execute(rusqlite::params![
            cod_qui,
            pac_id,
            usr_id,
            fecha,
            row.get_f64("GLUCOSA"),
            row.get_f64("GLUCOSA_PP"),
            row.get_f64("GLUCOSA_TA"),
            row.get_f64("CREATININA"),
            row.get_f64("ACIDO_URIC"),
            row.get_f64("NITROGENO_"),
            row.get_f64("UREA"),
            row.get_f64("COLESTEROL"),
            row.get_f64("TRIGLICERI"),
            row.get_f64("HDL"),
            row.get_f64("LDL"),
            row.get_f64("GOT"),
            row.get_f64("GPT"),
            row.get_f64("BILIRRUBIN"),
            row.get_f64("BILIRRUBI3"),
            row.get_f64("BILIRRUBI2"),
            row.get_f64("PROTEINAS_"),
            row.get_f64("ALBUMINA"),
            row.get_f64("GLOBULINA"),
            row.get_f64("RELACION_A"),
            row.get_f64("CALCIO"),
            row.get_f64("FOSFORO"),
            row.get_f64("MAGNESIO"),
            row.get_f64("SODIO"),
            row.get_f64("POTASIO"),
            row.get_f64("CLORO"),
            row.get_f64("LIPASA"),
            row.get_f64("AMILASA"),
            row.get_f64("FOSFATASA_"),
            row.get_f64("FOSFATASA2"),
            row.get_f64("DESHIDROGE"),
            row.get_f64("HIERRO_SER"),
            row.get_f64("PORCENTAJE"),
            rangos_json,
        ])
        .map_err(|e| e.to_string())?;
        existing.insert(cod_qui);
        count += 1;
        Ok(())
    })?;
    Ok(count)
}

fn migrate_bacteriologia_dbf(
    conn: &Connection,
    dir: &Path,
    ctx: &mut MigrationContext,
    max_records: Option<usize>,
) -> Result<(usize, usize), String> {
    let path = dir.join("bacteriolo.dbf");
    if !path.is_file() {
        return Ok((0, 0));
    }
    let mut existing = load_existing_legacy_set(conn, "resultados_bacteriologia")?;
    let mut count = 0usize;
    let mut abx_count = 0usize;
    stream_dbf(&path, max_records, |row| {
        let Some(cod_bac) = row.get_i64("COD_BATELO") else {
            return Ok(());
        };
        let Some(cod_pac) = row.get_i64("COD_PACIEN") else {
            return Ok(());
        };
        if existing.contains(&cod_bac) {
            return Ok(());
        }
        let pac_id = ctx.ensure_patient(conn, cod_pac)?;
        let usr_id = ctx.resolve_user(row.get_str("COD_USUARI").as_deref());
        let fecha = row
            .get_str("FECHA_EXAM")
            .unwrap_or_else(|| "2026-11-01 08:00:00".to_string());

        let mut sensibles = Vec::new();
        let mut resistentes = Vec::new();
        let mut obs_parts = Vec::new();

        for &col in SENSIBLE_COLS {
            if let Some(abx) = row.get_str(col) {
                obs_parts.push(format!("Sensible: {}", abx));
                sensibles.push(abx);
            }
        }
        for &col in RESISTENTE_COLS {
            if let Some(abx) = row.get_str(col) {
                obs_parts.push(format!("Resistente: {}", abx));
                resistentes.push(abx);
            }
        }
        let obs = obs_parts.join(" | ");
        let muestra = row.get_str("NOMBRE_MUE");

        let mut stmt = conn
            .prepare_cached(
                "INSERT INTO resultados_bacteriologia \
                 (legacy_id, paciente_id, usuario_id, fecha_examen, muestra, tipo_cultivo, bacteria_aislada, recuento_colonias, observaciones) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            )
            .map_err(|e| e.to_string())?;
        stmt.execute(rusqlite::params![
            cod_bac,
            pac_id,
            usr_id,
            fecha,
            muestra,
            muestra,
            row.get_str("NOMBRE_BAC"),
            row.get_str("RECUENTO"),
            obs,
        ])
        .map_err(|e| e.to_string())?;

        let bact_id = conn.last_insert_rowid();
        let mut abx_stmt = conn
            .prepare_cached(
                "INSERT INTO antibiograma_detalle (bacteriologia_id, antibiotico, interpretacion) \
                 VALUES (?1, ?2, ?3)",
            )
            .map_err(|e| e.to_string())?;
        for abx in sensibles {
            abx_stmt
                .execute(rusqlite::params![bact_id, abx, "Sensible"])
                .map_err(|e| e.to_string())?;
            abx_count += 1;
        }
        for abx in resistentes {
            abx_stmt
                .execute(rusqlite::params![bact_id, abx, "Resistente"])
                .map_err(|e| e.to_string())?;
            abx_count += 1;
        }

        existing.insert(cod_bac);
        count += 1;
        Ok(())
    })?;
    Ok((count, abx_count))
}

fn migrate_diversos_dbf(
    conn: &Connection,
    dir: &Path,
    ctx: &mut MigrationContext,
    max_records: Option<usize>,
) -> Result<usize, String> {
    let path = dir.join("diversos.dbf");
    if !path.is_file() {
        return Ok(0);
    }
    let mut existing = load_existing_legacy_set(conn, "resultados_diversos")?;
    let mut count = 0usize;
    stream_dbf(&path, max_records, |row| {
        let Some(cod_div) = row.get_i64("COD_DIVERS") else {
            return Ok(());
        };
        let Some(cod_pac) = row.get_i64("COD_PACIEN") else {
            return Ok(());
        };
        if existing.contains(&cod_div) {
            return Ok(());
        }
        let pac_id = ctx.ensure_patient(conn, cod_pac)?;
        let usr_id = ctx.resolve_user(row.get_str("COD_USUARI").as_deref());
        let fecha = row
            .get_str("FECHA_EXAM")
            .unwrap_or_else(|| "2026-11-01 08:00:00".to_string());
        let examen = row
            .get_str("EXA_REALIZ")
            .unwrap_or_else(|| "EXAMEN DIVERSO".to_string());

        let mut stmt = conn
            .prepare_cached(
                "INSERT INTO resultados_diversos \
                 (legacy_id, paciente_id, usuario_id, fecha_examen, examen_realizado, muestra, \
                  observacion_1, observacion_2, observacion_3, observacion_4) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            )
            .map_err(|e| e.to_string())?;
        stmt.execute(rusqlite::params![
            cod_div,
            pac_id,
            usr_id,
            fecha,
            examen,
            row.get_str("MUESTRA"),
            row.get_str("OBSERVACIO"),
            row.get_str("OBSERVACI2"),
            row.get_str("OBSERVACI3"),
            row.get_str("OBSERVACI4"),
        ])
        .map_err(|e| e.to_string())?;
        existing.insert(cod_div);
        count += 1;
        Ok(())
    })?;
    Ok(count)
}

fn migrate_from_dir(
    conn: &Connection,
    dir: &Path,
    max_records: Option<usize>,
    allow_user_insert: bool,
    repair_existing_legacy: bool,
) -> Result<String, String> {
    let tx = conn
        .unchecked_transaction()
        .map_err(|e| format!("No se pudo iniciar transacción de migración DBF: {}", e))?;

    let mut ctx = MigrationContext::load(&tx)?;
    let users_added = migrate_users_dbf(&tx, dir, &mut ctx, allow_user_insert)?;
    let docs_added = migrate_doctors_dbf(&tx, dir, &mut ctx)?;
    let exams_added = migrate_exams_dbf(&tx, dir)?;
    let pac_limit = max_records;
    let res_limit = max_records.map(|m| m / 2);

    let (pac_added, pac_repaired) =
        migrate_patients_dbf(&tx, dir, &mut ctx, pac_limit, repair_existing_legacy)?;
    let ord_added = migrate_orders_dbf(&tx, dir, &mut ctx)?;
    let heces_added = migrate_heces_dbf(&tx, dir, &mut ctx, res_limit)?;
    let orina_added = migrate_orina_dbf(&tx, dir, &mut ctx, res_limit)?;
    let hema_added = migrate_hematologia_dbf(&tx, dir, &mut ctx, res_limit)?;
    let quim_added = migrate_quimica_dbf(&tx, dir, &mut ctx, res_limit)?;
    let (bact_added, abx_added) = migrate_bacteriologia_dbf(&tx, dir, &mut ctx, res_limit)?;
    let div_added = migrate_diversos_dbf(&tx, dir, &mut ctx, res_limit)?;

    tx.commit()
        .map_err(|e| format!("Error al confirmar migración DBF: {}", e))?;

    Ok(format!(
        "Migración DBF completada (Origen: {} — Pacientes: +{} [Actualizados: {}], Médicos: +{}, Catálogo: +{}, Órdenes: +{}, Heces: +{}, Orina: +{}, Hematología: +{}, Química: +{}, Bacteriología: +{} [Antibiogramas: +{}], Diversos: +{}, Usuarios: +{})",
        dir.display(),
        pac_added,
        pac_repaired,
        docs_added,
        exams_added,
        ord_added,
        heces_added,
        orina_added,
        hema_added,
        quim_added,
        bact_added,
        abx_added,
        div_added,
        users_added
    ))
}

pub fn seed_from_dbf(conn: &Connection, max_records: usize) -> Result<String, String> {
    let Some(dir) = find_proyecto_dir() else {
        return Err("No se encontró el directorio Proyecto con archivos .dbf".to_string());
    };
    migrate_from_dir(conn, &dir, Some(max_records), true, false)
}

#[tauri::command]
pub async fn run_migration(
    source_dir: Option<String>,
    state: State<'_, DbConnection>,
    auth: State<'_, AuthState>,
) -> Result<String, String> {
    let session = auth.require_roles(&[1, 2])?;
    let conn_arc = state.conn.clone();
    let db_path = state.path.clone();

    tauri::async_runtime::spawn_blocking(move || {
        let dir = resolve_source_dir(source_dir.as_deref())?;
        let conn = conn_arc.lock().map_err(|e| e.to_string())?;
        let backup_path = create_backup_snapshot(&conn, &db_path, "apliocon_pre_dbf_full")?;
        let res = migrate_from_dir(&conn, &dir, None, session.role_id == 1, true)?;
        migrate_plaintext_passwords_to_argon2(&conn);
        log_action(&conn, session.user_id, "run_migration", &res);
        Ok(format!("{} · Respaldo previo: {}", res, backup_path))
    })
    .await
    .map_err(|e| format!("Error interno al ejecutar migración DBF: {}", e))?
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn write_test_dbf(path: &Path, field_specs: &[(&str, char, u8)], rows: &[Vec<String>]) {
        let header_len: u16 = (32 + field_specs.len() * 32 + 1) as u16;
        let rec_len: u16 = 1 + field_specs.iter().map(|(_, _, l)| *l as u16).sum::<u16>();
        let mut f = File::create(path).unwrap();

        let mut hdr = [0u8; 32];
        hdr[0] = 0x30;
        hdr[4..8].copy_from_slice(&(rows.len() as u32).to_le_bytes());
        hdr[8..10].copy_from_slice(&header_len.to_le_bytes());
        hdr[10..12].copy_from_slice(&rec_len.to_le_bytes());
        f.write_all(&hdr).unwrap();

        for &(name, ftype, flen) in field_specs {
            let mut desc = [0u8; 32];
            let nb = name.as_bytes();
            desc[..nb.len().min(11)].copy_from_slice(&nb[..nb.len().min(11)]);
            desc[11] = ftype as u8;
            desc[16] = flen;
            f.write_all(&desc).unwrap();
        }
        f.write_all(&[0x0D]).unwrap();

        for row in rows {
            f.write_all(&[0x20]).unwrap();
            for (idx, &(_, _, flen)) in field_specs.iter().enumerate() {
                let mut cell = vec![b' '; flen as usize];
                let val = row.get(idx).map(|s| s.as_bytes()).unwrap_or(b"");
                let take = val.len().min(flen as usize);
                cell[..take].copy_from_slice(&val[..take]);
                f.write_all(&cell).unwrap();
            }
        }
    }

    #[test]
    fn migrates_full_dbf_history_above_legacy_limit_and_remaps_all_areas() {
        let tmp_dir =
            std::env::temp_dir().join(format!("clinicasuite_dbf_full_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&tmp_dir);
        std::fs::create_dir_all(&tmp_dir).unwrap();

        let mut pac_rows = Vec::new();
        for i in 1..=1205usize {
            pac_rows.push(vec![
                i.to_string(),
                format!("PACIENTE{}", i),
                "PRUEBA".to_string(),
                "M".to_string(),
                "30".to_string(),
            ]);
        }
        write_test_dbf(
            &tmp_dir.join("paciente.dbf"),
            &[
                ("COD_PACIEN", 'N', 10),
                ("NOMBRES", 'C', 30),
                ("APELLIDOS", 'C', 30),
                ("SEXO", 'C', 10),
                ("EDAD", 'N', 3),
            ],
            &pac_rows,
        );
        write_test_dbf(
            &tmp_dir.join("hematologia.dbf"),
            &[
                ("COD_PACIEN", 'N', 10),
                ("COD_HEMO", 'N', 10),
                ("HEMOGLOBIN", 'N', 10),
                ("NEUTRO_BAN", 'N', 10),
                ("NEUTRO_SEG", 'N', 10),
                ("RETICULOCI", 'N', 10),
            ],
            &[vec![
                "1".to_string(),
                "500".to_string(),
                "13.8".to_string(),
                "2.0".to_string(),
                "61.5".to_string(),
                "1.4".to_string(),
            ]],
        );
        write_test_dbf(
            &tmp_dir.join("heces_enca.dbf"),
            &[
                ("COD_PACIEN", 'N', 10),
                ("COD_HECES", 'N', 10),
                ("COLOR", 'C', 15),
                ("GIARDIA_QU", 'L', 1),
                ("VA_GIQUIST", 'C', 15),
            ],
            &[vec![
                "1".to_string(),
                "900".to_string(),
                "CAFE".to_string(),
                "T".to_string(),
                "ESCASOS".to_string(),
            ]],
        );
        write_test_dbf(
            &tmp_dir.join("bacteriolo.dbf"),
            &[
                ("COD_BATELO", 'N', 10),
                ("COD_PACIEN", 'N', 10),
                ("NOMBRE_MUE", 'C', 30),
                ("A_SENSIBLE", 'C', 30),
                ("A_RESISTE5", 'C', 30),
            ],
            &[vec![
                "700".to_string(),
                "1205".to_string(),
                "UROCULTIVO".to_string(),
                "IMIPENEM".to_string(),
                "PIPERACILINE".to_string(),
            ]],
        );

        let db_path = tmp_dir.join("test_full.db");
        let conn = Connection::open(&db_path).unwrap();
        crate::database::create_schema(&conn).unwrap();

        let summary = migrate_from_dir(&conn, &tmp_dir, None, false, false).unwrap();
        assert!(summary.contains("Pacientes: +1205"), "summary={}", summary);

        let total_pac: i64 = conn
            .query_row("SELECT count(*) FROM pacientes WHERE legacy_id <= 1205", [], |r| r.get(0))
            .unwrap();
        assert_eq!(total_pac, 1205);

        let hema: (f64, f64, f64) = conn
            .query_row(
                "SELECT neutrofilos_banda, neutrofilos_segmentados, reticulocitos \
                 FROM resultados_hematologia WHERE legacy_id = 500",
                [],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .unwrap();
        assert!((hema.0 - 2.0).abs() < 0.01);
        assert!((hema.1 - 61.5).abs() < 0.01);
        assert!((hema.2 - 1.4).abs() < 0.01);

        let pjson: String = conn
            .query_row(
                "SELECT parasitos_json FROM resultados_heces WHERE legacy_id = 900",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert!(pjson.contains("Giardia lamblia quistes"));
        assert!(pjson.contains("ESCASOS"));

        let abx_cnt: i64 = conn
            .query_row("SELECT count(*) FROM antibiograma_detalle", [], |r| r.get(0))
            .unwrap();
        assert!(abx_cnt >= 2);

        // Re-ejecutar migración debe omitir duplicados
        let rerun = migrate_from_dir(&conn, &tmp_dir, None, false, false).unwrap();
        assert!(rerun.contains("Pacientes: +0"));

        drop(conn);
        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn preserves_real_birthdates_fixes_visit_dates_and_repairs_babies() {
        let tmp_dir = std::env::temp_dir()
            .join(format!("clinicasuite_age_fix_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&tmp_dir);
        std::fs::create_dir_all(&tmp_dir).unwrap();

        write_test_dbf(
            &tmp_dir.join("paciente.dbf"),
            &[
                ("COD_PACIEN", 'N', 10),
                ("NOMBRES", 'C', 30),
                ("APELLIDOS", 'C', 30),
                ("SEXO", 'C', 10),
                ("FECHA_NACI", 'D', 8),
                ("EDAD", 'N', 3),
                ("MESES", 'N', 6),
            ],
            &[
                // Visitante de 2015 con FN igual a fecha de visita (2015 + 19 > 2026) -> nac 1996
                vec!["30234".into(), "CARLOS".into(), "PEREZ".into(), "M".into(), "20150520".into(), "19".into(), "".into()],
                // Visitante real nacido en 1983 (edad 31 cuando vino en 2015) -> debe conservar 1983-09-21!
                vec!["30236".into(), "MARIA".into(), "GOMEZ".into(), "F".into(), "19830921".into(), "31".into(), "".into()],
                // Visitante de 2024 con FN = fecha de visita (20240103) y EDAD=50 -> nac 1974-01-03
                vec!["67181".into(), "PEDRO".into(), "RUIZ".into(), "M".into(), "20240103".into(), "50".into(), "".into()],
                // Bebé de 3 meses registrado en 2026-10-26 con EDAD vacío y MESES=3 -> nac 2026-07-26
                vec!["70766".into(), "SOFIA".into(), "LARA".into(), "F".into(), "20261026".into(), "".into(), "3".into()],
            ],
        );

        let conn = Connection::open_in_memory().unwrap();
        crate::database::create_schema(&conn).unwrap();

        // Simular registro previamente corrompido (1995 en lugar de 1983)
        conn.execute(
            "INSERT INTO pacientes (id, legacy_id, nombres, apellidos, sexo, fecha_nacimiento, edad_anos) \
             VALUES (30236, 30236, 'MARIA', 'GOMEZ', 'FEMENINO', '1995-09-21', 31)",
            [],
        )
        .unwrap();

        let msg = migrate_from_dir(&conn, &tmp_dir, None, false, true).unwrap();
        assert!(msg.contains("Pacientes: +3 [Actualizados: 1]"), "msg={}", msg);

        let (fn_30234, age_30234): (String, i64) = conn
            .query_row("SELECT fecha_nacimiento, edad_anos FROM pacientes WHERE id = 30234", [], |r| Ok((r.get(0)?, r.get(1)?)))
            .unwrap();
        assert_eq!(fn_30234, "1996-05-20");
        assert!(age_30234 >= 30);

        let (fn_30236, age_30236): (String, i64) = conn
            .query_row("SELECT fecha_nacimiento, edad_anos FROM pacientes WHERE id = 30236", [], |r| Ok((r.get(0)?, r.get(1)?)))
            .unwrap();
        assert_eq!(fn_30236, "1983-09-21");
        assert!(age_30236 >= 43);

        let (fn_67181, age_67181): (String, i64) = conn
            .query_row("SELECT fecha_nacimiento, edad_anos FROM pacientes WHERE id = 67181", [], |r| Ok((r.get(0)?, r.get(1)?)))
            .unwrap();
        assert_eq!(fn_67181, "1974-01-03");
        assert!(age_67181 >= 52);

        let (fn_70766, age_70766, m_70766): (String, i64, i64) = conn
            .query_row("SELECT fecha_nacimiento, edad_anos, edad_meses FROM pacientes WHERE id = 70766", [], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
            .unwrap();
        assert_eq!(fn_70766, "2026-07-26");
        assert_eq!(age_70766, 0);
        assert!(m_70766 >= 3);

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn migrates_real_proyecto_history_into_temp_db_when_available() {
        let real_dir = Path::new("../Proyecto");
        if !real_dir.join("paciente.dbf").is_file() {
            return;
        }
        let tmp_dir = std::env::temp_dir()
            .join(format!("clinicasuite_real_dbf_bench_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&tmp_dir);
        std::fs::create_dir_all(&tmp_dir).unwrap();
        let db_path = tmp_dir.join("full_real.db");

        // Crear esquema limpio sin seed previo para medir migración íntegra de todos los DBF reales
        let conn = Connection::open(&db_path).unwrap();
        conn.execute_batch("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;")
            .unwrap();
        crate::database::create_schema(&conn).unwrap();
        let t0 = std::time::Instant::now();
        let msg = migrate_from_dir(&conn, real_dir, None, true, false).unwrap();
        let elapsed = t0.elapsed();
        println!("Real Proyecto migration took {:?}: {}", elapsed, msg);

        let total_pac: i64 = conn
            .query_row("SELECT count(*) FROM pacientes", [], |r| r.get(0))
            .unwrap();
        let total_div: i64 = conn
            .query_row("SELECT count(*) FROM resultados_diversos", [], |r| r.get(0))
            .unwrap();
        let total_orina: i64 = conn
            .query_row("SELECT count(*) FROM resultados_orina", [], |r| r.get(0))
            .unwrap();
        let total_heces: i64 = conn
            .query_row("SELECT count(*) FROM resultados_heces", [], |r| r.get(0))
            .unwrap();
        let total_quim: i64 = conn
            .query_row("SELECT count(*) FROM resultados_quimica", [], |r| r.get(0))
            .unwrap();
        let total_bact: i64 = conn
            .query_row("SELECT count(*) FROM resultados_bacteriologia", [], |r| r.get(0))
            .unwrap();
        let total_hema: i64 = conn
            .query_row("SELECT count(*) FROM resultados_hematologia", [], |r| r.get(0))
            .unwrap();

        assert!(total_pac >= 69_000, "pacientes={}", total_pac);
        assert!(total_div >= 64_000, "diversos={}", total_div);
        assert!(total_orina >= 39_000, "orina={}", total_orina);
        assert!(total_heces >= 26_000, "heces={}", total_heces);
        assert!(total_quim >= 11_000, "quimica={}", total_quim);
        assert!(total_bact >= 1_800, "bacteriologia={}", total_bact);
        assert!(total_hema >= 750, "hematologia={}", total_hema);

        drop(conn);
        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn upgrades_placeholder_patient_when_real_dbf_arrives() {
        let tmp_dir = std::env::temp_dir()
            .join(format!("clinicasuite_placeholder_upgrade_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&tmp_dir);
        std::fs::create_dir_all(&tmp_dir).unwrap();

        let conn = Connection::open_in_memory().unwrap();
        crate::database::create_schema(&conn).unwrap();
        conn.execute(
            "INSERT INTO pacientes (id, legacy_id, nombres, apellidos, sexo, created_at) \
             VALUES (82509, 82509, 'PACIENTE', 'EXPEDIENTE #82509', 'FEMENINO', '2026-11-18 09:49:00')",
            [],
        )
        .unwrap();

        write_test_dbf(
            &tmp_dir.join("paciente.dbf"),
            &[
                ("COD_PACIEN", 'N', 10),
                ("NOMBRES", 'C', 30),
                ("APELLIDOS", 'C', 30),
                ("SEXO", 'C', 10),
                ("FECHA_NACI", 'D', 8),
                ("EDAD", 'N', 3),
                ("MESES", 'N', 6),
                ("FECHA", 'D', 8),
                ("DIRECCION", 'C', 30),
                ("TELEFONO", 'C', 15),
            ],
            &[vec![
                "82509".into(),
                "ELENA".into(),
                "CASTRO".into(),
                "F".into(),
                "19960520".into(),
                "30".into(),
                "".into(),
                "20260904".into(),
                "SANTA TECLA".into(),
                "7777-8888".into(),
            ]],
        );

        let msg = migrate_from_dir(&conn, &tmp_dir, None, false, true).unwrap();
        assert!(msg.contains("Pacientes: +0 [Actualizados: 1]"), "msg={}", msg);

        let (nom, ape, fn_date, age, created, dir, tel): (
            String,
            String,
            Option<String>,
            Option<i64>,
            Option<String>,
            Option<String>,
            Option<String>,
        ) = conn
            .query_row(
                "SELECT nombres, apellidos, fecha_nacimiento, edad_anos, created_at, direccion, telefono \
                 FROM pacientes WHERE id = 82509",
                [],
                |r| {
                    Ok((
                        r.get(0)?,
                        r.get(1)?,
                        r.get(2)?,
                        r.get(3)?,
                        r.get(4)?,
                        r.get(5)?,
                        r.get(6)?,
                    ))
                },
            )
            .unwrap();
        assert_eq!(nom, "ELENA");
        assert_eq!(ape, "CASTRO");
        assert_eq!(fn_date.as_deref(), Some("1996-05-20"));
        assert!(age.unwrap_or(0) >= 30);
        assert_eq!(created.as_deref(), Some("2026-09-04"));
        assert_eq!(dir.as_deref(), Some("SANTA TECLA"));
        assert_eq!(tel.as_deref(), Some("7777-8888"));

        // Segunda corrida no debe duplicar ni volver a actualizar
        let msg2 = migrate_from_dir(&conn, &tmp_dir, None, false, true).unwrap();
        assert!(msg2.contains("Pacientes: +0 [Actualizados: 0]"), "msg2={}", msg2);

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }
}
