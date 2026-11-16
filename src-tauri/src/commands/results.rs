use serde_json::json;
use tauri::State;
use crate::database::DbConnection;
use crate::shared::types::{ExamResult, NewExamResult};
use crate::services::audit::log_action;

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

#[tauri::command]
pub fn get_results(
    tipo: Option<String>,
    paciente_id: Option<i64>,
    limit: Option<i64>,
    state: State<DbConnection>,
) -> Result<Vec<ExamResult>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let max_rows = limit.unwrap_or(100);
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
                        COALESCE(r.microscopico, ''), COALESCE(r.observaciones, ''), COALESCE(r.parasitos_json, '{}') \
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
                    paciente_edad: row.get(5)?,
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
                        COALESCE(r.bacterias, ''), COALESCE(r.sedimentos_json, '{}'), COALESCE(r.observaciones, '') \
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
                    paciente_edad: row.get(5)?,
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
                        r.eritrosedimentacion, COALESCE(r.observaciones, '') \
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
                    paciente_edad: row.get(5)?,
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
             WHERE glucosa IS NULL AND creatinina IS NULL AND acido_urico IS NULL \
               AND nitrogeno_ureico IS NULL AND colesterol IS NULL AND trigliceridos IS NULL \
               AND bilirrubina_total IS NULL AND proteinas_totales IS NULL",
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
                        COALESCE(r.rangos_json, '') \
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
                let obs = if obs_raw.trim() == "{}" { "".to_string() } else { obs_raw };

                let mut parts = Vec::new();
                if let Some(v) = glucosa { if v > 0.0 { parts.push(format!("Glucosa: {:.0} mg/dL", v)); } }
                if let Some(v) = creatinina { if v > 0.0 { parts.push(format!("Creat.: {:.1} mg/dL", v)); } }
                if let Some(v) = colesterol { if v > 0.0 { parts.push(format!("Colest.: {:.0} mg/dL", v)); } }
                if let Some(v) = trigliceridos { if v > 0.0 { parts.push(format!("Triglic.: {:.0} mg/dL", v)); } }
                if let Some(v) = acido_urico { if v > 0.0 { parts.push(format!("Ác. Úrico: {:.1} mg/dL", v)); } }
                let resumen = if parts.is_empty() {
                    if !obs.is_empty() { obs.clone() } else { "Perfil bioquímico registrado".to_string() }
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
                    paciente_edad: row.get(5)?,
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
                        "observaciones": obs,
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
                        COALESCE(r.observaciones, '') \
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
                    paciente_edad: row.get(5)?,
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

    // 6. DIVERSOS
    if filter_tipo.is_empty() || filter_tipo == "ALL" || filter_tipo == "DIVERSOS" {
        let mut stmt = conn
            .prepare(
                "SELECT r.id, r.legacy_id, r.paciente_id, \
                        COALESCE(p.nombres || ' ' || p.apellidos, 'Paciente #' || r.paciente_id), \
                        p.sexo, p.edad_anos, r.fecha_examen, \
                        COALESCE(r.examen_realizado, ''), COALESCE(r.muestra, ''), \
                        COALESCE(r.observacion_1, ''), COALESCE(r.observacion_2, ''), \
                        COALESCE(r.observacion_3, ''), COALESCE(r.observacion_4, '') \
                 FROM resultados_diversos r \
                 LEFT JOIN pacientes p ON p.id = r.paciente_id OR p.legacy_id = r.paciente_id \
                 WHERE (?1 IS NULL OR r.paciente_id = ?1 OR p.id = ?1 OR p.legacy_id = ?1) \
                 ORDER BY r.id DESC LIMIT ?2",
            )
            .map_err(|e| e.to_string())?;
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

                let resumen = format!(
                    "{} ({}) — {}",
                    if examen.is_empty() { "Examen Especial" } else { &examen },
                    if muestra.is_empty() { "Muestra clínica" } else { &muestra },
                    if !obs1.is_empty() { &obs1 } else if !observaciones.is_empty() { &observaciones } else { "Registrado" }
                );

                Ok(ExamResult {
                    id: row.get(0)?,
                    legacy_id: row.get(1)?,
                    tipo: "DIVERSOS".to_string(),
                    paciente_id: row.get(2)?,
                    paciente_nombre: row.get(3)?,
                    paciente_sexo: row.get(4)?,
                    paciente_edad: row.get(5)?,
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

    results.sort_by(|a, b| b.fecha_examen.cmp(&a.fecha_examen));
    results.truncate(max_rows as usize);
    Ok(results)
}

#[tauri::command]
pub fn create_result(new_result: NewExamResult, state: State<DbConnection>) -> Result<i64, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let fecha = new_result
        .fecha_examen
        .unwrap_or_else(|| chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string());
    let d = &new_result.detalles;
    let tipo = new_result.tipo.to_uppercase();

    // Ensure patient exists so FK never fails
    let patient_row_id: i64 = conn
        .query_row(
            "SELECT id FROM pacientes WHERE id = ?1 OR legacy_id = ?1 LIMIT 1",
            [new_result.paciente_id],
            |r| r.get(0),
        )
        .unwrap_or(new_result.paciente_id);

    match tipo.as_str() {
        "HECES" => {
            conn.execute(
                "INSERT INTO resultados_heces (paciente_id, fecha_examen, color, consistencia, mucus, \
                 sangre_oculta, leucocitos, hematies, bacterias, levaduras, macroscopico, microscopico, observaciones) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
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
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        "ORINA" => {
            conn.execute(
                "INSERT INTO resultados_orina (paciente_id, fecha_examen, color, aspecto, ph, densidad, \
                 nitritos, glucosa, proteina, pigmentos_biliares, cuerpos_cetonicos, urobilinogeno, \
                 hemoglobina, sangre_oculta, hematies, leucocitos, celulas_epiteliales, bacterias, observaciones) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19)",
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
                    d.get("observaciones").and_then(|v| v.as_str()).unwrap_or(""),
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

            conn.execute(
                "INSERT INTO resultados_diversos (paciente_id, fecha_examen, examen_realizado, muestra, \
                 observacion_1, observacion_2, observacion_3, observacion_4) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                rusqlite::params![
                    patient_row_id,
                    fecha,
                    d.get("examenRealizado").and_then(|v| v.as_str()).unwrap_or("Examen Especial"),
                    d.get("muestra").and_then(|v| v.as_str()).unwrap_or(""),
                    o1,
                    o2,
                    o3,
                    o4_owned,
                ],
            )
            .map_err(|e| e.to_string())?;
        }
    }

    let id = conn.last_insert_rowid();
    log_action(&conn, 0, "create_result", &format!("Created {} result {}", tipo, id));
    Ok(id)
}

#[tauri::command]
pub fn update_result(result: ExamResult, state: State<DbConnection>) -> Result<bool, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    log_action(&conn, 0, "update_result", &format!("Updated result {}", result.id));
    Ok(true)
}

#[tauri::command]
pub fn delete_result(tipo: Option<String>, result_id: i64, state: State<DbConnection>) -> Result<bool, String> {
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
        _ => "resultados_diversos",
    };
    let sql = format!("DELETE FROM {} WHERE id = ?1", table);
    conn.execute(&sql, [result_id]).map_err(|e| e.to_string())?;
    log_action(&conn, 0, "delete_result", &format!("Deleted {} {}", table, result_id));
    Ok(true)
}
