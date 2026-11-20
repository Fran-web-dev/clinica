use crate::commands::settings::create_backup_snapshot;
use crate::database::{migrate_plaintext_passwords_to_argon2, DbConnection};
use crate::services::audit::log_action;
use crate::services::session::AuthState;
use rusqlite::types::Value;
use rusqlite::{Connection, OpenFlags, TransactionBehavior};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use tauri::State;

const MAX_MERGE_FILE_BYTES: usize = 128 * 1024 * 1024;
const SQLITE_MAGIC: &[u8; 16] = b"SQLite format 3\0";

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseMergeSummary {
    pub backup_path: String,
    pub source_name: String,
    pub usuarios_added: usize,
    pub medicos_added: usize,
    pub examenes_added: usize,
    pub pacientes_added: usize,
    pub ordenes_added: usize,
    pub resultados_added: usize,
    pub antibiogramas_added: usize,
    pub skipped_duplicates: usize,
    pub warnings: Vec<String>,
}

#[derive(Default)]
struct MergeCounts {
    usuarios_added: usize,
    medicos_added: usize,
    examenes_added: usize,
    pacientes_added: usize,
    ordenes_added: usize,
    resultados_added: usize,
    antibiogramas_added: usize,
    skipped_duplicates: usize,
    warnings: Vec<String>,
}

struct ResultTableSpec {
    table: &'static str,
    columns: &'static [&'static str],
}

const RESULT_TABLE_SPECS: &[ResultTableSpec] = &[
    ResultTableSpec {
        table: "resultados_heces",
        columns: &[
            "color",
            "consistencia",
            "mucus",
            "sangre_oculta",
            "leucocitos",
            "hematies",
            "bacterias",
            "levaduras",
            "macroscopico",
            "microscopico",
            "observaciones",
            "parasitos_json",
            "created_at",
        ],
    },
    ResultTableSpec {
        table: "resultados_orina",
        columns: &[
            "color",
            "aspecto",
            "ph",
            "densidad",
            "nitritos",
            "glucosa",
            "proteina",
            "pigmentos_biliares",
            "cuerpos_cetonicos",
            "urobilinogeno",
            "hemoglobina",
            "sangre_oculta",
            "hematies",
            "leucocitos",
            "celulas_epiteliales",
            "bacterias",
            "sedimentos_json",
            "observaciones",
            "created_at",
        ],
    },
    ResultTableSpec {
        table: "resultados_hematologia",
        columns: &[
            "globulos_rojos",
            "hemoglobina",
            "hematocrito",
            "vcm",
            "gbcm",
            "chbcm",
            "globulos_blancos",
            "neutrofilos_banda",
            "neutrofilos_segmentados",
            "linfocitos",
            "eosinofilos",
            "basofilos",
            "monocitos",
            "reticulocitos",
            "plaquetas",
            "eritrosedimentacion",
            "observaciones",
            "created_at",
        ],
    },
    ResultTableSpec {
        table: "resultados_quimica",
        columns: &[
            "glucosa",
            "glucosa_pp",
            "glucosa_tamizaje",
            "creatinina",
            "acido_urico",
            "nitrogeno_ureico",
            "urea",
            "colesterol",
            "trigliceridos",
            "colesterol_hdl",
            "colesterol_ldl",
            "got",
            "gpt",
            "bilirrubina_total",
            "bilirrubina_directa",
            "bilirrubina_indirecta",
            "proteinas_totales",
            "albumina",
            "globulina",
            "relacion_ag",
            "calcio",
            "fosforo",
            "magnesio",
            "sodio",
            "potasio",
            "cloro",
            "lipasa",
            "amilasa",
            "fosfatasa_alcalina",
            "fosfatasa_acida",
            "deshidrogenasa",
            "hierro_serico",
            "porcentaje_saturacion",
            "rangos_json",
            "created_at",
        ],
    },
    ResultTableSpec {
        table: "resultados_bacteriologia",
        columns: &[
            "muestra",
            "tipo_cultivo",
            "bacteria_aislada",
            "recuento_colonias",
            "observaciones",
            "created_at",
        ],
    },
    ResultTableSpec {
        table: "resultados_diversos",
        columns: &[
            "examen_realizado",
            "muestra",
            "observacion_1",
            "observacion_2",
            "observacion_3",
            "observacion_4",
            "created_at",
        ],
    },
];

struct TempFileGuard {
    path: PathBuf,
}

impl Drop for TempFileGuard {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.path);
    }
}

fn sanitize_label(name: &str) -> String {
    let base = Path::new(name)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("externa.db");
    let clean: String = base
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-' | ' '))
        .take(64)
        .collect();
    if clean.is_empty() {
        "externa.db".to_string()
    } else {
        clean
    }
}

fn decode_base64(raw: &str) -> Result<Vec<u8>, String> {
    let payload = raw
        .split_once(";base64,")
        .map(|(_, rest)| rest)
        .unwrap_or(raw);

    let filtered: Vec<u8> = payload
        .bytes()
        .filter(|b| !b.is_ascii_whitespace())
        .collect();

    if filtered.is_empty() {
        return Err("El archivo seleccionado está vacío.".to_string());
    }
    if filtered.len() % 4 != 0 {
        return Err("Contenido base64 inválido al leer el archivo de base de datos.".to_string());
    }
    let estimated_len = (filtered.len() / 4) * 3;
    if estimated_len > MAX_MERGE_FILE_BYTES {
        return Err("El archivo supera el límite permitido de 128 MB.".to_string());
    }

    let decode_byte = |b: u8| -> Result<u8, String> {
        match b {
            b'A'..=b'Z' => Ok(b - b'A'),
            b'a'..=b'z' => Ok(b - b'a' + 26),
            b'0'..=b'9' => Ok(b - b'0' + 52),
            b'+' => Ok(62),
            b'/' => Ok(63),
            _ => Err("Carácter inválido en la carga del archivo.".to_string()),
        }
    };

    let mut out = Vec::with_capacity(estimated_len);
    let total_chunks = filtered.len() / 4;

    for (idx, chunk) in filtered.chunks_exact(4).enumerate() {
        let is_last = idx + 1 == total_chunks;
        let pad_count = chunk.iter().filter(|&&b| b == b'=').count();
        if pad_count > 2 || (pad_count > 0 && !is_last) {
            return Err("Relleno base64 inválido en el archivo.".to_string());
        }
        if pad_count == 1 && chunk[3] != b'=' {
            return Err("Relleno base64 inválido en el archivo.".to_string());
        }
        if pad_count == 2 && (chunk[2] != b'=' || chunk[3] != b'=') {
            return Err("Relleno base64 inválido en el archivo.".to_string());
        }

        let a = decode_byte(chunk[0])?;
        let b = decode_byte(chunk[1])?;
        out.push((a << 2) | (b >> 4));

        if chunk[2] != b'=' {
            let c = decode_byte(chunk[2])?;
            out.push((b << 4) | (c >> 2));
            if chunk[3] != b'=' {
                let d = decode_byte(chunk[3])?;
                out.push((c << 6) | d);
            }
        }
    }

    Ok(out)
}

fn norm_text(s: &str) -> String {
    s.trim().to_uppercase()
}

