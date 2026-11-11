// Shared data types between Rust backend and TypeScript frontend
// These structs are used in Tauri command payloads and must implement
// Serialize/Deserialize for JSON communication.

use serde::{Deserialize, Serialize};
use chrono::{NaiveDate, NaiveDateTime};

/// Patient entity (already used in previous steps)
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Patient {
    pub id: i64,
    pub first_name: String,
    pub last_name: String,
    pub birth_date: Option<NaiveDate>,
    pub gender: Option<String>,
    pub address: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    // add more fields as needed
}

/// NewPatient payload for creation (id is omitted)
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct NewPatient {
    pub first_name: String,
    pub last_name: String,
    pub birth_date: Option<NaiveDate>,
    pub gender: Option<String>,
    pub address: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
}

impl From<NewPatient> for Patient {
    fn from(new: NewPatient) -> Self {
        Patient {
            id: 0, // placeholder; DB will assign
            first_name: new.first_name,
            last_name: new.last_name,
            birth_date: new.birth_date,
            gender: new.gender,
            address: new.address,
            phone: new.phone,
            email: new.email,
        }
    }
}

/// User entity – represents login credentials and role
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct User {
    pub id: i64,
    pub username: String,
    pub password_hash: String,
    pub role: String,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct NewUser {
    pub username: String,
    pub password: String, // plaintext; will be hashed by the service
    pub role: String,
}

/// Doctor entity
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Doctor {
    pub id: i64,
    pub first_name: String,
    pub last_name: String,
    pub specialty: Option<String>,
    pub license_number: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct NewDoctor {
    pub first_name: String,
    pub last_name: String,
    pub specialty: Option<String>,
    pub license_number: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
}

/// Examination (catalog of exams) entity
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Exam {
    pub id: i64,
    pub code: String,
    pub name: String,
    pub description: Option<String>,
    pub fee: Option<f64>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct NewExam {
    pub code: String,
    pub name: String,
    pub description: Option<String>,
    pub fee: Option<f64>,
}

/// Result entity – a performed exam linked to patient and doctor
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ExamResult {
    pub id: i64,
    pub patient_id: i64,
    pub doctor_id: i64,
    pub exam_id: i64,
    pub performed_at: NaiveDateTime,
    pub result_data: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct NewExamResult {
    pub patient_id: i64,
    pub doctor_id: i64,
    pub exam_id: i64,
    pub performed_at: NaiveDateTime,
    pub result_data: Option<String>,
    pub notes: Option<String>,
}

/// Report entity – represents a printable report for a result
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Report {
    pub id: i64,
    pub result_id: i64,
    pub generated_at: NaiveDateTime,
    pub pdf_path: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct NewReport {
    pub result_id: i64,
    pub pdf_path: String,
}

/// Settings / Clinic information
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ClinicSettings {
    pub id: i64,
    pub name: String,
    pub address: String,
    pub phone: String,
    pub email: String,
    pub logo_path: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct NewClinicSettings {
    pub name: String,
    pub address: String,
    pub phone: String,
    pub email: String,
    pub logo_path: Option<String>,
}

// Helper conversions (if needed) can be added later.
