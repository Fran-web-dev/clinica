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

         INSERT OR IGNORE INTO clinica_info (id, nombre, direccion, cod_regente, nombre_regente, telefono, fax, ruta_logo)
         VALUES (
             1,
             'LABORATORIO CLINICO MARIA AUXILIADORA - SALESIANOS',
             '3a. Avenida Norte y Pasaje Don Rúa, San Salvador',
             1173,
             'Lic. Margarita Lara Posada',
             '2526-9734',
             '',
             'C:\\APLIOCON\\IMAGENES\\MARIA09.JPG'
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

         INSERT OR IGNORE INTO usuarios (legacy_id, username, rol_id, password_hash, estado) VALUES
         (1, 'prueba', 1, 'prueba', 'A'),
         (2, 'david', 2, 'david', 'A'),
         (3, 'edgardo', 3, 'edgardo', 'A'),
         (4, 'joel', 1, 'joel', 'D'),
         (5, 'doris', 2, 'doris', 'A'),
         (6, 'kourosh', 1, 'itram', 'A'),
         (7, 'jessica', 1, 'ivonne', 'A'),
         (99, 'admin', 1, 'admin123', 'A');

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

         INSERT OR IGNORE INTO medicos (id, legacy_id, nombres, apellidos, sexo, consultorio, estado) VALUES
         (7000, 7000, 'MARGARITA', 'DIAZ DE MENDOZA', 'FEMENINO', 'Medicina General', 'A'),
         (7001, 7001, 'NYREE WENDALYN', 'GUERRERO', 'FEMENINO', 'Medicina General', 'A'),
         (7002, 7002, 'ROLANDO', 'RAMIREZ RIVERA', 'MASCULINO', 'Medicina Interna', 'A'),
         (7003, 7003, 'DEBORA', 'LINQUI', 'FEMENINO', 'Pediatría', 'A'),
         (7004, 7004, 'CAÑAS', 'GINA', 'FEMENINO', 'Ginecología', 'A'),
         (7005, 7005, 'MANCIA', 'GLORIA DEL CARMEN', 'FEMENINO', 'Dermatología', 'A');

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

         INSERT OR IGNORE INTO cat_examenes (id, legacy_id, nombre, categoria, activo) VALUES
         (1, 1, 'Examen General de Heces', 'Coprología', 1),
         (2, 2, 'Examen General de Orina', 'Urianálisis', 1),
         (3, 3, 'Hematología Completa', 'Hematología', 1),
         (4, 4, 'Exámenes Diversos', 'Especiales', 1),
         (5, 5, 'Química Sanguínea', 'Bioquímica', 1),
         (6, 6, 'Bacteriología y Cultivos', 'Microbiología', 1),
         (7, 7, 'Células L. E.', 'Inmunología', 1),
         (8, 8, 'Eritrosedimentación (VSG)', 'Hematología', 1),
         (9, 9, 'Frotis de Sangre Periférica', 'Hematología', 1),
         (10, 10, 'Hematócrito y Hemoglobina', 'Hematología', 1),
         (11, 11, 'Hemograma Completo', 'Hematología', 1),
         (12, 12, 'Leucograma', 'Hematología', 1),
         (13, 13, 'Gota Gruesa / Plasmodium', 'Parasitología', 1),
         (14, 14, 'Recuento de Reticulocitos', 'Hematología', 1),
         (15, 15, 'Recuento de Plaquetas', 'Hematología', 1),
         (16, 16, 'Tiempo de Sangramiento', 'Coagulación', 1),
         (17, 17, 'Tiempo de Coagulación', 'Coagulación', 1),
         (18, 18, 'Tiempo de Protrombina (TP)', 'Coagulación', 1),
         (19, 19, 'Tiempo de Tromboplastina (TPT)', 'Coagulación', 1),
         (20, 20, 'Eosinófilos en Sangre', 'Hematología', 1),
         (21, 21, 'Eosinófilos en Secreción Nasal', 'Citología', 1);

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

    // Si aún no hay pacientes cargados, importar automáticamente desde Proyecto/*.dbf
    let patient_count: i64 = conn
        .query_row("SELECT count(*) FROM pacientes", [], |r| r.get(0))
        .unwrap_or(0);

    if patient_count < 5 {
        if let Ok(msg) = crate::commands::migration::seed_from_dbf(&conn, 300) {
            println!("{}", msg);
        }
    }

    // Corregir fechas de nacimiento históricas de FoxPro donde FECHA_NACI se guardó igual a la fecha de inscripción
    let _ = conn.execute_batch(
        "UPDATE pacientes
         SET fecha_nacimiento = printf(
             '%04d-%s',
             CAST(substr(COALESCE(created_at, '2026-11-10'), 1, 4) AS INTEGER) - edad_anos,
             substr(COALESCE(fecha_nacimiento, COALESCE(created_at, '2026-11-10')), 6, 5)
         )
         WHERE edad_anos IS NOT NULL
           AND edad_anos > 0
           AND (
             fecha_nacimiento IS NULL
             OR length(fecha_nacimiento) < 10
             OR ABS((CAST(substr(COALESCE(created_at, '2026-11-10'), 1, 4) AS INTEGER) - CAST(substr(fecha_nacimiento, 1, 4) AS INTEGER)) - edad_anos) > 1
           );"
    );

    // Asegurar al menos órdenes iniciales de muestra si la tabla ordenes está vacía
    let order_count: i64 = conn
        .query_row("SELECT count(*) FROM ordenes", [], |r| r.get(0))
        .unwrap_or(0);
    if order_count == 0 {
        let _ = conn.execute_batch(
            "PRAGMA foreign_keys = OFF;
             INSERT OR IGNORE INTO ordenes (id, legacy_id, paciente_id, medico_id, usuario_id, fecha_orden, validada, observaciones) VALUES
             (1, 1, 70937, 7000, 1, '2026-11-10 08:20:00', 1, 'Examen General de Heces y Orina'),
             (2, 2, 70936, 7002, 5, '2026-11-10 09:15:00', 1, 'Perfil Bioquímico Completo y Hematología'),
             (3, 3, 70921, 7001, 5, '2026-11-11 10:00:00', 0, 'Urianálisis y Urocultivo');
             PRAGMA foreign_keys = ON;"
        );
    }

    Ok(())
}