fn norm_opt(s: Option<&str>) -> String {
    s.unwrap_or("").trim().to_uppercase()
}

fn table_exists(conn: &Connection, table: &str) -> bool {
    conn.query_row(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?1 LIMIT 1",
        [table],
        |_| Ok(true),
    )
    .unwrap_or(false)
}

fn table_columns(conn: &Connection, table: &str) -> Result<HashSet<String>, String> {
    let mut stmt = conn
        .prepare(&format!("PRAGMA table_info(\"{}\")", table))
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| row.get::<_, String>(1))
        .map_err(|e| e.to_string())?;
    let mut cols = HashSet::new();
    for c in rows {
        cols.insert(c.map_err(|e| e.to_string())?);
    }
    Ok(cols)
}

fn sqlite_values_equal(a: &Value, b: &Value) -> bool {
    match (a, b) {
        (Value::Null, Value::Null) => true,
        (Value::Integer(x), Value::Integer(y)) => x == y,
        (Value::Real(x), Value::Real(y)) => (x - y).abs() < 1e-9,
        (Value::Integer(x), Value::Real(y)) | (Value::Real(y), Value::Integer(x)) => {
            ((*x as f64) - y).abs() < 1e-9
        }
        (Value::Text(x), Value::Text(y)) => x.trim() == y.trim(),
        (Value::Blob(x), Value::Blob(y)) => x == y,
        _ => false,
    }
}

fn load_legacy_ids(conn: &Connection, table: &str) -> Result<HashSet<i64>, String> {
    let mut stmt = conn
        .prepare(&format!(
            "SELECT legacy_id FROM \"{}\" WHERE legacy_id IS NOT NULL",
            table
        ))
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| row.get::<_, i64>(0))
        .map_err(|e| e.to_string())?;
    let mut ids = HashSet::new();
    for r in rows {
        ids.insert(r.map_err(|e| e.to_string())?);
    }
    Ok(ids)
}

fn non_colliding_legacy_id(
    candidate: Option<i64>,
    existing_legacy_ids: &mut HashSet<i64>,
) -> Option<i64> {
    match candidate {
        Some(lid) if !existing_legacy_ids.contains(&lid) => {
            existing_legacy_ids.insert(lid);
            Some(lid)
        }
        _ => None,
    }
}

fn merge_users(
    src: &Connection,
    dst: &Connection,
    allow_user_insert: bool,
    counts: &mut MergeCounts,
) -> Result<HashMap<i64, i64>, String> {
    let mut user_map = HashMap::new();
    if !table_exists(src, "usuarios") {
        return Ok(user_map);
    }

    let mut dst_by_username: HashMap<String, i64> = HashMap::new();
    let mut dst_legacy_ids = load_legacy_ids(dst, "usuarios")?;
    {
        let mut stmt = dst
            .prepare("SELECT id, username FROM usuarios")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?)))
            .map_err(|e| e.to_string())?;
        for r in rows {
            let (id, uname) = r.map_err(|e| e.to_string())?;
            dst_by_username.insert(norm_text(&uname), id);
        }
    }

    let mut src_stmt = src
        .prepare(
            "SELECT id, legacy_id, username, rol_id, password_hash, estado, created_at \
             FROM usuarios ORDER BY id ASC",
        )
        .map_err(|e| e.to_string())?;
    let src_rows = src_stmt
        .query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, Option<i64>>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, i64>(3)?,
                row.get::<_, String>(4)?,
                row.get::<_, String>(5)?,
                row.get::<_, Option<String>>(6)?,
            ))
        })
        .map_err(|e| e.to_string())?;

    let mut skipped_rbac_users = 0usize;
    for r in src_rows {
        let (src_id, legacy_id, username, rol_id, password_hash, estado, created_at) =
            r.map_err(|e| e.to_string())?;
        let key = norm_text(&username);
        if key.is_empty() {
            continue;
        }
        if let Some(&dst_id) = dst_by_username.get(&key) {
            user_map.insert(src_id, dst_id);
            continue;
        }
        if !allow_user_insert {
            skipped_rbac_users += 1;
            continue;
        }

        let safe_role = if (1..=3).contains(&rol_id) { rol_id } else { 3 };
        let safe_estado = if estado == "D" { "D" } else { "A" };
        let safe_legacy = non_colliding_legacy_id(legacy_id, &mut dst_legacy_ids);

        dst.execute(
            "INSERT INTO usuarios (legacy_id, username, rol_id, password_hash, estado, created_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, COALESCE(?6, CURRENT_TIMESTAMP))",
            rusqlite::params![
                safe_legacy,
                username.trim(),
                safe_role,
                password_hash,
                safe_estado,
                created_at
            ],
        )
        .map_err(|e| format!("Error al importar usuario '{}': {}", username, e))?;

        let new_id = dst.last_insert_rowid();
        dst_by_username.insert(key, new_id);
        user_map.insert(src_id, new_id);
        counts.usuarios_added += 1;
    }

    if counts.usuarios_added > 0 {
        migrate_plaintext_passwords_to_argon2(dst);
    }
    if skipped_rbac_users > 0 {
        counts.warnings.push(format!(
            "Se omitió la creación de {} usuario(s) nuevo(s) porque esa acción requiere rol Administrador (Nivel 1).",
            skipped_rbac_users
        ));
    }

    Ok(user_map)
}

fn merge_doctors(
    src: &Connection,
    dst: &Connection,
    counts: &mut MergeCounts,
) -> Result<HashMap<i64, i64>, String> {
    let mut doctor_map = HashMap::new();
    if !table_exists(src, "medicos") {
        return Ok(doctor_map);
    }

    let mut dst_by_legacy: HashMap<i64, i64> = HashMap::new();
    let mut dst_by_name: HashMap<(String, String), i64> = HashMap::new();
    let mut dst_legacy_ids = load_legacy_ids(dst, "medicos")?;
    {
        let mut stmt = dst
            .prepare("SELECT id, legacy_id, nombres, apellidos FROM medicos")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, Option<i64>>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, String>(3)?,
                ))
            })
            .map_err(|e| e.to_string())?;
        for r in rows {
            let (id, leg, nom, ape) = r.map_err(|e| e.to_string())?;
            if let Some(l) = leg {
                dst_by_legacy.insert(l, id);
            }
            dst_by_name.insert((norm_text(&nom), norm_text(&ape)), id);
        }
    }

    let mut src_stmt = src
        .prepare(
            "SELECT id, legacy_id, nombres, apellidos, sexo, consultorio, direccion, \
                    telefono_consultorio, telefono_secundario, telefono_movil, estado, created_at \
             FROM medicos ORDER BY id ASC",
        )
        .map_err(|e| e.to_string())?;
    let src_rows = src_stmt
        .query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, Option<i64>>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, Option<String>>(4)?,
                row.get::<_, Option<String>>(5)?,
                row.get::<_, Option<String>>(6)?,
                row.get::<_, Option<String>>(7)?,
                row.get::<_, Option<String>>(8)?,
                row.get::<_, Option<String>>(9)?,
                row.get::<_, Option<String>>(10)?,
                row.get::<_, Option<String>>(11)?,
            ))
        })
        .map_err(|e| e.to_string())?;

    for r in src_rows {
        let (
            src_id,
            legacy_id,
            nombres,
            apellidos,
            sexo,
            consultorio,
            direccion,
            tel_cons,
            tel_sec,
            tel_mov,
            estado,
            created_at,
        ) = r.map_err(|e| e.to_string())?;

        if let Some(lid) = legacy_id {
            if let Some(&dst_id) = dst_by_legacy.get(&lid) {
                doctor_map.insert(src_id, dst_id);
                counts.skipped_duplicates += 1;
                continue;
            }
        }

        let name_key = (norm_text(&nombres), norm_text(&apellidos));
        if let Some(&dst_id) = dst_by_name.get(&name_key) {
            doctor_map.insert(src_id, dst_id);
            counts.skipped_duplicates += 1;
            continue;
        }

        let safe_legacy = non_colliding_legacy_id(legacy_id, &mut dst_legacy_ids);
        dst.execute(
            "INSERT INTO medicos (legacy_id, nombres, apellidos, sexo, consultorio, direccion, \
                                  telefono_consultorio, telefono_secundario, telefono_movil, estado, created_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, COALESCE(?10, 'A'), COALESCE(?11, CURRENT_TIMESTAMP))",
            rusqlite::params![
                safe_legacy,
                nombres.trim(),
                apellidos.trim(),
                sexo,
                consultorio,
                direccion,
                tel_cons,
                tel_sec,
                tel_mov,
                estado,
                created_at
            ],
        )
        .map_err(|e| format!("Error al importar médico '{} {}': {}", nombres, apellidos, e))?;

        let new_id = dst.last_insert_rowid();
        if let Some(lid) = safe_legacy {
            dst_by_legacy.insert(lid, new_id);
        }
        dst_by_name.insert(name_key, new_id);
        doctor_map.insert(src_id, new_id);
        counts.medicos_added += 1;
    }

    Ok(doctor_map)
}

