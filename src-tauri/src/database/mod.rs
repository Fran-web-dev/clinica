use rusqlite::{Connection, Result};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

pub struct DbConnection {
    pub path: PathBuf,
    pub conn: Mutex<Connection>,
}

impl DbConnection {
    pub fn new(path: PathBuf) -> Self {
        let conn = Connection::open(&path).expect("No se pudo conectar a la base de datos SQLite");
        conn.execute_batch(
            "PRAGMA foreign_keys = ON;
             PRAGMA journal_mode = WAL;
             PRAGMA synchronous = NORMAL;"
        ).expect("Error configurando PRAGMAS en SQLite");
        Self {
            path,
            conn: Mutex::new(conn),
        }
    }
}

pub fn init_database(path: &Path) -> Result<()> {
    let conn = Connection::open(path)?;
    conn.execute_batch(
        "PRAGMA foreign_keys = ON;
         PRAGMA journal_mode = WAL;
         
         -- Tabla de versiones de migración
         CREATE TABLE IF NOT EXISTS _schema_migrations (
             version INTEGER PRIMARY KEY,
             applied_at TEXT DEFAULT CURRENT_TIMESTAMP
         );

         -- Tabla de información de la clínica
         CREATE TABLE IF NOT EXISTS clinica_info (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             nombre TEXT NOT NULL,
             direccion TEXT NOT NULL,
             cod_regente INTEGER NOT NULL,
             nombre_regente TEXT NOT NULL,
             telefono TEXT,
             fax TEXT,
             ruta_logo TEXT,
             updated_at TEXT DEFAULT CURRENT_TIMESTAMP
         );

         -- Tabla de roles
         CREATE TABLE IF NOT EXISTS roles (
             id INTEGER PRIMARY KEY,
             nombre TEXT UNIQUE NOT NULL,
             descripcion TEXT
         );

         INSERT OR IGNORE INTO roles (id, nombre, descripcion) VALUES 
         (1, 'Administrador', 'Control total administrativo, catálogos y mantenimiento'),
         (2, 'Bioquímico / Laboratorista', 'Registro y validación de exámenes clínicos'),
         (3, 'Asistente / Digitador', 'Registro de pacientes y consulta de expedientes');

         -- Tabla de usuarios
         CREATE TABLE IF NOT EXISTS usuarios (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             legacy_id INTEGER UNIQUE,
             username TEXT UNIQUE NOT NULL,
             rol_id INTEGER NOT NULL REFERENCES roles(id),
             password_hash TEXT NOT NULL,
             estado TEXT NOT NULL DEFAULT 'A' CHECK(estado IN ('A', 'D')),
             created_at TEXT DEFAULT CURRENT_TIMESTAMP
         );

         -- Tabla de médicos
         CREATE TABLE IF NOT EXISTS medicos (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             legacy_id INTEGER UNIQUE,
             nombres TEXT NOT NULL,
             apellidos TEXT NOT NULL,
             sexo TEXT,
             consultorio TEXT,
             direccion TEXT,
             telefono_consultorio TEXT,
             telefono_secundario TEXT,
             telefono_movil TEXT,
             estado TEXT DEFAULT 'A',
             created_at TEXT DEFAULT CURRENT_TIMESTAMP
         );

         -- Tabla de pacientes
         CREATE TABLE IF NOT EXISTS pacientes (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             legacy_id INTEGER UNIQUE,
             nombres TEXT NOT NULL,
             apellidos TEXT NOT NULL,
             sexo TEXT NOT NULL,
             fecha_nacimiento TEXT,
             edad_anos INTEGER,
             edad_meses INTEGER,
             medico_id INTEGER REFERENCES medicos(id),
             direccion TEXT,
             telefono TEXT,
             observaciones TEXT,
             created_at TEXT DEFAULT CURRENT_TIMESTAMP
         );

         CREATE INDEX IF NOT EXISTS idx_pacientes_apellidos ON pacientes(apellidos, nombres);
         CREATE INDEX IF NOT EXISTS idx_pacientes_legacy ON pacientes(legacy_id);

         -- Catálogo de exámenes
         CREATE TABLE IF NOT EXISTS cat_examenes (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             legacy_id INTEGER UNIQUE,
             nombre TEXT NOT NULL,
             categoria TEXT,
             activo BOOLEAN DEFAULT 1
         );

         -- Órdenes médicas
         CREATE TABLE IF NOT EXISTS ordenes (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             legacy_id INTEGER UNIQUE,
             paciente_id INTEGER NOT NULL REFERENCES pacientes(id),
             medico_id INTEGER REFERENCES medicos(id),
             usuario_id INTEGER REFERENCES usuarios(id),
             fecha_orden TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
             validada BOOLEAN DEFAULT 0,
             fecha_validacion TEXT,
             observaciones TEXT
         );

         -- Examen de heces
         CREATE TABLE IF NOT EXISTS resultados_heces (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             legacy_id INTEGER UNIQUE,
             paciente_id INTEGER NOT NULL REFERENCES pacientes(id),
             usuario_id INTEGER REFERENCES usuarios(id),
             fecha_examen TEXT NOT NULL,
             color TEXT,
             consistencia TEXT,
             mucus TEXT,
             sangre_oculta TEXT,
             leucocitos TEXT,
             hematies TEXT,
             bacterias TEXT,
             levaduras TEXT,
             macroscopico TEXT,
             microscopico TEXT,
             observaciones TEXT,
             parasitos_json TEXT,
             created_at TEXT DEFAULT CURRENT_TIMESTAMP
         );

         -- Examen de orina
         CREATE TABLE IF NOT EXISTS resultados_orina (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             legacy_id INTEGER UNIQUE,
             paciente_id INTEGER NOT NULL REFERENCES pacientes(id),
             usuario_id INTEGER REFERENCES usuarios(id),
             fecha_examen TEXT NOT NULL,
             color TEXT,
             aspecto TEXT,
             ph REAL,
             densidad INTEGER,
             nitritos TEXT,
             glucosa TEXT,
             proteina TEXT,
             pigmentos_biliares TEXT,
             cuerpos_cetonicos TEXT,
             urobilinogeno TEXT,
             hemoglobina TEXT,
             sangre_oculta TEXT,
             hematies TEXT,
             leucocitos TEXT,
             celulas_epiteliales TEXT,
             bacterias TEXT,
             sedimentos_json TEXT,
             observaciones TEXT,
             created_at TEXT DEFAULT CURRENT_TIMESTAMP
         );

         -- Examen de hematología
         CREATE TABLE IF NOT EXISTS resultados_hematologia (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             legacy_id INTEGER UNIQUE,
             paciente_id INTEGER NOT NULL REFERENCES pacientes(id),
             usuario_id INTEGER REFERENCES usuarios(id),
             fecha_examen TEXT NOT NULL,
             globulos_rojos INTEGER,
             hemoglobina REAL,
             hematocrito INTEGER,
             vcm REAL,
             gbcm REAL,
             chbcm REAL,
             globulos_blancos REAL,
             neutrofilos_banda REAL,
             neutrofilos_segmentados REAL,
             linfocitos REAL,
             eosinofilos REAL,
             basofilos REAL,
             monocitos REAL,
             reticulocitos REAL,
             plaquetas INTEGER,
             eritrosedimentacion INTEGER,
             observaciones TEXT,
             created_at TEXT DEFAULT CURRENT_TIMESTAMP
         );

         -- Examen de química sanguínea
         CREATE TABLE IF NOT EXISTS resultados_quimica (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             legacy_id INTEGER UNIQUE,
             paciente_id INTEGER NOT NULL REFERENCES pacientes(id),
             usuario_id INTEGER REFERENCES usuarios(id),
             fecha_examen TEXT NOT NULL,
             glucosa REAL,
             glucosa_pp REAL,
             glucosa_tamizaje REAL,
             creatinina REAL,
             acido_urico REAL,
             nitrogeno_ureico REAL,
             urea REAL,
             colesterol REAL,
             trigliceridos REAL,
             colesterol_hdl REAL,
             colesterol_ldl REAL,
             got REAL,
             gpt REAL,
             bilirrubina_total REAL,
             bilirrubina_directa REAL,
             bilirrubina_indirecta REAL,
             proteinas_totales REAL,
             albumina REAL,
             globulina REAL,
             relacion_ag REAL,
             calcio REAL,
             fosforo REAL,
             magnesio REAL,
             sodio REAL,
             potasio REAL,
             cloro REAL,
             lipasa REAL,
             amilasa REAL,
             fosfatasa_alcalina REAL,
             fosfatasa_acida REAL,
             deshidrogenasa REAL,
             hierro_serico REAL,
             porcentaje_saturacion REAL,
             rangos_json TEXT,
             created_at TEXT DEFAULT CURRENT_TIMESTAMP
         );

         -- Examen de bacteriología
         CREATE TABLE IF NOT EXISTS resultados_bacteriologia (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             legacy_id INTEGER UNIQUE,
             paciente_id INTEGER NOT NULL REFERENCES pacientes(id),
             usuario_id INTEGER REFERENCES usuarios(id),
             fecha_examen TEXT NOT NULL,
             muestra TEXT,
             tipo_cultivo TEXT,
             bacteria_aislada TEXT,
             recuento_colonias TEXT,
             observaciones TEXT,
             created_at TEXT DEFAULT CURRENT_TIMESTAMP
         );

         CREATE TABLE IF NOT EXISTS antibiograma_detalle (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             bacteriologia_id INTEGER NOT NULL REFERENCES resultados_bacteriologia(id) ON DELETE CASCADE,
             antibiotico TEXT NOT NULL,
             interpretacion TEXT NOT NULL
         );

         -- Exámenes diversos
         CREATE TABLE IF NOT EXISTS resultados_diversos (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             legacy_id INTEGER UNIQUE,
             paciente_id INTEGER NOT NULL REFERENCES pacientes(id),
             usuario_id INTEGER REFERENCES usuarios(id),
             fecha_examen TEXT NOT NULL,
             examen_realizado TEXT NOT NULL,
             muestra TEXT,
             observacion_1 TEXT,
             observacion_2 TEXT,
             observacion_3 TEXT,
             observacion_4 TEXT,
             created_at TEXT DEFAULT CURRENT_TIMESTAMP
         );"
    )?;

    Ok(())
}
