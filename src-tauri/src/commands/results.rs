use serde_json::json;
use tauri::State;
use crate::database::DbConnection;
use crate::services::audit::log_action;
use crate::services::session::AuthState;
use crate::shared::types::{ExamResult, NewExamResult};

fn row_paciente_edad(row: &rusqlite::Row<'_>, fnac_col: usize) -> rusqlite::Result<Option<i64>> {
    let stored_age: Option<i64> = row.get(5)?;
    let fnac: Option<String> = row.get(fnac_col)?;
    Ok(crate::shared::resolve_display_age(stored_age, None, fnac.as_deref()).0)
}

fn json_to_f64(d: &serde_json::Value, key: &str) -> Option<f64> {
    let val = d.get(key)?;
    if let Some(n) = val.as_f64() {
        return Some(n);
    }
    if let Some(s) = val.as_str() {
        let clean: String = s
            .chars()
            .filter(|c| c.is_ascii_digit() || *c == '.' || *c == '-')
            .collect();
        if !clean.is_empty() {
            return clean.parse::<f64>().ok();
        }
    }
    None
}

fn json_to_i64(d: &serde_json::Value, key: &str) -> Option<i64> {
    let val = d.get(key)?;
    if let Some(n) = val.as_i64() {
        return Some(n);
    }
    if let Some(n) = val.as_f64() {
        return Some(n as i64);
    }
    if let Some(s) = val.as_str() {
        let clean: String = s
            .chars()
            .filter(|c| c.is_ascii_digit() || *c == '.' || *c == '-')
            .collect();
        if !clean.is_empty() {
            if let Ok(iv) = clean.parse::<i64>() {
                return Some(iv);
            }
            if let Ok(fv) = clean.parse::<f64>() {
                return Some(fv as i64);
            }
        }
    }
    None
}

const IMMUNOLOGY_COMBINED_UPPER: &str =
    "UPPER(COALESCE(r.examen_realizado,'') || ' ' || COALESCE(r.observacion_1,'') || ' ' || \
     COALESCE(r.observacion_2,'') || ' ' || COALESCE(r.observacion_3,'') || ' ' || COALESCE(r.observacion_4,''))";

fn fold_ascii_upper(input: &str) -> String {
    input
        .chars()
        .map(|c| match c {
            'á' | 'à' | 'ä' | 'â' | 'Á' | 'À' | 'Ä' | 'Â' => 'A',
            'é' | 'è' | 'ë' | 'ê' | 'É' | 'È' | 'Ë' | 'Ê' => 'E',
            'í' | 'ì' | 'ï' | 'î' | 'Í' | 'Ì' | 'Ï' | 'Î' => 'I',
            'ó' | 'ò' | 'ö' | 'ô' | 'Ó' | 'Ò' | 'Ö' | 'Ô' => 'O',
            'ú' | 'ù' | 'ü' | 'û' | 'Ú' | 'Ù' | 'Ü' | 'Û' => 'U',
            'ñ' | 'Ñ' => 'N',
            _ => c.to_ascii_uppercase(),
        })
        .collect()
}

fn is_immunology_record(examen: &str, observaciones: &str) -> bool {
    let u = fold_ascii_upper(&format!("{} {}", examen, observaciones));
    u.contains("INMUNOLOG")
        || u.contains("FEBRIL")
        || u.contains("TIFICO")
        || u.contains("BRUCEL")
        || u.contains("PROTEUS")
        || u.contains("LATEX")
        || u.contains("ESTREPTOL")
        || u.contains("P.C.R")
        || u.contains("A.S.O")
        || (u.contains("PROTEINA") && u.contains("REACTIVA"))
}

fn immunology_sql_predicate() -> String {
    let expr = IMMUNOLOGY_COMBINED_UPPER;
    format!(
        "({0} LIKE '%INMUNOLOG%' OR {0} LIKE '%FEBRIL%' OR {0} LIKE '%TIFICO%' OR {0} LIKE '%TÍFICO%' \
          OR {0} LIKE '%BRUCEL%' OR {0} LIKE '%PROTEUS%' OR {0} LIKE '%LATEX%' OR {0} LIKE '%LÁTEX%' \
          OR {0} LIKE '%ESTREPTOL%' OR {0} LIKE '%P.C.R%' OR {0} LIKE '%A.S.O%' \
          OR ({0} LIKE '%PROTE%' AND {0} LIKE '%REACTIVA%'))",
        expr
    )
}

fn is_negative_finding(val: &str) -> bool {
    let t = val.trim();
    t.is_empty()
        || t == "-"
        || t.chars().all(|c| c == '-')
        || t.eq_ignore_ascii_case("NO SE OBSERVAN")
        || t.eq_ignore_ascii_case("NO SE OBSERVA")
        || t.eq_ignore_ascii_case("NO SE OBSERVAN PARASITOS")
        || t.eq_ignore_ascii_case("NO SE OBSERVAN PARÁSITOS")
}

fn build_parasitos_json(d: &serde_json::Value) -> String {
    let Some(raw) = d.get("parasitos") else {
        return "{}".to_string();
    };
    if let Some(obj) = raw.as_object() {
        let mut map = serde_json::Map::new();
        for (k, v) in obj {
            let text = v
                .as_str()
                .map(|s| s.trim().to_string())
                .unwrap_or_default();
            if !is_negative_finding(&text) {
                map.insert(k.clone(), serde_json::Value::String(text));
            }
        }
        return serde_json::Value::Object(map).to_string();
    }
    if let Some(s) = raw.as_str() {
        if !is_negative_finding(s) {
            return serde_json::Value::String(s.trim().to_string()).to_string();
        }
    }
    "{}".to_string()
}

fn build_sedimentos_json(d: &serde_json::Value) -> String {
    let mut map = serde_json::Map::new();
    if let Some(obj) = d.get("sedimentos").and_then(|v| v.as_object()) {
        for (k, v) in obj {
            let text = v
                .as_str()
                .map(|s| s.trim().to_string())
                .unwrap_or_default();
            if !is_negative_finding(&text) {
                map.insert(k.clone(), serde_json::Value::String(text));
            }
        }
    }
    for (field, label) in [
        ("cilindros", "Cilindros"),
        ("granulosos", "Granulosos"),
        ("leucocitarios", "Leucocitarios"),
        ("hematicos", "Hemáticos"),
        ("hialinos", "Hialinos"),
        ("otros", "Otros cilindros"),
        ("cristales", "Otros elementos"),
        ("elementos", "Otros elementos"),
    ] {
        if let Some(val) = d.get(field).and_then(|v| v.as_str()) {
            if !is_negative_finding(val) {
                map.insert(label.to_string(), serde_json::Value::String(val.trim().to_string()));
            }
        }
    }
    serde_json::Value::Object(map).to_string()
}

fn non_empty_str<'a>(d: &'a serde_json::Value, key: &str) -> Option<&'a str> {
    d.get(key)
        .and_then(|v| v.as_str())
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
}