fn merge_exams(src: &Connection, dst: &Connection, counts: &mut MergeCounts) -> Result<(), String> {
    if !table_exists(src, "cat_examenes") {
        return Ok(());
    }

    let mut dst_by_legacy: HashSet<i64> = HashSet::new();
    let mut dst_by_name: HashSet<String> = HashSet::new();
    let mut dst_legacy_ids = load_legacy_ids(dst, "cat_examenes")?;
    {
        let mut stmt = dst
            .prepare("SELECT legacy_id, nombre FROM cat_examenes")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| Ok((row.get::<_, Option<i64>>(0)?, row.get::<_, String>(1)?)))
            .map_err(|e| e.to_string())?;
        for r in rows {
            let (leg, nom) = r.map_err(|e| e.to_string())?;
            if let Some(l) = leg {
                dst_by_legacy.insert(l);
            }
            dst_by_name.insert(norm_text(&nom));
        }
    }

    let mut src_stmt = src
        .prepare("SELECT legacy_id, nombre, categoria, activo FROM cat_examenes ORDER BY id ASC")
        .map_err(|e| e.to_string())?;
    let src_rows = src_stmt
        .query_map([], |row| {
            Ok((
                row.get::<_, Option<i64>>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, Option<String>>(2)?,
                row.get::<_, Option<bool>>(3)?,
            ))
        })
        .map_err(|e| e.to_string())?;

    for r in src_rows {
        let (legacy_id, nombre, categoria, activo) = r.map_err(|e| e.to_string())?;
        let name_key = norm_text(&nombre);
        if name_key.is_empty() {
            continue;
        }
        if legacy_id.map_or(false, |l| dst_by_legacy.contains(&l)) || dst_by_name.contains(&name_key) {
            counts.skipped_duplicates += 1;
            continue;
        }

        let safe_legacy = non_colliding_legacy_id(legacy_id, &mut dst_legacy_ids);
        dst.execute(
            "INSERT INTO cat_examenes (legacy_id, nombre, categoria, activo) \
             VALUES (?1, ?2, ?3, COALESCE(?4, 1))",
            rusqlite::params![safe_legacy, nombre.trim(), categoria, activo],
        )
        .map_err(|e| format!("Error al importar examen '{}': {}", nombre, e))?;

        if let Some(lid) = safe_legacy {
            dst_by_legacy.insert(lid);
        }
        dst_by_name.insert(name_key);
        counts.examenes_added += 1;
    }

    Ok(())
}

#[derive(Hash, PartialEq, Eq)]
struct PatientIdentityKey {
    nombres: String,
    apellidos: String,
    sexo: String,
    fecha_nacimiento: String,
    edad_anos: i64,
    telefono: String,
    created_disambiguator: String,
}

fn build_patient_key(
    nombres: &str,
    apellidos: &str,
    sexo: &str,
    fecha_nacimiento: Option<&str>,
    edad_anos: Option<i64>,
    telefono: Option<&str>,
    created_at: Option<&str>,
) -> PatientIdentityKey {
    let fn_norm = norm_opt(fecha_nacimiento);
    let tel_norm = norm_opt(telefono);
    let edad_val = edad_anos.unwrap_or(-1);
    // Cuando faltan fecha de nacimiento, edad y teléfono, distinguir por created_at
    // para evitar fusionar homónimos ingresados en momentos distintos sin perder idempotencia.
    let disambiguator = if fn_norm.is_empty() && edad_val < 0 && tel_norm.is_empty() {
        norm_opt(created_at)
    } else {
        String::new()
    };

    PatientIdentityKey {
        nombres: norm_text(nombres),
        apellidos: norm_text(apellidos),
        sexo: norm_text(sexo),
        fecha_nacimiento: fn_norm,
        edad_anos: edad_val,
        telefono: tel_norm,
        created_disambiguator: disambiguator,
    }
}

