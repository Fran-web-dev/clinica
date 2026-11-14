use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct User {
    pub id: i64,
    pub legacy_id: Option<i64>,
    pub username: String,
    pub rol_id: i64,
    pub rol_nombre: String,
    pub estado: String,
    pub created_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct NewUser {
    pub username: String,
    pub password: String,
    pub rol_id: Option<i64>,
    pub role: Option<String>,
    pub estado: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct UpdateUserPayload {
    pub id: i64,
    pub username: String,
    pub password: Option<String>,
    pub rol_id: i64,
    pub estado: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Doctor {
    pub id: i64,
    pub legacy_id: Option<i64>,
    pub nombres: String,
    pub apellidos: String,
    pub sexo: Option<String>,
    pub consultorio: Option<String>,
    pub direccion: Option<String>,
    pub telefono_consultorio: Option<String>,
    pub telefono_secundario: Option<String>,
    pub telefono_movil: Option<String>,
    pub estado: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct NewDoctor {
    pub nombres: String,
    pub apellidos: String,
    pub sexo: Option<String>,
    pub consultorio: Option<String>,
    pub direccion: Option<String>,
    pub telefono_consultorio: Option<String>,
    pub telefono_secundario: Option<String>,
    pub telefono_movil: Option<String>,
    pub estado: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Exam {
    pub id: i64,
    pub legacy_id: Option<i64>,
    pub nombre: String,
    pub categoria: Option<String>,
    pub activo: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct NewExam {
    pub nombre: String,
    pub categoria: Option<String>,
    pub activo: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct LabOrder {
    pub id: i64,
    pub legacy_id: Option<i64>,
    pub paciente_id: i64,
    pub paciente_nombre: String,
    pub medico_id: Option<i64>,
    pub medico_nombre: Option<String>,
    pub usuario_id: Option<i64>,
    pub fecha_orden: String,
    pub validada: bool,
    pub fecha_validacion: Option<String>,
    pub observaciones: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct NewLabOrder {
    pub paciente_id: i64,
    pub medico_id: Option<i64>,
    pub usuario_id: Option<i64>,
    pub observaciones: Option<String>,
    pub validada: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ExamResult {
    pub id: i64,
    pub legacy_id: Option<i64>,
    pub tipo: String,
    pub paciente_id: i64,
    pub paciente_nombre: String,
    pub paciente_sexo: Option<String>,
    pub paciente_edad: Option<i64>,
    pub fecha_examen: String,
    pub operador: Option<String>,
    pub resumen: String,
    pub detalles: serde_json::Value,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct NewExamResult {
    pub tipo: String,
    pub paciente_id: i64,
    pub fecha_examen: Option<String>,
    pub operador: Option<String>,
    pub detalles: serde_json::Value,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ClinicSettings {
    pub id: i64,
    pub nombre: String,
    pub direccion: String,
    pub cod_regente: i64,
    pub nombre_regente: String,
    pub telefono: String,
    pub fax: String,
    pub ruta_logo: String,
}