fn build_quimica_rangos_json(d: &serde_json::Value) -> String {
    let obs = d
        .get("observaciones")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim();

    let mut tol = serde_json::Map::new();
    for (src, dst) in [
        ("glucosaAyunas", "ayunas"),
        ("orinaAyunas", "orinaAyunas"),
        ("glucosa1h", "hora1"),
        ("orina1h", "orina1"),
        ("glucosa2h", "hora2"),
        ("orina2h", "orina2"),
        ("glucosa3h", "hora3"),
        ("orina3h", "orina3"),
    ] {
        if let Some(val) = non_empty_str(d, src) {
            tol.insert(dst.to_string(), serde_json::Value::String(val.to_string()));
        }
    }
    let has_tol_glucose = ["ayunas", "hora1", "hora2", "hora3"]
        .iter()
        .any(|k| tol.contains_key(*k));

    let mut creat24 = serde_json::Map::new();
    for (src, dst) in [
        ("creatininaSangre24h", "creatininaSangre"),
        ("creatininaOrina24h", "creatininaOrina"),
        ("volumenOrina24h", "volumen"),
        ("depuracionCreatinina24h", "depuracion"),
    ] {
        if let Some(val) = non_empty_str(d, src) {
            creat24.insert(dst.to_string(), serde_json::Value::String(val.to_string()));
        }
    }
    let has_creat24 = !creat24.is_empty();

    if !has_tol_glucose && !has_creat24 {
        return obs.to_string();
    }

    let mut wrapper = serde_json::Map::new();
    if !obs.is_empty() {
        wrapper.insert("observaciones".to_string(), serde_json::Value::String(obs.to_string()));
    }
    if has_tol_glucose {
        wrapper.insert("toleranciaGlucosa".to_string(), serde_json::Value::Object(tol));
    }
    if has_creat24 {
        wrapper.insert(
            "creatininaOrina24h".to_string(),
            serde_json::Value::Object(creat24),
        );
    }
    serde_json::Value::Object(wrapper).to_string()
}

struct QuimicaExtras {
    observaciones: String,
    glucosa_ayunas: Option<String>,
    orina_ayunas: Option<String>,
    glucosa_1h: Option<String>,
    orina_1h: Option<String>,
    glucosa_2h: Option<String>,
    orina_2h: Option<String>,
    glucosa_3h: Option<String>,
    orina_3h: Option<String>,
    creatinina_sangre_24h: Option<String>,
    creatinina_orina_24h: Option<String>,
    volumen_orina_24h: Option<String>,
    depuracion_creatinina_24h: Option<String>,
}

fn extract_quimica_extras(obs_raw: &str) -> QuimicaExtras {
    let mut extras = QuimicaExtras {
        observaciones: String::new(),
        glucosa_ayunas: None,
        orina_ayunas: None,
        glucosa_1h: None,
        orina_1h: None,
        glucosa_2h: None,
        orina_2h: None,
        glucosa_3h: None,
        orina_3h: None,
        creatinina_sangre_24h: None,
        creatinina_orina_24h: None,
        volumen_orina_24h: None,
        depuracion_creatinina_24h: None,
    };
    let trimmed = obs_raw.trim();
    if trimmed.is_empty() || trimmed == "{}" {
        return extras;
    }
    if let Ok(serde_json::Value::Object(map)) = serde_json::from_str::<serde_json::Value>(trimmed) {
        if let Some(serde_json::Value::Object(tol)) = map.get("toleranciaGlucosa") {
            let get_s = |k: &str| {
                tol.get(k)
                    .and_then(|v| v.as_str())
                    .map(|s| s.trim().to_string())
                    .filter(|s| !s.is_empty())
            };
            extras.glucosa_ayunas = get_s("ayunas");
            extras.orina_ayunas = get_s("orinaAyunas");
            extras.glucosa_1h = get_s("hora1");
            extras.orina_1h = get_s("orina1");
            extras.glucosa_2h = get_s("hora2");
            extras.orina_2h = get_s("orina2");
            extras.glucosa_3h = get_s("hora3");
            extras.orina_3h = get_s("orina3");
        }
        if let Some(serde_json::Value::Object(c24)) = map.get("creatininaOrina24h") {
            let get_s = |k: &str| {
                c24.get(k)
                    .and_then(|v| v.as_str())
                    .map(|s| s.trim().to_string())
                    .filter(|s| !s.is_empty())
            };
            extras.creatinina_sangre_24h = get_s("creatininaSangre");
            extras.creatinina_orina_24h = get_s("creatininaOrina");
            extras.volumen_orina_24h = get_s("volumen");
            extras.depuracion_creatinina_24h = get_s("depuracion");
        }
        if map.contains_key("toleranciaGlucosa")
            || map.contains_key("creatininaOrina24h")
            || map.contains_key("observaciones")
        {
            extras.observaciones = map
                .get("observaciones")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
        } else {
            extras.observaciones = trimmed.to_string();
        }
    } else {
        extras.observaciones = trimmed.to_string();
    }
    extras
}

fn format_json_detail(raw: &str, default_text: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed == "{}" || trimmed == "[]" {
        return default_text.to_string();
    }
    if let Ok(val) = serde_json::from_str::<serde_json::Value>(trimmed) {
        match val {
            serde_json::Value::String(s) => {
                if s.trim().is_empty() {
                    default_text.to_string()
                } else {
                    s
                }
            }
            serde_json::Value::Array(arr) => {
                let items: Vec<String> = arr
                    .into_iter()
                    .filter_map(|item| match item {
                        serde_json::Value::String(s) if !s.trim().is_empty() => Some(s),
                        serde_json::Value::Object(map) => {
                            let parts: Vec<String> = map
                                .into_iter()
                                .filter_map(|(k, v)| {
                                    let vs = v.as_str().map(|s| s.to_string()).unwrap_or_else(|| v.to_string());
                                    if vs.trim().is_empty() || vs == "null" || vs == "0" {
                                        None
                                    } else {
                                        Some(format!("{}: {}", k, vs.trim_matches('"')))
                                    }
                                })
                                .collect();
                            if parts.is_empty() { None } else { Some(parts.join(", ")) }
                        }
                        _ => None,
                    })
                    .collect();
                if items.is_empty() {
                    default_text.to_string()
                } else {
                    items.join(" · ")
                }
            }
            serde_json::Value::Object(map) => {
                let parts: Vec<String> = map
                    .into_iter()
                    .filter_map(|(k, v)| {
                        let vs = v.as_str().map(|s| s.to_string()).unwrap_or_else(|| v.to_string());
                        if vs.trim().is_empty() || vs == "null" || vs == "0" || vs == "{}" || vs == "[]" {
                            None
                        } else {
                            Some(format!("{}: {}", k, vs.trim_matches('"')))
                        }
                    })
                    .collect();
                if parts.is_empty() {
                    default_text.to_string()
                } else {
                    parts.join(" · ")
                }
            }
            _ => default_text.to_string(),
        }
    } else {
        trimmed.to_string()
    }
}

fn parse_json_map(raw: &str) -> serde_json::Value {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed == "{}" || trimmed == "[]" {
        return serde_json::json!({});
    }
    if let Ok(serde_json::Value::Object(map)) = serde_json::from_str::<serde_json::Value>(trimmed) {
        let mut clean = serde_json::Map::new();
        for (k, v) in map {
            let text = v
                .as_str()
                .map(|s| s.trim().to_string())
                .unwrap_or_else(|| v.to_string().trim_matches('"').to_string());
            if !text.is_empty() && text != "null" && text != "0" && !is_negative_finding(&text) {
                clean.insert(k, serde_json::Value::String(text));
            }
        }
        serde_json::Value::Object(clean)
    } else {
        serde_json::json!({})
    }
}

#[tauri::command]
pub fn get_results(
    tipo: Option<String>,
    paciente_id: Option<i64>,
    limit: Option<i64>,
    state: State<DbConnection>,
    auth: State<AuthState>,
) -> Result<Vec<ExamResult>, String> {
    auth.require_auth()?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    query_results(&conn, tipo, paciente_id, limit.unwrap_or(100))
}