fn merge_patients(
    src: &Connection,
    dst: &Connection,
    doctor_map: &HashMap<i64, i64>,
    counts: &mut MergeCounts,
) -> Result<HashMap<i64, i64>, String> {
    let mut patient_map = HashMap::new();
    let mut dst_by_legacy: HashMap<i64, i64> = HashMap::new();
    let mut dst_by_dob_name: HashMap<(String, String, String, String), i64> = HashMap::new();
    let mut dst_by_identity: HashMap<PatientIdentityKey, i64> = HashMap::new();
    let mut dst_legacy_ids = load_legacy_ids(dst, "pacientes")?;

    {
        let mut stmt = dst
            .prepare(
                "SELECT id, legacy_id, nombres, apellidos, sexo, fecha_nacimiento, \
                        edad_anos, telefono, created_at \
                 FROM pacientes",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, Option<i64>>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, String>(3)?,
                    row.get::<_, String>(4)?,
                    row.get::<_, Option<String>>(5)?,
                    row.get::<_, Option<i64>>(6)?,
                    row.get::<_, Option<String>>(7)?,
                    row.get::<_, Option<String>>(8)?,
                ))
            })
            .map_err(|e| e.to_string())?;

        for r in rows {
            let (id, leg, nom, ape, sexo, fnac, edad, tel, created) =
                r.map_err(|e| e.to_string())?;
            if let Some(l) = leg {
                dst_by_legacy.insert(l, id);
            }
            let fn_norm = norm_opt(fnac.as_deref());
            if !fn_norm.is_empty() {
                dst_by_dob_name.insert(
                    (norm_text(&nom), norm_text(&ape), norm_text(&sexo), fn_norm),
                    id,
                );
            }
            let ikey = build_patient_key(
                &nom,
                &ape,
                &sexo,
                fnac.as_deref(),
                edad,
                tel.as_deref(),
                created.as_deref(),
            );
            dst_by_identity.insert(ikey, id);
        }
    }

    let mut src_stmt = src
        .prepare(
            "SELECT id, legacy_id, nombres, apellidos, sexo, fecha_nacimiento, edad_anos, \
                    edad_meses, medico_id, direccion, telefono, observaciones, created_at \
             FROM pacientes ORDER BY id ASC",
        )
        .map_err(|e| e.to_string())?;
    let src_rows = src_stmt
        .query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, Option<i64>>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, String>(4)?,
                row.get::<_, Option<String>>(5)?,
                row.get::<_, Option<i64>>(6)?,
                row.get::<_, Option<i64>>(7)?,
                row.get::<_, Option<i64>>(8)?,
                row.get::<_, Option<String>>(9)?,
                row.get::<_, Option<String>>(10)?,
                row.get::<_, Option<String>>(11)?,
                row.get::<_, Option<String>>(12)?,
            ))
        })
        .map_err(|e| e.to_string())?;

    for r in src_rows {
        let (
            src_id,
            legacy_id,
            nombres,
            apellidos,
            sexo,
            fecha_nacimiento,
            edad_anos,
            edad_meses,
            src_medico_id,
            direccion,
            telefono,
            observaciones,
            created_at,
        ) = r.map_err(|e| e.to_string())?;

        if let Some(lid) = legacy_id {
            if let Some(&dst_id) = dst_by_legacy.get(&lid) {
                patient_map.insert(src_id, dst_id);
                counts.skipped_duplicates += 1;
                continue;
            }
        }

        let fn_norm = norm_opt(fecha_nacimiento.as_deref());
        if !fn_norm.is_empty() {
            let dob_key = (
                norm_text(&nombres),
                norm_text(&apellidos),
                norm_text(&sexo),
                fn_norm.clone(),
            );
            if let Some(&dst_id) = dst_by_dob_name.get(&dob_key) {
                patient_map.insert(src_id, dst_id);
                counts.skipped_duplicates += 1;
                continue;
            }
        }

        let ikey = build_patient_key(
            &nombres,
            &apellidos,
            &sexo,
            fecha_nacimiento.as_deref(),
            edad_anos,
            telefono.as_deref(),
            created_at.as_deref(),
        );
        if let Some(&dst_id) = dst_by_identity.get(&ikey) {
            patient_map.insert(src_id, dst_id);
            counts.skipped_duplicates += 1;
            continue;
        }

        let mapped_medico = src_medico_id.and_then(|mid| doctor_map.get(&mid).copied());
        let safe_legacy = non_colliding_legacy_id(legacy_id, &mut dst_legacy_ids);

        dst.execute(
            "INSERT INTO pacientes (legacy_id, nombres, apellidos, sexo, fecha_nacimiento, \
                                    edad_anos, edad_meses, medico_id, direccion, telefono, \
                                    observaciones, created_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, COALESCE(?12, CURRENT_TIMESTAMP))",
            rusqlite::params![
                safe_legacy,
                nombres.trim(),
                apellidos.trim(),
                sexo.trim(),
                fecha_nacimiento,
                edad_anos,
                edad_meses,
                mapped_medico,
                direccion,
                telefono,
                observaciones,
                created_at
            ],
        )
        .map_err(|e| format!("Error al importar paciente '{} {}': {}", nombres, apellidos, e))?;

        let new_id = dst.last_insert_rowid();
        if let Some(lid) = safe_legacy {
            dst_by_legacy.insert(lid, new_id);
        }
        if !fn_norm.is_empty() {
            dst_by_dob_name.insert(
                (norm_text(&nombres), norm_text(&apellidos), norm_text(&sexo), fn_norm),
                new_id,
            );
        }
        dst_by_identity.insert(ikey, new_id);
        patient_map.insert(src_id, new_id);
        counts.pacientes_added += 1;
    }

    Ok(patient_map)
}

fn merge_orders(
    src: &Connection,
    dst: &Connection,
    patient_map: &HashMap<i64, i64>,
    doctor_map: &HashMap<i64, i64>,
    user_map: &HashMap<i64, i64>,
    counts: &mut MergeCounts,
) -> Result<(), String> {
    if !table_exists(src, "ordenes") {
        return Ok(());
    }

    let mut dst_legacy_ids = load_legacy_ids(dst, "ordenes")?;
    let mut dst_orders_set: HashSet<(i64, String, bool, String)> = HashSet::new();
    {
        let mut stmt = dst
            .prepare(
                "SELECT paciente_id, fecha_orden, COALESCE(validada, 0), COALESCE(observaciones, '') \
                 FROM ordenes",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, i64>(2)? != 0,
                    row.get::<_, String>(3)?,
                ))
            })
            .map_err(|e| e.to_string())?;
        for r in rows {
            let (pid, f, val, obs) = r.map_err(|e| e.to_string())?;
            dst_orders_set.insert((pid, f.trim().to_string(), val, obs.trim().to_string()));
        }
    }

    let mut src_stmt = src
        .prepare(
            "SELECT legacy_id, paciente_id, medico_id, usuario_id, fecha_orden, \
                    COALESCE(validada, 0), fecha_validacion, observaciones \
             FROM ordenes ORDER BY id ASC",
        )
        .map_err(|e| e.to_string())?;
    let src_rows = src_stmt
        .query_map([], |row| {
            Ok((
                row.get::<_, Option<i64>>(0)?,
                row.get::<_, i64>(1)?,
                row.get::<_, Option<i64>>(2)?,
                row.get::<_, Option<i64>>(3)?,
                row.get::<_, String>(4)?,
                row.get::<_, i64>(5)? != 0,
                row.get::<_, Option<String>>(6)?,
                row.get::<_, Option<String>>(7)?,
            ))
        })
        .map_err(|e| e.to_string())?;

    for r in src_rows {
        let (legacy_id, src_pac_id, src_med_id, src_usr_id, fecha_orden, validada, fecha_val, obs) =
            r.map_err(|e| e.to_string())?;

        if legacy_id.map_or(false, |l| dst_legacy_ids.contains(&l)) {
            counts.skipped_duplicates += 1;
            continue;
        }

        let Some(&dst_pac_id) = patient_map.get(&src_pac_id) else {
            counts.warnings.push(format!(
                "Orden omitida porque su paciente origen #{} no existe en la tabla pacientes.",
                src_pac_id
            ));
            continue;
        };

        let key = (
            dst_pac_id,
            fecha_orden.trim().to_string(),
            validada,
            obs.as_deref().unwrap_or("").trim().to_string(),
        );
        if dst_orders_set.contains(&key) {
            counts.skipped_duplicates += 1;
            continue;
        }

        let dst_med_id = src_med_id.and_then(|m| doctor_map.get(&m).copied());
        let dst_usr_id = src_usr_id.and_then(|u| user_map.get(&u).copied());
        let safe_legacy = non_colliding_legacy_id(legacy_id, &mut dst_legacy_ids);

        dst.execute(
            "INSERT INTO ordenes (legacy_id, paciente_id, medico_id, usuario_id, fecha_orden, \
                                  validada, fecha_validacion, observaciones) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            rusqlite::params![
                safe_legacy,
                dst_pac_id,
                dst_med_id,
                dst_usr_id,
                fecha_orden,
                if validada { 1 } else { 0 },
                fecha_val,
                obs
            ],
        )
        .map_err(|e| format!("Error al importar orden clínica: {}", e))?;

        dst_orders_set.insert(key);
        counts.ordenes_added += 1;
    }

    Ok(())
}

fn merge_result_table(
    src: &Connection,
    dst: &Connection,
    spec: &ResultTableSpec,
    patient_map: &HashMap<i64, i64>,
    user_map: &HashMap<i64, i64>,
    counts: &mut MergeCounts,
) -> Result<HashMap<i64, i64>, String> {
    let mut id_map = HashMap::new();
    if !table_exists(src, spec.table) {
        return Ok(id_map);
    }

    let src_cols = table_columns(src, spec.table)?;
    let mut dst_legacy_ids = load_legacy_ids(dst, spec.table)?;

    let select_src_cols: Vec<String> = spec
        .columns
        .iter()
        .map(|&col| {
            if src_cols.contains(col) {
                col.to_string()
            } else {
                format!("NULL AS {}", col)
            }
        })
        .collect();

    let src_sql = format!(
        "SELECT id, legacy_id, paciente_id, usuario_id, fecha_examen, {} FROM \"{}\" ORDER BY id ASC",
        select_src_cols.join(", "),
        spec.table
    );

    let dst_col_list = spec.columns.join(", ");
    let dst_check_sql = format!(
        "SELECT {} FROM \"{}\" WHERE paciente_id = ?1 AND fecha_examen = ?2",
        dst_col_list, spec.table
    );

    // Param placeholders: ?1..?(5 + N)
    let total_insert_cols = 4 + spec.columns.len();
    let placeholders: Vec<String> = (1..=total_insert_cols).map(|i| format!("?{}", i)).collect();
    let dst_insert_sql = format!(
        "INSERT INTO \"{}\" (legacy_id, paciente_id, usuario_id, fecha_examen, {}) VALUES ({})",
        spec.table,
        dst_col_list,
        placeholders.join(", ")
    );

    let mut src_stmt = src.prepare(&src_sql).map_err(|e| e.to_string())?;
    let mut dst_check_stmt = dst.prepare(&dst_check_sql).map_err(|e| e.to_string())?;
    let mut dst_insert_stmt = dst.prepare(&dst_insert_sql).map_err(|e| e.to_string())?;

    let mut rows = src_stmt.query([]).map_err(|e| e.to_string())?;
    while let Some(row) = rows.next().map_err(|e| e.to_string())? {
        let src_id: i64 = row.get(0).map_err(|e| e.to_string())?;
        let legacy_id: Option<i64> = row.get(1).map_err(|e| e.to_string())?;
        let src_pac_id: i64 = row.get(2).map_err(|e| e.to_string())?;
        let src_usr_id: Option<i64> = row.get(3).map_err(|e| e.to_string())?;
        let fecha_examen: String = row.get(4).map_err(|e| e.to_string())?;

        if legacy_id.map_or(false, |l| dst_legacy_ids.contains(&l)) {
            counts.skipped_duplicates += 1;
            continue;
        }

        let Some(&dst_pac_id) = patient_map.get(&src_pac_id) else {
            counts.warnings.push(format!(
                "Resultado en '{}' (#{} origen) omitido: paciente #{} no encontrado.",
                spec.table, src_id, src_pac_id
            ));
            continue;
        };

        let mut domain_vals = Vec::with_capacity(spec.columns.len());
        for idx in 0..spec.columns.len() {
            domain_vals.push(row.get::<_, Value>(5 + idx).map_err(|e| e.to_string())?);
        }

        let mut is_duplicate = false;
        let mut check_rows = dst_check_stmt
            .query(rusqlite::params![dst_pac_id, &fecha_examen])
            .map_err(|e| e.to_string())?;
        while let Some(existing) = check_rows.next().map_err(|e| e.to_string())? {
            let mut all_match = true;
            for (idx, val) in domain_vals.iter().enumerate() {
                let dst_val: Value = existing.get(idx).map_err(|e| e.to_string())?;
                if !sqlite_values_equal(val, &dst_val) {
                    all_match = false;
                    break;
                }
            }
            if all_match {
                is_duplicate = true;
                break;
            }
        }
        drop(check_rows);

        if is_duplicate {
            counts.skipped_duplicates += 1;
            continue;
        }

        let dst_usr_id = src_usr_id.and_then(|u| user_map.get(&u).copied());
        let safe_legacy = non_colliding_legacy_id(legacy_id, &mut dst_legacy_ids);

        let mut params: Vec<Value> = Vec::with_capacity(total_insert_cols);
        params.push(match safe_legacy {
            Some(l) => Value::Integer(l),
            None => Value::Null,
        });
        params.push(Value::Integer(dst_pac_id));
        params.push(match dst_usr_id {
            Some(u) => Value::Integer(u),
            None => Value::Null,
        });
        params.push(Value::Text(fecha_examen));
        params.extend(domain_vals);

        dst_insert_stmt
            .execute(rusqlite::params_from_iter(params))
            .map_err(|e| format!("Error al insertar resultado en '{}': {}", spec.table, e))?;

        let new_id = dst.last_insert_rowid();
        id_map.insert(src_id, new_id);
        counts.resultados_added += 1;
    }

    Ok(id_map)
}

fn merge_antibiogramas(
    src: &Connection,
    dst: &Connection,
    bact_map: &HashMap<i64, i64>,
    counts: &mut MergeCounts,
) -> Result<(), String> {
    if bact_map.is_empty() || !table_exists(src, "antibiograma_detalle") {
        return Ok(());
    }

    let mut src_stmt = src
        .prepare("SELECT bacteriologia_id, antibiotico, interpretacion FROM antibiograma_detalle ORDER BY id ASC")
        .map_err(|e| e.to_string())?;
    let mut insert_stmt = dst
        .prepare(
            "INSERT INTO antibiograma_detalle (bacteriologia_id, antibiotico, interpretacion) \
             VALUES (?1, ?2, ?3)",
        )
        .map_err(|e| e.to_string())?;

    let rows = src_stmt
        .query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
            ))
        })
        .map_err(|e| e.to_string())?;

    for r in rows {
        let (src_bact_id, antibiotico, interpretacion) = r.map_err(|e| e.to_string())?;
        let Some(&dst_bact_id) = bact_map.get(&src_bact_id) else {
            continue;
        };
        insert_stmt
            .execute(rusqlite::params![dst_bact_id, antibiotico, interpretacion])
            .map_err(|e| format!("Error al importar detalle de antibiograma: {}", e))?;
        counts.antibiogramas_added += 1;
    }

    Ok(())
}