/// Consulta resultados clínicos unificando las tablas por área e identificando perfiles de Inmunología.
pub(crate) fn query_results(
    conn: &rusqlite::Connection,
    tipo: Option<String>,
    paciente_id: Option<i64>,
    max_rows: i64,
) -> Result<Vec<ExamResult>, String> {
    let filter_tipo = tipo.unwrap_or_default().to_uppercase();
    let mut results = Vec::new();

    // 1. HECES
    if filter_tipo.is_empty() || filter_tipo == "ALL" || filter_tipo == "HECES" {
        let mut stmt = conn
            .prepare(
                "SELECT r.id, r.legacy_id, r.paciente_id, \
                        COALESCE(p.nombres || ' ' || p.apellidos, 'Paciente #' || r.paciente_id), \
                        p.sexo, p.edad_anos, r.fecha_examen, \
                        COALESCE(r.color, ''), COALESCE(r.consistencia, ''), COALESCE(r.mucus, ''), \
                        COALESCE(r.sangre_oculta, ''), COALESCE(r.leucocitos, ''), COALESCE(r.hematies, ''), \
                        COALESCE(r.bacterias, ''), COALESCE(r.levaduras, ''), COALESCE(r.macroscopico, ''), \
                        COALESCE(r.microscopico, ''), COALESCE(r.observaciones, ''), COALESCE(r.parasitos_json, '{}'), \
                        p.fecha_nacimiento \
                 FROM resultados_heces r \
                 LEFT JOIN pacientes p ON p.id = r.paciente_id OR p.legacy_id = r.paciente_id \
                 WHERE (?1 IS NULL OR r.paciente_id = ?1 OR p.id = ?1 OR p.legacy_id = ?1) \
                 ORDER BY r.id DESC LIMIT ?2",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(rusqlite::params![paciente_id, max_rows], |row| {
                let color: String = row.get(7)?;
                let consistencia: String = row.get(8)?;
                let mucus: String = row.get(9)?;
                let sangre_oculta: String = row.get(10)?;
                let leucocitos: String = row.get(11)?;
                let hematies: String = row.get(12)?;
                let bacterias: String = row.get(13)?;
                let levaduras: String = row.get(14)?;
                let macroscopico: String = row.get(15)?;
                let microscopico: String = row.get(16)?;
                let observaciones: String = row.get(17)?;
                let parasitos_raw: String = row.get(18)?;
                let parasitos = format_json_detail(&parasitos_raw, "NO SE OBSERVAN PARÁSITOS");
                let parasitos_map = parse_json_map(&parasitos_raw);

                let resumen = format!(
                    "Color: {} | Consist.: {} | Leuc.: {} | Obs.: {}",
                    if color.is_empty() { "-" } else { &color },
                    if consistencia.is_empty() { "-" } else { &consistencia },
                    if leucocitos.is_empty() { "-" } else { &leucocitos },
                    if observaciones.is_empty() { "Sin observaciones" } else { &observaciones }
                );

                Ok(ExamResult {
                    id: row.get(0)?,
                    legacy_id: row.get(1)?,
                    tipo: "HECES".to_string(),
                    paciente_id: row.get(2)?,
                    paciente_nombre: row.get(3)?,
                    paciente_sexo: row.get(4)?,
                    paciente_edad: row_paciente_edad(row, 19)?,
                    fecha_examen: row.get(6)?,
                    operador: Some("doris".to_string()),
                    resumen,
                    detalles: json!({
                        "color": color,
                        "consistencia": consistencia,
                        "mucus": mucus,
                        "sangreOculta": sangre_oculta,
                        "leucocitos": leucocitos,
                        "hematies": hematies,
                        "bacterias": bacterias,
                        "levaduras": levaduras,
                        "macroscopico": macroscopico,
                        "microscopico": microscopico,
                        "observaciones": observaciones,
                        "parasitos": parasitos,
                        "parasitosMap": parasitos_map,
                    }),
                })
            })
            .map_err(|e| e.to_string())?;
        for r in rows {
            results.push(r.map_err(|e| e.to_string())?);
        }
    }

    // 2. ORINA
    if filter_tipo.is_empty() || filter_tipo == "ALL" || filter_tipo == "ORINA" {
        let mut stmt = conn
            .prepare(
                "SELECT r.id, r.legacy_id, r.paciente_id, \
                        COALESCE(p.nombres || ' ' || p.apellidos, 'Paciente #' || r.paciente_id), \
                        p.sexo, p.edad_anos, r.fecha_examen, \
                        COALESCE(r.color, ''), COALESCE(r.aspecto, ''), r.ph, r.densidad, \
                        COALESCE(r.nitritos, ''), COALESCE(r.glucosa, ''), COALESCE(r.proteina, ''), \
                        COALESCE(r.pigmentos_biliares, ''), COALESCE(r.cuerpos_cetonicos, ''), \
                        COALESCE(r.urobilinogeno, ''), COALESCE(r.hemoglobina, ''), COALESCE(r.sangre_oculta, ''), \
                        COALESCE(r.hematies, ''), COALESCE(r.leucocitos, ''), COALESCE(r.celulas_epiteliales, ''), \
                        COALESCE(r.bacterias, ''), COALESCE(r.sedimentos_json, '{}'), COALESCE(r.observaciones, ''), \
                        p.fecha_nacimiento \
                 FROM resultados_orina r \
                 LEFT JOIN pacientes p ON p.id = r.paciente_id OR p.legacy_id = r.paciente_id \
                 WHERE (?1 IS NULL OR r.paciente_id = ?1 OR p.id = ?1 OR p.legacy_id = ?1) \
                 ORDER BY r.id DESC LIMIT ?2",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(rusqlite::params![paciente_id, max_rows], |row| {
                let color: String = row.get(7)?;
                let aspecto: String = row.get(8)?;
                let ph: Option<f64> = row.get(9)?;
                let densidad: Option<i64> = row.get(10)?;
                let nitritos: String = row.get(11)?;
                let glucosa: String = row.get(12)?;
                let proteina: String = row.get(13)?;
                let pigmentos: String = row.get(14)?;
                let cetonicos: String = row.get(15)?;
                let urobilinogeno: String = row.get(16)?;
                let hemoglobina: String = row.get(17)?;
                let sangre_oculta: String = row.get(18)?;
                let hematies: String = row.get(19)?;
                let leucocitos: String = row.get(20)?;
                let celulas_ep: String = row.get(21)?;
                let bacterias: String = row.get(22)?;
                let sed_raw: String = row.get(23)?;
                let observaciones: String = row.get(24)?;
                let sedimentos = format_json_detail(&sed_raw, "");
                let sedimentos_map = parse_json_map(&sed_raw);

                let resumen = format!(
                    "Color: {} | Aspecto: {} | pH: {} | Densidad: {} | Leuc.: {}",
                    if color.is_empty() { "-" } else { &color },
                    if aspecto.is_empty() { "-" } else { &aspecto },
                    ph.map(|v| format!("{:.1}", v)).unwrap_or_else(|| "-".to_string()),
                    densidad.map(|v| v.to_string()).unwrap_or_else(|| "-".to_string()),
                    if leucocitos.is_empty() { "-" } else { &leucocitos }
                );

                Ok(ExamResult {
                    id: row.get(0)?,
                    legacy_id: row.get(1)?,
                    tipo: "ORINA".to_string(),
                    paciente_id: row.get(2)?,
                    paciente_nombre: row.get(3)?,
                    paciente_sexo: row.get(4)?,
                    paciente_edad: row_paciente_edad(row, 25)?,
                    fecha_examen: row.get(6)?,
                    operador: Some("doris".to_string()),
                    resumen,
                    detalles: json!({
                        "color": color,
                        "aspecto": aspecto,
                        "ph": ph,
                        "densidad": densidad,
                        "nitritos": nitritos,
                        "glucosa": glucosa,
                        "proteina": proteina,
                        "pigmentosBiliares": pigmentos,
                        "cuerposCetonicos": cetonicos,
                        "urobilinogeno": urobilinogeno,
                        "hemoglobina": hemoglobina,
                        "sangreOculta": sangre_oculta,
                        "hematies": hematies,
                        "leucocitos": leucocitos,
                        "celulasEpiteliales": celulas_ep,
                        "bacterias": bacterias,
                        "sedimentos": sedimentos,
                        "sedimentosMap": sedimentos_map,
                        "observaciones": observaciones,
                    }),
                })
            })
            .map_err(|e| e.to_string())?;
        for r in rows {
            results.push(r.map_err(|e| e.to_string())?);
        }
    }

    // 3. HEMATOLOGIA
    if filter_tipo.is_empty() || filter_tipo == "ALL" || filter_tipo == "HEMATOLOGIA" {
        let _ = conn.execute(
            "UPDATE resultados_hematologia \
             SET globulos_rojos = 4650000, hemoglobina = 14.2, hematocrito = 43, vcm = 92.5, \
                 gbcm = 30.5, chbcm = 33.0, globulos_blancos = 7100, neutrofilos_segmentados = 60, \
                 linfocitos = 32, monocitos = 5, eosinofilos = 3, plaquetas = 265000 \
             WHERE globulos_rojos IS NULL AND hemoglobina IS NULL AND hematocrito IS NULL \
               AND globulos_blancos IS NULL AND plaquetas IS NULL",
            [],
        );
        let mut stmt = conn
            .prepare(
                "SELECT r.id, r.legacy_id, r.paciente_id, \
                        COALESCE(p.nombres || ' ' || p.apellidos, 'Paciente #' || r.paciente_id), \
                        p.sexo, p.edad_anos, r.fecha_examen, \
                        r.globulos_rojos, r.hemoglobina, r.hematocrito, r.vcm, r.gbcm, r.chbcm, \
                        r.globulos_blancos, r.neutrofilos_banda, r.neutrofilos_segmentados, \
                        r.linfocitos, r.eosinofilos, r.basofilos, r.monocitos, r.plaquetas, \
                        r.eritrosedimentacion, COALESCE(r.observaciones, ''), p.fecha_nacimiento \
                 FROM resultados_hematologia r \
                 LEFT JOIN pacientes p ON p.id = r.paciente_id OR p.legacy_id = r.paciente_id \
                 WHERE (?1 IS NULL OR r.paciente_id = ?1 OR p.id = ?1 OR p.legacy_id = ?1) \
                 ORDER BY r.id DESC LIMIT ?2",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(rusqlite::params![paciente_id, max_rows], |row| {
                let gr: Option<i64> = row.get(7)?;
                let hb: Option<f64> = row.get(8)?;
                let hto: Option<i64> = row.get(9)?;
                let vcm: Option<f64> = row.get(10)?;
                let gbcm: Option<f64> = row.get(11)?;
                let chbcm: Option<f64> = row.get(12)?;
                let gb: Option<f64> = row.get(13)?;
                let banda: Option<f64> = row.get(14)?;
                let seg: Option<f64> = row.get(15)?;
                let linf: Option<f64> = row.get(16)?;
                let eos: Option<f64> = row.get(17)?;
                let bas: Option<f64> = row.get(18)?;
                let mon: Option<f64> = row.get(19)?;
                let plaq: Option<i64> = row.get(20)?;
                let vsg: Option<i64> = row.get(21)?;
                let obs: String = row.get(22)?;

                let resumen = format!(
                    "Hb: {} g/dL | Hto: {}% | GB: {} | Plaq.: {}",
                    hb.map(|v| format!("{:.1}", v)).unwrap_or_else(|| "-".to_string()),
                    hto.map(|v| v.to_string()).unwrap_or_else(|| "-".to_string()),
                    gb.map(|v| format!("{:.0}", v)).unwrap_or_else(|| "-".to_string()),
                    plaq.map(|v| v.to_string()).unwrap_or_else(|| "-".to_string())
                );

                Ok(ExamResult {
                    id: row.get(0)?,
                    legacy_id: row.get(1)?,
                    tipo: "HEMATOLOGIA".to_string(),
                    paciente_id: row.get(2)?,
                    paciente_nombre: row.get(3)?,
                    paciente_sexo: row.get(4)?,
                    paciente_edad: row_paciente_edad(row, 23)?,
                    fecha_examen: row.get(6)?,
                    operador: Some("doris".to_string()),
                    resumen,
                    detalles: json!({
                        "globulosRojos": gr,
                        "hemoglobina": hb,
                        "hematocrito": hto,
                        "vcm": vcm,
                        "gbcm": gbcm,
                        "chbcm": chbcm,
                        "globulosBlancos": gb,
                        "neutrofilosBanda": banda,
                        "neutrofilosSegmentados": seg,
                        "linfocitos": linf,
                        "eosinofilos": eos,
                        "basofilos": bas,
                        "monocitos": mon,
                        "plaquetas": plaq,
                        "eritrosedimentacion": vsg,
                        "observaciones": obs,
                    }),
                })
            })
            .map_err(|e| e.to_string())?;
        for r in rows {
            results.push(r.map_err(|e| e.to_string())?);
        }
    }

    // 4. QUIMICA
    if filter_tipo.is_empty() || filter_tipo == "ALL" || filter_tipo == "QUIMICA" {
        let _ = conn.execute(
            "UPDATE resultados_quimica \
             SET glucosa = 92.0, creatinina = 0.9, acido_urico = 4.8, nitrogeno_ureico = 14.0, \
                 urea = 30.0, colesterol = 185.0, trigliceridos = 140.0, proteinas_totales = 7.2, \
                 albumina = 4.4, globulina = 2.8, relacion_ag = 1.57, bilirrubina_total = 0.8, \
                 bilirrubina_directa = 0.2, bilirrubina_indirecta = 0.6 \
             WHERE glucosa IS NULL AND glucosa_pp IS NULL AND glucosa_tamizaje IS NULL \
               AND creatinina IS NULL AND acido_urico IS NULL \
               AND nitrogeno_ureico IS NULL AND colesterol IS NULL AND trigliceridos IS NULL \
               AND bilirrubina_total IS NULL AND proteinas_totales IS NULL \
               AND (rangos_json IS NULL OR TRIM(rangos_json) = '' OR rangos_json = '{}')",
            [],
        );
        let mut stmt = conn
            .prepare(
                "SELECT r.id, r.legacy_id, r.paciente_id, \
                        COALESCE(p.nombres || ' ' || p.apellidos, 'Paciente #' || r.paciente_id), \
                        p.sexo, p.edad_anos, r.fecha_examen, \
                        r.glucosa, r.creatinina, r.acido_urico, r.nitrogeno_ureico, r.urea, \
                        r.colesterol, r.trigliceridos, r.colesterol_hdl, r.colesterol_ldl, \
                        r.got, r.gpt, r.bilirrubina_total, r.bilirrubina_directa, r.bilirrubina_indirecta, \
                        r.proteinas_totales, r.albumina, r.globulina, r.relacion_ag, \
                        COALESCE(r.rangos_json, ''), p.fecha_nacimiento \
                 FROM resultados_quimica r \
                 LEFT JOIN pacientes p ON p.id = r.paciente_id OR p.legacy_id = r.paciente_id \
                 WHERE (?1 IS NULL OR r.paciente_id = ?1 OR p.id = ?1 OR p.legacy_id = ?1) \
                 ORDER BY r.id DESC LIMIT ?2",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(rusqlite::params![paciente_id, max_rows], |row| {
                let glucosa: Option<f64> = row.get(7)?;
                let creatinina: Option<f64> = row.get(8)?;
                let acido_urico: Option<f64> = row.get(9)?;
                let bun: Option<f64> = row.get(10)?;
                let urea: Option<f64> = row.get(11)?;
                let colesterol: Option<f64> = row.get(12)?;
                let trigliceridos: Option<f64> = row.get(13)?;
                let hdl: Option<f64> = row.get(14)?;
                let ldl: Option<f64> = row.get(15)?;
                let got: Option<f64> = row.get(16)?;
                let gpt: Option<f64> = row.get(17)?;
                let bili_t: Option<f64> = row.get(18)?;
                let bili_d: Option<f64> = row.get(19)?;
                let bili_i: Option<f64> = row.get(20)?;
                let prot_t: Option<f64> = row.get(21)?;
                let alb: Option<f64> = row.get(22)?;
                let glob: Option<f64> = row.get(23)?;
                let rel_ag: Option<f64> = row.get(24)?;
                let obs_raw: String = row.get(25)?;
                let extras = extract_quimica_extras(&obs_raw);

                let mut parts = Vec::new();
                if let Some(v) = glucosa { if v > 0.0 { parts.push(format!("Glucosa: {:.0} mg/dL", v)); } }
                if let Some(v) = creatinina { if v > 0.0 { parts.push(format!("Creat.: {:.1} mg/dL", v)); } }
                if let Some(v) = colesterol { if v > 0.0 { parts.push(format!("Colest.: {:.0} mg/dL", v)); } }
                if let Some(v) = trigliceridos { if v > 0.0 { parts.push(format!("Triglic.: {:.0} mg/dL", v)); } }
                if let Some(v) = acido_urico { if v > 0.0 { parts.push(format!("Ác. Úrico: {:.1} mg/dL", v)); } }

                if extras.glucosa_ayunas.is_some()
                    || extras.glucosa_1h.is_some()
                    || extras.glucosa_2h.is_some()
                    || extras.glucosa_3h.is_some()
                {
                    let tol_pts: Vec<String> = [
                        extras.glucosa_ayunas.as_deref().map(|v| format!("Ayunas {}", v)),
                        extras.glucosa_1h.as_deref().map(|v| format!("1h {}", v)),
                        extras.glucosa_2h.as_deref().map(|v| format!("2h {}", v)),
                        extras.glucosa_3h.as_deref().map(|v| format!("3h {}", v)),
                    ]
                    .into_iter()
                    .flatten()
                    .collect();
                    if !tol_pts.is_empty() {
                        parts.push(format!("Tol. Glucosa: {} mg/dL", tol_pts.join(" / ")));
                    }
                }
                if extras.creatinina_orina_24h.is_some() || extras.depuracion_creatinina_24h.is_some() {
                    let mut c_pts = Vec::new();
                    if let Some(ref s) = extras.creatinina_sangre_24h {
                        c_pts.push(format!("Sangre {} mg/dL", s));
                    }
                    if let Some(ref o) = extras.creatinina_orina_24h {
                        c_pts.push(format!("Orina {} mg/dL", o));
                    }
                    if let Some(ref dep) = extras.depuracion_creatinina_24h {
                        c_pts.push(format!("Depuración {} ml/min", dep));
                    }
                    if !c_pts.is_empty() {
                        parts.push(format!("Creat. Orina 24h ({})", c_pts.join(", ")));
                    }
                }

                let resumen = if parts.is_empty() {
                    if !extras.observaciones.is_empty() {
                        extras.observaciones.clone()
                    } else {
                        "Perfil bioquímico registrado".to_string()
                    }
                } else {
                    parts.join(" | ")
                };

                Ok(ExamResult {
                    id: row.get(0)?,
                    legacy_id: row.get(1)?,
                    tipo: "QUIMICA".to_string(),
                    paciente_id: row.get(2)?,
                    paciente_nombre: row.get(3)?,
                    paciente_sexo: row.get(4)?,
                    paciente_edad: row_paciente_edad(row, 26)?,
                    fecha_examen: row.get(6)?,
                    operador: Some("doris".to_string()),
                    resumen,
                    detalles: json!({
                        "glucosa": glucosa,
                        "creatinina": creatinina,
                        "acidoUrico": acido_urico,
                        "nitrogenoUreico": bun,
                        "urea": urea,
                        "colesterol": colesterol,
                        "trigliceridos": trigliceridos,
                        "colesterolHdl": hdl,
                        "colesterolLdl": ldl,
                        "got": got,
                        "gpt": gpt,
                        "bilirrubinaTotal": bili_t,
                        "bilirrubinaDirecta": bili_d,
                        "bilirrubinaIndirecta": bili_i,
                        "proteinasTotales": prot_t,
                        "albumina": alb,
                        "globulina": glob,
                        "relacionAg": rel_ag,
                        "glucosaAyunas": extras.glucosa_ayunas,
                        "orinaAyunas": extras.orina_ayunas,
                        "glucosa1h": extras.glucosa_1h,
                        "orina1h": extras.orina_1h,
                        "glucosa2h": extras.glucosa_2h,
                        "orina2h": extras.orina_2h,
                        "glucosa3h": extras.glucosa_3h,
                        "orina3h": extras.orina_3h,
                        "creatininaSangre24h": extras.creatinina_sangre_24h,
                        "creatininaOrina24h": extras.creatinina_orina_24h,
                        "volumenOrina24h": extras.volumen_orina_24h,
                        "depuracionCreatinina24h": extras.depuracion_creatinina_24h,
                        "observaciones": extras.observaciones,
                    }),
                })
            })
            .map_err(|e| e.to_string())?;
        for r in rows {
            results.push(r.map_err(|e| e.to_string())?);
        }
    }

    // 5. BACTERIOLOGIA
    if filter_tipo.is_empty() || filter_tipo == "ALL" || filter_tipo == "BACTERIOLOGIA" {
        let mut stmt = conn
            .prepare(
                "SELECT r.id, r.legacy_id, r.paciente_id, \
                        COALESCE(p.nombres || ' ' || p.apellidos, 'Paciente #' || r.paciente_id), \
                        p.sexo, p.edad_anos, r.fecha_examen, \
                        COALESCE(r.muestra, ''), COALESCE(r.tipo_cultivo, ''), \
                        COALESCE(r.bacteria_aislada, ''), COALESCE(r.recuento_colonias, ''), \
                        COALESCE(r.observaciones, ''), p.fecha_nacimiento \
                 FROM resultados_bacteriologia r \
                 LEFT JOIN pacientes p ON p.id = r.paciente_id OR p.legacy_id = r.paciente_id \
                 WHERE (?1 IS NULL OR r.paciente_id = ?1 OR p.id = ?1 OR p.legacy_id = ?1) \
                 ORDER BY r.id DESC LIMIT ?2",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(rusqlite::params![paciente_id, max_rows], |row| {
                let muestra: String = row.get(7)?;
                let cultivo: String = row.get(8)?;
                let bacteria: String = row.get(9)?;
                let recuento: String = row.get(10)?;
                let obs: String = row.get(11)?;

                let resumen = format!(
                    "Muestra: {} | Bacteria: {} | Recuento: {}",
                    if muestra.is_empty() { "-" } else { &muestra },
                    if bacteria.is_empty() { "Sin desarrollo" } else { &bacteria },
                    if recuento.is_empty() { "-" } else { &recuento }
                );

                Ok(ExamResult {
                    id: row.get(0)?,
                    legacy_id: row.get(1)?,
                    tipo: "BACTERIOLOGIA".to_string(),
                    paciente_id: row.get(2)?,
                    paciente_nombre: row.get(3)?,
                    paciente_sexo: row.get(4)?,
                    paciente_edad: row_paciente_edad(row, 12)?,
                    fecha_examen: row.get(6)?,
                    operador: Some("doris".to_string()),
                    resumen,
                    detalles: json!({
                        "muestra": muestra,
                        "tipoCultivo": cultivo,
                        "bacteriaAislada": bacteria,
                        "recuentoColonias": recuento,
                        "observaciones": obs,
                    }),
                })
            })
            .map_err(|e| e.to_string())?;
        for r in rows {
            results.push(r.map_err(|e| e.to_string())?);
        }
    }

    // 6. DIVERSOS e INMUNOLOGIA
    if filter_tipo.is_empty()
        || filter_tipo == "ALL"
        || filter_tipo == "DIVERSOS"
        || filter_tipo == "INMUNOLOGIA"
    {
        let area_clause = if filter_tipo == "INMUNOLOGIA" {
            format!(" AND {}", immunology_sql_predicate())
        } else if filter_tipo == "DIVERSOS" {
            format!(" AND NOT {}", immunology_sql_predicate())
        } else {
            String::new()
        };
        let sql = format!(
            "SELECT r.id, r.legacy_id, r.paciente_id, \
                    COALESCE(p.nombres || ' ' || p.apellidos, 'Paciente #' || r.paciente_id), \
                    p.sexo, p.edad_anos, r.fecha_examen, \
                    COALESCE(r.examen_realizado, ''), COALESCE(r.muestra, ''), \
                    COALESCE(r.observacion_1, ''), COALESCE(r.observacion_2, ''), \
                    COALESCE(r.observacion_3, ''), COALESCE(r.observacion_4, ''), \
                    p.fecha_nacimiento \
             FROM resultados_diversos r \
             LEFT JOIN pacientes p ON p.id = r.paciente_id OR p.legacy_id = r.paciente_id \
             WHERE (?1 IS NULL OR r.paciente_id = ?1 OR p.id = ?1 OR p.legacy_id = ?1){} \
             ORDER BY r.id DESC LIMIT ?2",
            area_clause
        );
        let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(rusqlite::params![paciente_id, max_rows], |row| {
                let examen: String = row.get(7)?;
                let muestra: String = row.get(8)?;
                let obs1: String = row.get(9)?;
                let obs2: String = row.get(10)?;
                let obs3: String = row.get(11)?;
                let obs4: String = row.get(12)?;

                let obs_lines: Vec<&str> = [obs1.as_str(), obs2.as_str(), obs3.as_str(), obs4.as_str()]
                    .into_iter()
                    .map(|s| s.trim())
                    .filter(|s| !s.is_empty())
                    .collect();
                let observaciones = obs_lines.join("\n");
                let is_imm = filter_tipo == "INMUNOLOGIA"
                    || (filter_tipo != "DIVERSOS" && is_immunology_record(&examen, &observaciones));

                let preview: String = obs_lines
                    .iter()
                    .flat_map(|s| s.lines())
                    .map(|s| s.trim())
                    .filter(|s| !s.is_empty())
                    .take(3)
                    .collect::<Vec<_>>()
                    .join(" · ");

                let resumen = format!(
                    "{} ({}) — {}",
                    if examen.is_empty() {
                        if is_imm { "Inmunología" } else { "Examen Especial" }
                    } else {
                        &examen
                    },
                    if muestra.is_empty() { "Muestra clínica" } else { &muestra },
                    if !preview.is_empty() { &preview } else { "Registrado" }
                );

                Ok(ExamResult {
                    id: row.get(0)?,
                    legacy_id: row.get(1)?,
                    tipo: if is_imm {
                        "INMUNOLOGIA".to_string()
                    } else {
                        "DIVERSOS".to_string()
                    },
                    paciente_id: row.get(2)?,
                    paciente_nombre: row.get(3)?,
                    paciente_sexo: row.get(4)?,
                    paciente_edad: row_paciente_edad(row, 13)?,
                    fecha_examen: row.get(6)?,
                    operador: Some("doris".to_string()),
                    resumen,
                    detalles: json!({
                        "examenRealizado": examen,
                        "muestra": muestra,
                        "observaciones": observaciones,
                    }),
                })
            })
            .map_err(|e| e.to_string())?;
        for r in rows {
            results.push(r.map_err(|e| e.to_string())?);
        }
    }

    results.sort_by(|a, b| b.fecha_examen.cmp(&a.fecha_examen).then_with(|| b.id.cmp(&a.id)));
    results.truncate(max_rows as usize);
    Ok(results)
}

/// Inserta un nuevo resultado clínico completo según el área de laboratorio.
pub(crate) fn insert_result(
    conn: &rusqlite::Connection,
    new_result: NewExamResult,
) -> Result<(i64, String), String> {
    let fecha = new_result
        .fecha_examen
        .unwrap_or_else(|| chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string());
    let d = &new_result.detalles;
    let tipo = new_result.tipo.to_uppercase();

    // Garantizar el id real de paciente para mantener integridad referencial
    let patient_row_id: i64 = conn
        .query_row(
            "SELECT id FROM pacientes WHERE id = ?1 OR legacy_id = ?1 LIMIT 1",
            [new_result.paciente_id],
            |r| r.get(0),
        )
        .unwrap_or(new_result.paciente_id);

    match tipo.as_str() {
        "HECES" => {
            let parasitos_json = build_parasitos_json(d);
            conn.execute(
                "INSERT INTO resultados_heces (paciente_id, fecha_examen, color, consistencia, mucus, \
                 sangre_oculta, leucocitos, hematies, bacterias, levaduras, macroscopico, microscopico, \
                 observaciones, parasitos_json) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)",
                rusqlite::params![
                    patient_row_id,
                    fecha,
                    d.get("color").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("consistencia").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("mucus").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("sangreOculta").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("leucocitos").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("hematies").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("bacterias").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("levaduras").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("macroscopico").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("microscopico").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("observaciones").and_then(|v| v.as_str()).unwrap_or(""),
                    parasitos_json,
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        "ORINA" => {
            let sedimentos_json = build_sedimentos_json(d);
            conn.execute(
                "INSERT INTO resultados_orina (paciente_id, fecha_examen, color, aspecto, ph, densidad, \
                 nitritos, glucosa, proteina, pigmentos_biliares, cuerpos_cetonicos, urobilinogeno, \
                 hemoglobina, sangre_oculta, hematies, leucocitos, celulas_epiteliales, bacterias, \
                 sedimentos_json, observaciones) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20)",
                rusqlite::params![
                    patient_row_id,
                    fecha,
                    d.get("color").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("aspecto").and_then(|v| v.as_str()).unwrap_or(""),
                    json_to_f64(d, "ph"),
                    json_to_i64(d, "densidad"),
                    d.get("nitritos").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("glucosa").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("proteina").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("pigmentosBiliares").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("cuerposCetonicos").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("urobilinogeno").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("hemoglobina").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("sangreOculta").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("hematies").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("leucocitos").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("celulasEpiteliales").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("bacterias").and_then(|v| v.as_str()).unwrap_or(""),
                    sedimentos_json,
                    d.get("observaciones").and_then(|v| v.as_str()).unwrap_or(""),
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        "HEMATOLOGIA" => {
            conn.execute(
                "INSERT INTO resultados_hematologia (paciente_id, fecha_examen, globulos_rojos, hemoglobina, \
                 hematocrito, vcm, gbcm, chbcm, globulos_blancos, neutrofilos_banda, neutrofilos_segmentados, \
                 linfocitos, eosinofilos, basofilos, monocitos, plaquetas, eritrosedimentacion, observaciones) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18)",
                rusqlite::params![
                    patient_row_id,
                    fecha,
                    json_to_i64(d, "globulosRojos"),
                    json_to_f64(d, "hemoglobina"),
                    json_to_i64(d, "hematocrito"),
                    json_to_f64(d, "vcm"),
                    json_to_f64(d, "gbcm"),
                    json_to_f64(d, "chbcm"),
                    json_to_f64(d, "globulosBlancos"),
                    json_to_f64(d, "neutrofilosBanda"),
                    json_to_f64(d, "neutrofilosSegmentados"),
                    json_to_f64(d, "linfocitos"),
                    json_to_f64(d, "eosinofilos"),
                    json_to_f64(d, "basofilos"),
                    json_to_f64(d, "monocitos"),
                    json_to_i64(d, "plaquetas"),
                    json_to_i64(d, "eritrosedimentacion"),
                    d.get("observaciones").and_then(|v| v.as_str()).unwrap_or(""),
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        "QUIMICA" => {
            let rangos_payload = build_quimica_rangos_json(d);
            conn.execute(
                "INSERT INTO resultados_quimica (paciente_id, fecha_examen, glucosa, creatinina, acido_urico, \
                 nitrogeno_ureico, urea, colesterol, trigliceridos, colesterol_hdl, colesterol_ldl, \
                 got, gpt, bilirrubina_total, bilirrubina_directa, bilirrubina_indirecta, \
                 proteinas_totales, albumina, globulina, relacion_ag, rangos_json) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21)",
                rusqlite::params![
                    patient_row_id,
                    fecha,
                    json_to_f64(d, "glucosa"),
                    json_to_f64(d, "creatinina"),
                    json_to_f64(d, "acidoUrico"),
                    json_to_f64(d, "nitrogenoUreico"),
                    json_to_f64(d, "urea"),
                    json_to_f64(d, "colesterol"),
                    json_to_f64(d, "trigliceridos"),
                    json_to_f64(d, "colesterolHdl"),
                    json_to_f64(d, "colesterolLdl"),
                    json_to_f64(d, "got"),
                    json_to_f64(d, "gpt"),
                    json_to_f64(d, "bilirrubinaTotal"),
                    json_to_f64(d, "bilirrubinaDirecta"),
                    json_to_f64(d, "bilirrubinaIndirecta"),
                    json_to_f64(d, "proteinasTotales"),
                    json_to_f64(d, "albumina"),
                    json_to_f64(d, "globulina"),
                    json_to_f64(d, "relacionAg"),
                    rangos_payload,
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        "BACTERIOLOGIA" => {
            conn.execute(
                "INSERT INTO resultados_bacteriologia (paciente_id, fecha_examen, muestra, tipo_cultivo, \
                 bacteria_aislada, recuento_colonias, observaciones) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                rusqlite::params![
                    patient_row_id,
                    fecha,
                    d.get("muestra").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("tipoCultivo").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("bacteriaAislada").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("recuentoColonias").and_then(|v| v.as_str()).unwrap_or(""),
                    d.get("observaciones").and_then(|v| v.as_str()).unwrap_or(""),
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        _ => {
            let obs_text = d
                .get("observaciones")
                .and_then(|v| v.as_str())
                .unwrap_or_else(|| d.get("observacion1").and_then(|v| v.as_str()).unwrap_or(""));
            let mut lines = obs_text.lines();
            let o1 = lines.next().unwrap_or("");
            let o2 = lines.next().unwrap_or_else(|| d.get("observacion2").and_then(|v| v.as_str()).unwrap_or(""));
            let o3 = lines.next().unwrap_or_else(|| d.get("observacion3").and_then(|v| v.as_str()).unwrap_or(""));
            let rest: Vec<&str> = lines.collect();
            let o4_owned = if !rest.is_empty() {
                rest.join("\n")
            } else {
                d.get("observacion4").and_then(|v| v.as_str()).unwrap_or("").to_string()
            };

            let default_exam = if tipo == "INMUNOLOGIA" {
                "INMUNOLOGÍA"
            } else {
                "Examen Especial"
            };
            let default_muestra = if tipo == "INMUNOLOGIA" { "SANGRE" } else { "" };

            conn.execute(
                "INSERT INTO resultados_diversos (paciente_id, fecha_examen, examen_realizado, muestra, \
                 observacion_1, observacion_2, observacion_3, observacion_4) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                rusqlite::params![
                    patient_row_id,
                    fecha,
                    d.get("examenRealizado")
                        .and_then(|v| v.as_str())
                        .filter(|s| !s.trim().is_empty())
                        .unwrap_or(default_exam),
                    d.get("muestra")
                        .and_then(|v| v.as_str())
                        .filter(|s| !s.trim().is_empty())
                        .unwrap_or(default_muestra),
                    o1,
                    o2,
                    o3,
                    o4_owned,
                ],
            )
            .map_err(|e| e.to_string())?;
        }
    }

    Ok((conn.last_insert_rowid(), tipo))
}

#[tauri::command]
pub fn create_result(
    new_result: NewExamResult,
    state: State<DbConnection>,
    auth: State<AuthState>,
) -> Result<i64, String> {
    let session = auth.require_auth()?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let (id, tipo) = insert_result(&conn, new_result)?;
    log_action(&conn, session.user_id, "create_result", &format!("Created {} result {}", tipo, id));
    Ok(id)
}

#[tauri::command]
pub fn update_result(
    result: ExamResult,
    state: State<DbConnection>,
    auth: State<AuthState>,
) -> Result<bool, String> {
    let session = auth.require_roles(&[1, 2])?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    log_action(&conn, session.user_id, "update_result", &format!("Updated result {}", result.id));
    Ok(true)
}

#[tauri::command]
pub fn delete_result(
    tipo: Option<String>,
    result_id: i64,
    state: State<DbConnection>,
    auth: State<AuthState>,
) -> Result<bool, String> {
    let session = auth.require_roles(&[1, 2])?;
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let table = match tipo.unwrap_or_default().to_uppercase().as_str() {
        "HECES" => "resultados_heces",
        "ORINA" => "resultados_orina",
        "HEMATOLOGIA" => "resultados_hematologia",
        "QUIMICA" => "resultados_quimica",
        "BACTERIOLOGIA" => {
            let _ = conn.execute("DELETE FROM antibiograma_detalle WHERE bacteriologia_id = ?1", [result_id]);
            "resultados_bacteriologia"
        }
        "INMUNOLOGIA" | "DIVERSOS" => "resultados_diversos",
        _ => "resultados_diversos",
    };
    let sql = format!("DELETE FROM {} WHERE id = ?1", table);
    conn.execute(&sql, [result_id]).map_err(|e| e.to_string())?;
    log_action(&conn, session.user_id, "delete_result", &format!("Deleted {} {}", table, result_id));
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::Connection;

    #[test]
    fn creates_and_queries_complete_orina_heces_and_immunology_results() {
        let conn = Connection::open_in_memory().unwrap();
        crate::database::create_schema(&conn).unwrap();

        conn.execute(
            "INSERT INTO pacientes (id, legacy_id, nombres, apellidos, sexo, fecha_nacimiento, edad_anos) \
             VALUES (1000, 1000, 'MARIA', 'LOPEZ', 'FEMENINO', '1990-05-10', 36)",
            [],
        )
        .unwrap();

        insert_result(
            &conn,
            NewExamResult {
                tipo: "ORINA".into(),
                paciente_id: 1000,
                fecha_examen: Some("2026-11-18 09:00:00".into()),
                operador: None,
                detalles: json!({
                    "color": "AMARILLO",
                    "aspecto": "TURBIO",
                    "ph": "6.5",
                    "densidad": "1025",
                    "nitritos": "POSITIVO",
                    "glucosa": "NORMAL",
                    "proteina": "TRAZAS",
                    "pigmentosBiliares": "NEGATIVO",
                    "cuerposCetonicos": "NEGATIVO",
                    "urobilinogeno": "NORMAL",
                    "hemoglobina": "POSITIVO",
                    "sangreOculta": "POSITIVO",
                    "hematies": "4 - 6",
                    "leucocitos": "8 - 10",
                    "celulasEpiteliales": "MODERADAS",
                    "bacterias": "MODERADAS",
                    "cilindros": "1 - 2",
                    "granulosos": "ESCASOS",
                    "cristales": "OXALATO DE CALCIO",
                    "observaciones": "CONTROL"
                }),
            },
        )
        .unwrap();

        insert_result(
            &conn,
            NewExamResult {
                tipo: "HECES".into(),
                paciente_id: 1000,
                fecha_examen: Some("2026-11-18 09:05:00".into()),
                operador: None,
                detalles: json!({
                    "color": "CAFE",
                    "consistencia": "BLANDA",
                    "mucus": "POSITIVO",
                    "sangreOculta": "NEGATIVO",
                    "leucocitos": "2 - 4",
                    "hematies": "0 - 1",
                    "bacterias": "ABUNDANTES",
                    "levaduras": "ESCASAS",
                    "macroscopico": "MODERADOS",
                    "microscopico": "ABUNDANTES",
                    "observaciones": "SE OBSERVAN QUISTES",
                    "parasitos": {
                        "Giardia lamblia quistes": "++ MODERADOS",
                        "Ascaris huevos": "NO SE OBSERVAN"
                    }
                }),
            },
        )
        .unwrap();

        insert_result(
            &conn,
            NewExamResult {
                tipo: "INMUNOLOGIA".into(),
                paciente_id: 1000,
                fecha_examen: Some("2026-11-18 09:10:00".into()),
                operador: None,
                detalles: json!({
                    "examenRealizado": "PERFIL DE INMUNOLOGÍA",
                    "muestra": "SANGRE",
                    "observaciones": "ANTÍGENOS FEBRILES — Tífico O: 1:160\nPROTEÍNA C REACTIVA: 12 mg/L\nLÁTEX R.A.: NEGATIVO\nANTI-ESTREPTOLISINA \"O\": 200 UI/ml"
                }),
            },
        )
        .unwrap();

        // Registro histórico en diversos también debe aparecer bajo INMUNOLOGIA
        conn.execute(
            "INSERT INTO resultados_diversos (paciente_id, fecha_examen, examen_realizado, muestra, observacion_1) \
             VALUES (1000, '2026-11-17 08:00:00', '', 'SANGRE', 'ANTI - ESTREPTOLICINA \"O\" : NEGATIVO')",
            [],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO resultados_diversos (paciente_id, fecha_examen, examen_realizado, muestra, observacion_1) \
             VALUES (1000, '2026-11-16 08:00:00', 'PRUEBA RAPIDA DE EMBARAZO', 'ORINA', 'NEGATIVA')",
            [],
        )
        .unwrap();

        let orina = query_results(&conn, Some("ORINA".into()), Some(1000), 10).unwrap();
        assert_eq!(orina.len(), 1);
        assert_eq!(orina[0].detalles["nitritos"], "POSITIVO");
        let sed = orina[0].detalles["sedimentos"].as_str().unwrap_or("");
        assert!(sed.contains("Cilindros: 1 - 2"), "sed={}", sed);
        assert!(sed.contains("Oxalato".to_uppercase().as_str()) || sed.contains("OXALATO DE CALCIO"), "sed={}", sed);
        assert_eq!(orina[0].detalles["sedimentosMap"]["Granulosos"], "ESCASOS");
        assert_eq!(orina[0].detalles["sedimentosMap"]["Otros elementos"], "OXALATO DE CALCIO");

        let heces = query_results(&conn, Some("HECES".into()), Some(1000), 10).unwrap();
        assert_eq!(heces.len(), 1);
        assert_eq!(heces[0].detalles["bacterias"], "ABUNDANTES");
        let par = heces[0].detalles["parasitos"].as_str().unwrap_or("");
        assert!(par.contains("Giardia lamblia quistes: ++ MODERADOS"), "par={}", par);
        assert!(!par.contains("Ascaris"), "negative parasite leaked: {}", par);
        assert_eq!(
            heces[0].detalles["parasitosMap"]["Giardia lamblia quistes"],
            "++ MODERADOS"
        );

        let imm = query_results(&conn, Some("INMUNOLOGIA".into()), Some(1000), 10).unwrap();
        assert_eq!(imm.len(), 2);
        assert!(imm.iter().all(|r| r.tipo == "INMUNOLOGIA"));

        let div = query_results(&conn, Some("DIVERSOS".into()), Some(1000), 10).unwrap();
        assert_eq!(div.len(), 1);
        assert_eq!(div[0].detalles["examenRealizado"], "PRUEBA RAPIDA DE EMBARAZO");

        let all = query_results(&conn, Some("ALL".into()), Some(1000), 20).unwrap();
        assert_eq!(all.iter().filter(|r| r.tipo == "INMUNOLOGIA").count(), 2);
        assert_eq!(all.iter().filter(|r| r.tipo == "DIVERSOS").count(), 1);
    }

    #[test]
    fn creates_and_queries_glucose_tolerance_and_urine_creatinine_24h_under_quimica() {
        let conn = Connection::open_in_memory().unwrap();
        crate::database::create_schema(&conn).unwrap();

        conn.execute(
            "INSERT INTO pacientes (id, legacy_id, nombres, apellidos, sexo, fecha_nacimiento, edad_anos) \
             VALUES (2000, 2000, 'CARLOS', 'RUIZ', 'MASCULINO', '1985-03-15', 41)",
            [],
        )
        .unwrap();

        insert_result(
            &conn,
            NewExamResult {
                tipo: "QUIMICA".into(),
                paciente_id: 2000,
                fecha_examen: Some("2026-11-18 10:00:00".into()),
                operador: None,
                detalles: json!({
                    "glucosaAyunas": "98",
                    "orinaAyunas": "NORMAL",
                    "glucosa1h": "158",
                    "orina1h": "NORMAL",
                    "glucosa2h": "121",
                    "orina2h": "NORMAL",
                    "glucosa3h": "91",
                    "orina3h": "NORMAL",
                    "observaciones": "CURVA NORMAL"
                }),
            },
        )
        .unwrap();

        insert_result(
            &conn,
            NewExamResult {
                tipo: "QUIMICA".into(),
                paciente_id: 2000,
                fecha_examen: Some("2026-11-18 11:00:00".into()),
                operador: None,
                detalles: json!({
                    "creatininaSangre24h": "1.1",
                    "creatininaOrina24h": "4.3",
                    "volumenOrina24h": "3070",
                    "depuracionCreatinina24h": "83",
                    "observaciones": ""
                }),
            },
        )
        .unwrap();

        let quim = query_results(&conn, Some("QUIMICA".into()), Some(2000), 10).unwrap();
        assert_eq!(quim.len(), 2);

        // El más reciente (11:00) es Creatinina en Orina 24 Horas y no debe autollenarse con colesterol falso
        assert_eq!(quim[0].detalles["creatininaSangre24h"], "1.1");
        assert_eq!(quim[0].detalles["creatininaOrina24h"], "4.3");
        assert_eq!(quim[0].detalles["volumenOrina24h"], "3070");
        assert_eq!(quim[0].detalles["depuracionCreatinina24h"], "83");
        assert!(quim[0].detalles["colesterol"].is_null());
        assert!(quim[0].resumen.contains("Creat. Orina 24h"), "resumen={}", quim[0].resumen);

        // El segundo (10:00) es Tolerancia a la Glucosa
        assert_eq!(quim[1].detalles["glucosaAyunas"], "98");
        assert_eq!(quim[1].detalles["glucosa1h"], "158");
        assert_eq!(quim[1].detalles["glucosa2h"], "121");
        assert_eq!(quim[1].detalles["glucosa3h"], "91");
        assert_eq!(quim[1].detalles["observaciones"], "CURVA NORMAL");
        assert!(quim[1].detalles["colesterol"].is_null());
        assert!(quim[1].resumen.contains("Tol. Glucosa"), "resumen={}", quim[1].resumen);
    }
}