fn merge_sqlite_connections(
    src: &Connection,
    dst: &mut Connection,
    allow_user_insert: bool,
) -> Result<MergeCounts, String> {
    for required in ["pacientes", "medicos", "ordenes"] {
        if !table_exists(src, required) {
            return Err(
                "El archivo seleccionado no corresponde a una base de datos de ClinicaSuite Pro (faltan tablas clínicas)."
                    .to_string(),
            );
        }
    }

    let tx = dst
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(|e| format!("No se pudo iniciar transacción de fusión: {}", e))?;

    let mut counts = MergeCounts::default();

    let user_map = merge_users(src, &tx, allow_user_insert, &mut counts)?;
    let doctor_map = merge_doctors(src, &tx, &mut counts)?;
    merge_exams(src, &tx, &mut counts)?;
    let patient_map = merge_patients(src, &tx, &doctor_map, &mut counts)?;
    merge_orders(src, &tx, &patient_map, &doctor_map, &user_map, &mut counts)?;

    let mut bact_map = HashMap::new();
    for spec in RESULT_TABLE_SPECS {
        let map = merge_result_table(src, &tx, spec, &patient_map, &user_map, &mut counts)?;
        if spec.table == "resultados_bacteriologia" {
            bact_map = map;
        }
    }
    merge_antibiogramas(src, &tx, &bact_map, &mut counts)?;

    tx.commit()
        .map_err(|e| format!("Error al confirmar fusión en SQLite: {}", e))?;

    Ok(counts)
}

#[tauri::command]
pub async fn merge_database(
    file_base64: String,
    file_name: String,
    state: State<'_, DbConnection>,
    auth: State<'_, AuthState>,
) -> Result<DatabaseMergeSummary, String> {
    let session = auth.require_roles(&[1, 2])?;
    let source_name = sanitize_label(&file_name);
    let conn_arc = state.conn.clone();
    let db_path = state.path.clone();

    tauri::async_runtime::spawn_blocking(move || {
        let bytes = decode_base64(&file_base64)?;
        if bytes.len() < 100 || &bytes[..16] != SQLITE_MAGIC {
            return Err(
                "El archivo seleccionado no es una base de datos SQLite válida (.db).".to_string(),
            );
        }

        let base_dir = db_path
            .parent()
            .map(|p| p.to_path_buf())
            .unwrap_or_else(|| PathBuf::from("apliocon_data"));
        std::fs::create_dir_all(&base_dir).map_err(|e| e.to_string())?;

        let tmp_name = format!(
            "tmp_merge_{}_{}.db",
            std::process::id(),
            chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0)
        );
        let tmp_path = base_dir.join(tmp_name);
        let _guard = TempFileGuard {
            path: tmp_path.clone(),
        };
        std::fs::write(&tmp_path, &bytes)
            .map_err(|e| format!("No se pudo preparar archivo temporal de fusión: {}", e))?;

        let src_conn = Connection::open_with_flags(
            &tmp_path,
            OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
        )
        .map_err(|e| format!("No se pudo abrir la base de datos seleccionada: {}", e))?;

        let mut dst_conn = conn_arc.lock().map_err(|e| e.to_string())?;
        let backup_path = create_backup_snapshot(&dst_conn, &db_path, "apliocon_pre_merge")?;

        let allow_user_insert = session.role_id == 1;
        let counts = merge_sqlite_connections(&src_conn, &mut dst_conn, allow_user_insert)?;

        let audit_detail = format!(
            "origen={}, pacientes+={}, medicos+={}, examenes+={}, ordenes+={}, resultados+={}, antibiogramas+={}, usuarios+={}, omitidos={}",
            source_name,
            counts.pacientes_added,
            counts.medicos_added,
            counts.examenes_added,
            counts.ordenes_added,
            counts.resultados_added,
            counts.antibiogramas_added,
            counts.usuarios_added,
            counts.skipped_duplicates
        );
        log_action(&dst_conn, session.user_id, "merge_database", &audit_detail);

        Ok(DatabaseMergeSummary {
            backup_path,
            source_name,
            usuarios_added: counts.usuarios_added,
            medicos_added: counts.medicos_added,
            examenes_added: counts.examenes_added,
            pacientes_added: counts.pacientes_added,
            ordenes_added: counts.ordenes_added,
            resultados_added: counts.resultados_added,
            antibiogramas_added: counts.antibiogramas_added,
            skipped_duplicates: counts.skipped_duplicates,
            warnings: counts.warnings,
        })
    })
    .await
    .map_err(|e| format!("Error interno al ejecutar fusión: {}", e))?
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::init_database;

    fn setup_clean_db() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        // Inicializar esquema vacío sin depender de Proyecto/*.dbf del disco
        conn.execute_batch(
            "PRAGMA foreign_keys = ON;
             CREATE TABLE roles (id INTEGER PRIMARY KEY, nombre TEXT UNIQUE NOT NULL, descripcion TEXT);
             INSERT INTO roles VALUES (1, 'Administrador', ''), (2, 'Bioquímico', ''), (3, 'Asistente', '');
             CREATE TABLE usuarios (
                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                 legacy_id INTEGER UNIQUE,
                 username TEXT UNIQUE NOT NULL,
                 rol_id INTEGER NOT NULL REFERENCES roles(id),
                 password_hash TEXT NOT NULL,
                 estado TEXT NOT NULL DEFAULT 'A' CHECK(estado IN ('A', 'D')),
                 created_at TEXT DEFAULT CURRENT_TIMESTAMP
             );
             CREATE TABLE medicos (
                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                 legacy_id INTEGER UNIQUE,
                 nombres TEXT NOT NULL,
                 apellidos TEXT NOT NULL,
                 sexo TEXT, consultorio TEXT, direccion TEXT,
                 telefono_consultorio TEXT, telefono_secundario TEXT, telefono_movil TEXT,
                 estado TEXT DEFAULT 'A',
                 created_at TEXT DEFAULT CURRENT_TIMESTAMP
             );
             CREATE TABLE pacientes (
                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                 legacy_id INTEGER UNIQUE,
                 nombres TEXT NOT NULL,
                 apellidos TEXT NOT NULL,
                 sexo TEXT NOT NULL,
                 fecha_nacimiento TEXT, edad_anos INTEGER, edad_meses INTEGER,
                 medico_id INTEGER REFERENCES medicos(id),
                 direccion TEXT, telefono TEXT, observaciones TEXT,
                 created_at TEXT DEFAULT CURRENT_TIMESTAMP
             );
             CREATE TABLE cat_examenes (
                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                 legacy_id INTEGER UNIQUE,
                 nombre TEXT NOT NULL, categoria TEXT, activo BOOLEAN DEFAULT 1
             );
             CREATE TABLE ordenes (
                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                 legacy_id INTEGER UNIQUE,
                 paciente_id INTEGER NOT NULL REFERENCES pacientes(id),
                 medico_id INTEGER REFERENCES medicos(id),
                 usuario_id INTEGER REFERENCES usuarios(id),
                 fecha_orden TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                 validada BOOLEAN DEFAULT 0,
                 fecha_validacion TEXT, observaciones TEXT
             );
             CREATE TABLE resultados_heces (
                 id INTEGER PRIMARY KEY AUTOINCREMENT, legacy_id INTEGER UNIQUE,
                 paciente_id INTEGER NOT NULL REFERENCES pacientes(id), usuario_id INTEGER REFERENCES usuarios(id),
                 fecha_examen TEXT NOT NULL, color TEXT, consistencia TEXT, mucus TEXT, sangre_oculta TEXT,
                 leucocitos TEXT, hematies TEXT, bacterias TEXT, levaduras TEXT,
                 macroscopico TEXT, microscopico TEXT, observaciones TEXT, parasitos_json TEXT,
                 created_at TEXT DEFAULT CURRENT_TIMESTAMP
             );
             CREATE TABLE resultados_orina (
                 id INTEGER PRIMARY KEY AUTOINCREMENT, legacy_id INTEGER UNIQUE,
                 paciente_id INTEGER NOT NULL REFERENCES pacientes(id), usuario_id INTEGER REFERENCES usuarios(id),
                 fecha_examen TEXT NOT NULL, color TEXT, aspecto TEXT, ph REAL, densidad INTEGER,
                 nitritos TEXT, glucosa TEXT, proteina TEXT, pigmentos_biliares TEXT,
                 cuerpos_cetonicos TEXT, urobilinogeno TEXT, hemoglobina TEXT, sangre_oculta TEXT,
                 hematies TEXT, leucocitos TEXT, celulas_epiteliales TEXT, bacterias TEXT,
                 sedimentos_json TEXT, observaciones TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP
             );
             CREATE TABLE resultados_hematologia (
                 id INTEGER PRIMARY KEY AUTOINCREMENT, legacy_id INTEGER UNIQUE,
                 paciente_id INTEGER NOT NULL REFERENCES pacientes(id), usuario_id INTEGER REFERENCES usuarios(id),
                 fecha_examen TEXT NOT NULL, globulos_rojos INTEGER, hemoglobina REAL, hematocrito INTEGER,
                 vcm REAL, gbcm REAL, chbcm REAL, globulos_blancos REAL,
                 neutrofilos_banda REAL, neutrofilos_segmentados REAL, linfocitos REAL,
                 eosinofilos REAL, basofilos REAL, monocitos REAL, reticulocitos REAL,
                 plaquetas INTEGER, eritrosedimentacion INTEGER, observaciones TEXT,
                 created_at TEXT DEFAULT CURRENT_TIMESTAMP
             );
             CREATE TABLE resultados_quimica (
                 id INTEGER PRIMARY KEY AUTOINCREMENT, legacy_id INTEGER UNIQUE,
                 paciente_id INTEGER NOT NULL REFERENCES pacientes(id), usuario_id INTEGER REFERENCES usuarios(id),
                 fecha_examen TEXT NOT NULL, glucosa REAL, glucosa_pp REAL, glucosa_tamizaje REAL,
                 creatinina REAL, acido_urico REAL, nitrogeno_ureico REAL, urea REAL,
                 colesterol REAL, trigliceridos REAL, colesterol_hdl REAL, colesterol_ldl REAL,
                 got REAL, gpt REAL, bilirrubina_total REAL, bilirrubina_directa REAL,
                 bilirrubina_indirecta REAL, proteinas_totales REAL, albumina REAL, globulina REAL,
                 relacion_ag REAL, calcio REAL, fosforo REAL, magnesio REAL, sodio REAL,
                 potasio REAL, cloro REAL, lipasa REAL, amilasa REAL, fosfatasa_alcalina REAL,
                 fosfatasa_acida REAL, deshidrogenasa REAL, hierro_serico REAL,
                 porcentaje_saturacion REAL, rangos_json TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP
             );
             CREATE TABLE resultados_bacteriologia (
                 id INTEGER PRIMARY KEY AUTOINCREMENT, legacy_id INTEGER UNIQUE,
                 paciente_id INTEGER NOT NULL REFERENCES pacientes(id), usuario_id INTEGER REFERENCES usuarios(id),
                 fecha_examen TEXT NOT NULL, muestra TEXT, tipo_cultivo TEXT,
                 bacteria_aislada TEXT, recuento_colonias TEXT, observaciones TEXT,
                 created_at TEXT DEFAULT CURRENT_TIMESTAMP
             );
             CREATE TABLE antibiograma_detalle (
                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                 bacteriologia_id INTEGER NOT NULL REFERENCES resultados_bacteriologia(id) ON DELETE CASCADE,
                 antibiotico TEXT NOT NULL, interpretacion TEXT NOT NULL
             );
             CREATE TABLE resultados_diversos (
                 id INTEGER PRIMARY KEY AUTOINCREMENT, legacy_id INTEGER UNIQUE,
                 paciente_id INTEGER NOT NULL REFERENCES pacientes(id), usuario_id INTEGER REFERENCES usuarios(id),
                 fecha_examen TEXT NOT NULL, examen_realizado TEXT NOT NULL, muestra TEXT,
                 observacion_1 TEXT, observacion_2 TEXT, observacion_3 TEXT, observacion_4 TEXT,
                 created_at TEXT DEFAULT CURRENT_TIMESTAMP
             );"
        )
        .unwrap();
        conn
    }

    #[test]
    fn decodes_valid_base64_and_rejects_invalid_payloads() {
        let encoded = "data:application/octet-stream;base64,U1FMaXRlIGZvcm1hdCAzAA==";
        let decoded = decode_base64(encoded).unwrap();
        assert_eq!(&decoded, SQLITE_MAGIC);

        assert!(decode_base64("").is_err());
        assert!(decode_base64("abc").is_err());
        assert!(decode_base64("@@@=").is_err());
    }

    #[test]
    fn merges_independent_dbs_remapping_colliding_ids_without_data_loss() {
        let mut dst = setup_clean_db();
        let src = setup_clean_db();

        // PC A (destino): médico #1, paciente #1, orden #1, química #1
        dst.execute(
            "INSERT INTO usuarios (id, username, rol_id, password_hash, estado) VALUES (1, 'doris', 2, '$argon2id$stub', 'A')",
            [],
        ).unwrap();
        dst.execute(
            "INSERT INTO medicos (id, nombres, apellidos) VALUES (1, 'CARLOS', 'MENDEZ')",
            [],
        ).unwrap();
        dst.execute(
            "INSERT INTO pacientes (id, nombres, apellidos, sexo, fecha_nacimiento, medico_id) \
             VALUES (1, 'ANA', 'LOPEZ', 'FEMENINO', '1990-01-05', 1)",
            [],
        ).unwrap();
        dst.execute(
            "INSERT INTO ordenes (id, paciente_id, medico_id, usuario_id, fecha_orden, validada, observaciones) \
             VALUES (1, 1, 1, 1, '2026-11-10 08:00:00', 1, 'Orden PC A')",
            [],
        ).unwrap();
        dst.execute(
            "INSERT INTO resultados_quimica (id, paciente_id, usuario_id, fecha_examen, glucosa) \
             VALUES (1, 1, 1, '2026-11-10', 95.0)",
            [],
        ).unwrap();

        // PC B (origen): MISMO id = 1 en todas las tablas pero DATOS COMPLETAMENTE DISTINTOS
        src.execute(
            "INSERT INTO usuarios (id, username, rol_id, password_hash, estado) VALUES (1, 'admin2', 1, 'clave_plana', 'A')",
            [],
        ).unwrap();
        src.execute(
            "INSERT INTO medicos (id, nombres, apellidos) VALUES (1, 'ELENA', 'RIVAS')",
            [],
        ).unwrap();
        src.execute(
            "INSERT INTO cat_examenes (id, nombre, categoria, activo) VALUES (1, 'Perfil Tiroideo', 'Endocrinología', 1)",
            [],
        ).unwrap();
        src.execute(
            "INSERT INTO pacientes (id, nombres, apellidos, sexo, fecha_nacimiento, medico_id) \
             VALUES (1, 'MARIO', 'CASTRO', 'MASCULINO', '1984-07-22', 1)",
            [],
        ).unwrap();
        src.execute(
            "INSERT INTO ordenes (id, paciente_id, medico_id, usuario_id, fecha_orden, validada, observaciones) \
             VALUES (1, 1, 1, 1, '2026-11-12 09:30:00', 0, 'Orden PC B')",
            [],
        ).unwrap();
        src.execute(
            "INSERT INTO resultados_heces (id, paciente_id, usuario_id, fecha_examen, color, consistencia) \
             VALUES (1, 1, 1, '2026-11-12', 'Café', 'Blanda')",
            [],
        ).unwrap();
        src.execute(
            "INSERT INTO resultados_orina (id, paciente_id, usuario_id, fecha_examen, color, ph) \
             VALUES (1, 1, 1, '2026-11-12', 'Amarillo', 6.0)",
            [],
        ).unwrap();
        src.execute(
            "INSERT INTO resultados_hematologia (id, paciente_id, usuario_id, fecha_examen, hemoglobina, plaquetas) \
             VALUES (1, 1, 1, '2026-11-12', 14.2, 240000)",
            [],
        ).unwrap();
        src.execute(
            "INSERT INTO resultados_quimica (id, paciente_id, usuario_id, fecha_examen, glucosa) \
             VALUES (1, 1, 1, '2026-11-12', 102.0)",
            [],
        ).unwrap();
        src.execute(
            "INSERT INTO resultados_bacteriologia (id, paciente_id, usuario_id, fecha_examen, muestra, bacteria_aislada) \
             VALUES (1, 1, 1, '2026-11-12', 'Orina', 'E. coli')",
            [],
        ).unwrap();
        src.execute(
            "INSERT INTO antibiograma_detalle (bacteriologia_id, antibiotico, interpretacion) \
             VALUES (1, 'Amikacina', 'Sensible')",
            [],
        ).unwrap();
        src.execute(
            "INSERT INTO resultados_diversos (id, paciente_id, usuario_id, fecha_examen, examen_realizado, observacion_1) \
             VALUES (1, 1, 1, '2026-11-12', 'TSH', '2.1 uUI/mL')",
            [],
        ).unwrap();

        let counts = merge_sqlite_connections(&src, &mut dst, true).unwrap();
        assert_eq!(counts.usuarios_added, 1);
        assert_eq!(counts.medicos_added, 1);
        assert_eq!(counts.examenes_added, 1);
        assert_eq!(counts.pacientes_added, 1);
        assert_eq!(counts.ordenes_added, 1);
        assert_eq!(counts.resultados_added, 6);
        assert_eq!(counts.antibiogramas_added, 1);

        // Ambos pacientes coexisten y las órdenes apuntan al paciente correcto
        let mario_id: i64 = dst
            .query_row("SELECT id FROM pacientes WHERE nombres = 'MARIO'", [], |r| r.get(0))
            .unwrap();
        assert_ne!(mario_id, 1);
        let mario_order_pac: i64 = dst
            .query_row("SELECT paciente_id FROM ordenes WHERE observaciones = 'Orden PC B'", [], |r| r.get(0))
            .unwrap();
        assert_eq!(mario_order_pac, mario_id);

        // El usuario nuevo fue hasheado a Argon2id
        let admin2_hash: String = dst
            .query_row("SELECT password_hash FROM usuarios WHERE username = 'admin2'", [], |r| r.get(0))
            .unwrap();
        assert!(admin2_hash.starts_with("$argon2"));

        // El antibiograma apunta al nuevo resultados_bacteriologia.id
        let new_bact_id: i64 = dst
            .query_row("SELECT id FROM resultados_bacteriologia WHERE paciente_id = ?1", [mario_id], |r| r.get(0))
            .unwrap();
        let abx_target: i64 = dst
            .query_row("SELECT bacteriologia_id FROM antibiograma_detalle LIMIT 1", [], |r| r.get(0))
            .unwrap();
        assert_eq!(abx_target, new_bact_id);

        // Re-ejecutar fusión con la misma BD origen es idempotente
        let second = merge_sqlite_connections(&src, &mut dst, true).unwrap();
        assert_eq!(second.pacientes_added, 0);
        assert_eq!(second.ordenes_added, 0);
        assert_eq!(second.resultados_added, 0);
        assert_eq!(second.antibiogramas_added, 0);
    }

    #[test]
    fn rbac_blocks_user_creation_for_non_admins_and_validates_schema() {
        let mut dst = setup_clean_db();
        let src = setup_clean_db();

        src.execute(
            "INSERT INTO usuarios (id, username, rol_id, password_hash, estado) VALUES (1, 'intruso', 1, '1234', 'A')",
            [],
        ).unwrap();
        src.execute(
            "INSERT INTO pacientes (id, nombres, apellidos, sexo, fecha_nacimiento) VALUES (1, 'LUIS', 'SOLIS', 'MASCULINO', '1995-03-10')",
            [],
        ).unwrap();
        src.execute(
            "INSERT INTO ordenes (id, paciente_id, usuario_id, fecha_orden, observaciones) VALUES (1, 1, 1, '2026-11-15 10:00:00', 'Orina')",
            [],
        ).unwrap();

        let counts = merge_sqlite_connections(&src, &mut dst, false).unwrap();
        assert_eq!(counts.usuarios_added, 0);
        assert_eq!(counts.pacientes_added, 1);
        assert_eq!(counts.ordenes_added, 1);
        assert!(!counts.warnings.is_empty());

        let user_count: i64 = dst.query_row("SELECT count(*) FROM usuarios", [], |r| r.get(0)).unwrap();
        assert_eq!(user_count, 0);

        // Archivo SQLite sin tablas clínicas falla limpiamente
        let empty = Connection::open_in_memory().unwrap();
        let err = merge_sqlite_connections(&empty, &mut dst, true).err().unwrap();
        assert!(err.contains("no corresponde"));

        // Prueba humo sobre init_database real en memoria para asegurar compatibilidad 1:1 con columnas
        let tmp_dir = std::env::temp_dir().join(format!("apliocon_sync_test_{}", std::process::id()));
        std::fs::create_dir_all(&tmp_dir).unwrap();
        let real_db_path = tmp_dir.join("schema_check.db");
        init_database(&real_db_path).unwrap();
        let real_src = Connection::open(&real_db_path).unwrap();
        let mut real_dst = setup_clean_db();
        let smoke = merge_sqlite_connections(&real_src, &mut real_dst, true);
        drop(real_src);
        let _ = std::fs::remove_dir_all(&tmp_dir);
        assert!(smoke.is_ok());
    }
}
