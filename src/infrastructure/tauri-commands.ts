import { invoke } from '@tauri-apps/api/core';
import type {
  UserSession,
  User,
  NewUser,
  UpdateUserPayload,
  Patient,
  Doctor,
  NewDoctor,
  Exam,
  NewExam,
  LabOrder,
  NewLabOrder,
  ExamResult,
  NewExamResult,
  ClinicSettings,
  DashboardStats,
} from '../shared/types';
import { calculateAgeFromBirthdate } from '../shared/utils/formatters';

function isTauriEnv(): boolean {
  return typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);
}

// Datos iniciales reales (FoxPro) para respaldo en navegador web cuando se abre fuera de Tauri
const FALLBACK_USERS: Array<User & { password: string }> = [
  { id: 1, legacyId: 1, username: 'prueba', rolId: 1, rolNombre: 'Administrador', estado: 'A', password: 'prueba', createdAt: '2026-11-01' },
  { id: 2, legacyId: 2, username: 'david', rolId: 2, rolNombre: 'Bioquímico / Laboratorista', estado: 'A', password: 'david', createdAt: '2026-11-01' },
  { id: 3, legacyId: 3, username: 'edgardo', rolId: 3, rolNombre: 'Asistente / Digitador', estado: 'A', password: 'edgardo', createdAt: '2026-11-01' },
  { id: 4, legacyId: 4, username: 'joel', rolId: 1, rolNombre: 'Administrador', estado: 'D', password: 'joel', createdAt: '2026-11-01' },
  { id: 5, legacyId: 5, username: 'doris', rolId: 2, rolNombre: 'Bioquímico / Laboratorista', estado: 'A', password: 'doris', createdAt: '2026-11-01' },
  { id: 6, legacyId: 6, username: 'kourosh', rolId: 1, rolNombre: 'Administrador', estado: 'A', password: 'itram', createdAt: '2026-11-01' },
  { id: 7, legacyId: 7, username: 'jessica', rolId: 1, rolNombre: 'Administrador', estado: 'A', password: 'ivonne', createdAt: '2026-11-01' },
  { id: 8, legacyId: 99, username: 'admin', rolId: 1, rolNombre: 'Administrador', estado: 'A', password: 'admin123', createdAt: '2026-11-01' },
];

const FALLBACK_DOCTORS: Doctor[] = [
  { id: 7000, legacyId: 7000, nombres: 'MARGARITA', apellidos: 'DIAZ DE MENDOZA', sexo: 'FEMENINO', consultorio: 'Medicina General', estado: 'A' },
  { id: 7001, legacyId: 7001, nombres: 'NYREE WENDALYN', apellidos: 'GUERRERO', sexo: 'FEMENINO', consultorio: 'Medicina General', estado: 'A' },
  { id: 7002, legacyId: 7002, nombres: 'ROLANDO', apellidos: 'RAMIREZ RIVERA', sexo: 'MASCULINO', consultorio: 'Medicina Interna', estado: 'A' },
  { id: 7003, legacyId: 7003, nombres: 'DEBORA', apellidos: 'LINQUI', sexo: 'FEMENINO', consultorio: 'Pediatría', estado: 'A' },
  { id: 7004, legacyId: 7004, nombres: 'CAÑAS', apellidos: 'GINA', sexo: 'FEMENINO', consultorio: 'Ginecología', estado: 'A' },
  { id: 7005, legacyId: 7005, nombres: 'MANCIA', apellidos: 'GLORIA DEL CARMEN', sexo: 'FEMENINO', consultorio: 'Dermatología', estado: 'A' },
];

const FALLBACK_PATIENTS: Patient[] = [
  { id: 70937, legacyId: 70937, nombres: 'MERCEDES', apellidos: 'HERNANDEZ', sexo: 'FEMENINO', fechaNacimiento: '1953-11-10', edadAnos: 73, edadMeses: 0, medicoId: 7000, direccion: 'San Salvador', telefono: '2225-1020', observaciones: 'Control general', createdAt: '2026-11-10 08:15:27' },
  { id: 70936, legacyId: 70936, nombres: 'MARIA CELIA', apellidos: 'GERMAN CHAVEZ', sexo: 'FEMENINO', fechaNacimiento: '1936-11-10', edadAnos: 90, edadMeses: 0, medicoId: 7002, direccion: 'Barrio Don Rúa, San Salvador', telefono: '2226-4412', observaciones: 'Perfil bioquímico y hematología', createdAt: '2026-11-10 08:00:54' },
  { id: 70921, legacyId: 70921, nombres: 'ROSA ELENA', apellidos: 'MARTINEZ RENDEROS', sexo: 'FEMENINO', fechaNacimiento: '1978-05-14', edadAnos: 48, edadMeses: 6, medicoId: 7001, direccion: 'Mejicanos, San Salvador', telefono: '7845-1120', observaciones: 'Examen general de orina', createdAt: '2026-11-09 10:50:00' },
  { id: 70920, legacyId: 70920, nombres: 'CARLOS ERNESTO', apellidos: 'MENDOZA', sexo: 'MASCULINO', fechaNacimiento: '1965-03-22', edadAnos: 61, edadMeses: 7, medicoId: 7002, direccion: 'Soyapango', telefono: '7122-9980', observaciones: 'Urianálisis y química', createdAt: '2026-11-09 09:20:00' },
  { id: 70916, legacyId: 70916, nombres: 'ANA GLORIA', apellidos: 'RAMOS DE PEREZ', sexo: 'FEMENINO', fechaNacimiento: '1970-08-19', edadAnos: 56, edadMeses: 2, medicoId: 7003, direccion: 'Ciudad Delgado', telefono: '2276-3310', observaciones: 'Proteínas en orina 24h', createdAt: '2026-11-09 08:45:00' },
  { id: 70915, legacyId: 70915, nombres: 'JOSE ROBERTO', apellidos: 'CASTRO FLORES', sexo: 'MASCULINO', fechaNacimiento: '1988-01-12', edadAnos: 38, edadMeses: 10, medicoId: 7000, direccion: 'San Salvador', telefono: '7741-5023', observaciones: 'Coprología general', createdAt: '2026-11-09 08:30:00' },
];

const FALLBACK_EXAMS: Exam[] = [
  { id: 1, legacyId: 1, nombre: 'Examen General de Heces', categoria: 'Coprología', activo: true },
  { id: 2, legacyId: 2, nombre: 'Examen General de Orina', categoria: 'Urianálisis', activo: true },
  { id: 3, legacyId: 3, nombre: 'Hematología Completa', categoria: 'Hematología', activo: true },
  { id: 4, legacyId: 4, nombre: 'Exámenes Diversos', categoria: 'Especiales', activo: true },
  { id: 5, legacyId: 5, nombre: 'Química Sanguínea', categoria: 'Bioquímica', activo: true },
  { id: 6, legacyId: 6, nombre: 'Bacteriología y Cultivos', categoria: 'Microbiología', activo: true },
  { id: 7, legacyId: 7, nombre: 'Células L. E.', categoria: 'Inmunología', activo: true },
  { id: 8, legacyId: 8, nombre: 'Eritrosedimentación (VSG)', categoria: 'Hematología', activo: true },
  { id: 9, legacyId: 9, nombre: 'Frotis de Sangre Periférica', categoria: 'Hematología', activo: true },
  { id: 10, legacyId: 10, nombre: 'Hematócrito y Hemoglobina', categoria: 'Hematología', activo: true },
  { id: 11, legacyId: 11, nombre: 'Hemograma Completo', categoria: 'Hematología', activo: true },
  { id: 12, legacyId: 12, nombre: 'Leucograma', categoria: 'Hematología', activo: true },
  { id: 13, legacyId: 13, nombre: 'Gota Gruesa / Plasmodium', categoria: 'Parasitología', activo: true },
  { id: 14, legacyId: 14, nombre: 'Recuento de Reticulocitos', categoria: 'Hematología', activo: true },
  { id: 15, legacyId: 15, nombre: 'Recuento de Plaquetas', categoria: 'Hematología', activo: true },
  { id: 16, legacyId: 16, nombre: 'Tiempo de Sangramiento', categoria: 'Coagulación', activo: true },
  { id: 17, legacyId: 17, nombre: 'Tiempo de Coagulación', categoria: 'Coagulación', activo: true },
  { id: 18, legacyId: 18, nombre: 'Tiempo de Protrombina (TP)', categoria: 'Coagulación', activo: true },
  { id: 19, legacyId: 19, nombre: 'Tiempo de Tromboplastina (TPT)', categoria: 'Coagulación', activo: true },
  { id: 20, legacyId: 20, nombre: 'Eosinófilos en Sangre', categoria: 'Hematología', activo: true },
  { id: 21, legacyId: 21, nombre: 'Eosinófilos en Secreción Nasal', categoria: 'Citología', activo: true },
];

const FALLBACK_RESULTS: ExamResult[] = [
  {
    id: 58516,
    legacyId: 58516,
    tipo: 'DIVERSOS',
    pacienteId: 70937,
    pacienteNombre: 'MERCEDES HERNANDEZ',
    pacienteSexo: 'FEMENINO',
    pacienteEdad: 73,
    fechaExamen: '2026-11-10 10:45:59',
    operador: 'doris',
    resumen: 'DEPURACION DE CREATININA EN 24 HORAS (ORINA) — CREATININA EN SANGRE: 0.5 mg/dl',
    detalles: {
      examenRealizado: 'DEPURACION DE CREATININA EN 24 HORAS',
      muestra: 'ORINA',
      observaciones:
        'CREATININA EN SANGRE: 0.5 mg/dl\nVALOR NORMAL: 0.5-1.5 mg/dl\n\nCREATININA EN ORINA: 3.75 mg/dl\nVOLUMEN: 1,000 ml\n\nDEPURACION DE CREATININA EN 24 HORAS: 120 ml/min en 24 horas\nVALOR NORMAL: 66-146 ml/min en 24 horas',
    },
  },
  {
    id: 28479,
    legacyId: 28479,
    tipo: 'HECES',
    pacienteId: 70915,
    pacienteNombre: 'JOSE ROBERTO CASTRO FLORES',
    pacienteSexo: 'MASCULINO',
    pacienteEdad: 38,
    fechaExamen: '2026-11-09 09:00:07',
    operador: 'doris',
    resumen: 'Color: CAFE | Consist.: PASTOSA | Leuc.: 0-1 | Obs.: NO SE OBSERVAN PARASITOS',
    detalles: {
      color: 'CAFE',
      consistencia: 'PASTOSA',
      mucus: 'NEGATIVO',
      sangreOculta: 'NEGATIVO',
      leucocitos: '0-1',
      hematies: '0-1',
      bacterias: 'NO SE OBSERVAN',
      levaduras: 'NO SE OBSERVAN',
      macroscopico: 'MODERADOS',
      microscopico: 'MODERADOS',
      observaciones: 'NO SE OBSERVAN PARASITOS',
    },
  },
  {
    id: 45311,
    legacyId: 45311,
    tipo: 'ORINA',
    pacienteId: 70921,
    pacienteNombre: 'ROSA ELENA MARTINEZ RENDEROS',
    pacienteSexo: 'FEMENINO',
    pacienteEdad: 48,
    fechaExamen: '2026-11-09 10:55:55',
    operador: 'doris',
    resumen: 'Color: AMARILLO | Aspecto: LIMPIO | pH: 7.0 | Densidad: 1010 | Leuc.: 1-2',
    detalles: {
      color: 'AMARILLO',
      aspecto: 'LIMPIO',
      ph: 7.0,
      densidad: 1010,
      nitritos: 'NEGATIVO',
      glucosa: 'NORMAL',
      proteina: 'NEGATIVO',
      pigmentosBiliares: 'NEGATIVO',
      cuerposCetonicos: 'NEGATIVO',
      urobilinogeno: 'NORMAL',
      hemoglobina: 'NEGATIVO',
      sangreOculta: 'NEGATIVO',
      hematies: '0-1',
      leucocitos: '1-2',
      celulasEpiteliales: 'ESCASAS',
      bacterias: 'ESCASAS',
      observaciones: 'Muestra matutina normal',
    },
  },
  {
    id: 58513,
    legacyId: 58513,
    tipo: 'DIVERSOS',
    pacienteId: 70916,
    pacienteNombre: 'ANA GLORIA RAMOS DE PEREZ',
    pacienteSexo: 'FEMENINO',
    pacienteEdad: 56,
    fechaExamen: '2026-11-09 14:23:52',
    operador: 'doris',
    resumen: 'PROTEINAS EN ORINA DE 24 HORAS (ORINA) — PROTEINAS EN ORINA: 5.70 mg/dl',
    detalles: {
      examenRealizado: 'PROTEINAS EN ORINA DE 24 HORAS',
      muestra: 'ORINA',
      observaciones:
        'PROTEINAS EN ORINA: 5.70 mg/dl (VN: 0.00-12.0 mg/dl)\nVOLUMEN: 3,475 ml\nPROTEINAS EN ORINA DE 24 HORAS: 198.08 mg/24h (VN: 0.00-150.0 mg/24h)',
    },
  },
  {
    id: 11758,
    legacyId: 11758,
    tipo: 'QUIMICA',
    pacienteId: 70936,
    pacienteNombre: 'MARIA CELIA GERMAN CHAVEZ',
    pacienteSexo: 'FEMENINO',
    pacienteEdad: 90,
    fechaExamen: '2026-11-10 08:40:00',
    operador: 'doris',
    resumen: 'Glucosa: 94 mg/dL | Creat.: 0.9 mg/dL | Colest.: 182 mg/dL | Triglic.: 135 mg/dL',
    detalles: {
      glucosa: 94,
      creatinina: 0.9,
      acidoUrico: 4.8,
      nitrogenoUreico: 14,
      urea: 30,
      colesterol: 182,
      trigliceridos: 135,
      colesterolHdl: 52,
      colesterolLdl: 103,
      got: 22,
      gpt: 19,
      bilirrubinaTotal: 0.8,
      bilirrubinaDirecta: 0.2,
      bilirrubinaIndirecta: 0.6,
      proteinasTotales: 7.1,
      albumina: 4.3,
      globulina: 2.8,
      relacionAg: 1.54,
    },
  },
  {
    id: 802,
    legacyId: 802,
    tipo: 'HEMATOLOGIA',
    pacienteId: 70937,
    pacienteNombre: 'MERCEDES HERNANDEZ',
    pacienteSexo: 'FEMENINO',
    pacienteEdad: 73,
    fechaExamen: '2026-11-10 09:10:00',
    operador: 'doris',
    resumen: 'Hb: 13.4 g/dL | Hto: 41% | GB: 6800 | Plaq.: 245000',
    detalles: {
      globulosRojos: 4500000,
      hemoglobina: 13.4,
      hematocrito: 41,
      vcm: 91.1,
      gbcm: 29.8,
      chbcm: 32.7,
      globulosBlancos: 6800,
      neutrofilosBanda: 1,
      neutrofilosSegmentados: 62,
      linfocitos: 30,
      eosinofilos: 2,
      basofilos: 0,
      monocitos: 5,
      plaquetas: 245000,
      eritrosedimentacion: 12,
      observaciones: 'Serie roja y plaquetaria normal',
    },
  },
  {
    id: 1856,
    legacyId: 1856,
    tipo: 'BACTERIOLOGIA',
    pacienteId: 70920,
    pacienteNombre: 'CARLOS ERNESTO MENDOZA',
    pacienteSexo: 'MASCULINO',
    pacienteEdad: 61,
    fechaExamen: '2026-11-09 11:15:00',
    operador: 'doris',
    resumen: 'Muestra: UROCULTIVO | Bacteria: ENTEROBACTER AGLOMERANS | Recuento: MAS DE 100.000 ufc/ml',
    detalles: {
      muestra: 'ORINA',
      tipoCultivo: 'UROCULTIVO',
      bacteriaAislada: 'ENTEROBACTER AGLOMERANS',
      recuentoColonias: 'MAS DE 100.000 ufc/ml',
      observaciones: 'Sensible: IMIPENEM, AMIKACINA | Resistente: GENTAMICINA, NITROFURANTOINA, CEFOTAXIME',
    },
  },
];

export async function loginUser(username: string, password: string): Promise<UserSession> {
  if (isTauriEnv()) {
    return await invoke<UserSession>('login', {
      payload: { username, password },
      username,
      password,
    });
  }
  const found = FALLBACK_USERS.find(
    (u) => u.username.toLowerCase() === username.trim().toLowerCase()
  );
  if (!found) throw new Error('Usuario no encontrado.');
  if (found.estado !== 'A') throw new Error('Usuario desactivado. Contacte al administrador.');
  if (found.password.toLowerCase() !== password.toLowerCase()) {
    throw new Error('Contraseña incorrecta.');
  }
  return {
    id: found.id,
    username: found.username,
    roleId: found.rolId,
    roleName: found.rolNombre,
    token: `web_session_${found.id}_${Date.now()}`,
  };
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  if (isTauriEnv()) {
    return await invoke<DashboardStats>('get_dashboard_stats');
  }
  return {
    totalPatients: 69875,
    totalDoctors: 6,
    totalExams: 147292,
    pendingResults: 1,
    recentPatients: 25,
    countsByType: {
      heces: 26451,
      orina: 40301,
      hematologia: 802,
      quimica: 11758,
      bacteriologia: 1857,
      diversos: 66123,
    },
  };
}

function normalizePatientDates(p: Patient): Patient {
  const refDateStr =
    p.createdAt && /^\d{4}-\d{2}-\d{2}/.test(p.createdAt)
      ? p.createdAt.slice(0, 10)
      : new Date().toISOString().slice(0, 10);
  const refYear = parseInt(refDateStr.slice(0, 4), 10) || new Date().getFullYear();
  const refMmDd = refDateStr.slice(5, 10);
  const mmDd =
    p.fechaNacimiento && /^\d{4}-\d{2}-\d{2}/.test(p.fechaNacimiento)
      ? p.fechaNacimiento.slice(5, 10)
      : refMmDd;

  let normalizedBirth = p.fechaNacimiento;
  const edad = p.edadAnos ?? 0;

  if (edad > 0) {
    const birthYear =
      p.fechaNacimiento && /^\d{4}/.test(p.fechaNacimiento)
        ? parseInt(p.fechaNacimiento.slice(0, 4), 10)
        : NaN;
    if (isNaN(birthYear) || Math.abs(refYear - birthYear - edad) > 1) {
      const correctedYear = refYear - edad;
      normalizedBirth = `${String(correctedYear).padStart(4, '0')}-${mmDd}`;
    }
  }

  // Si la fecha de nacimiento tiene un día/mes distinto al de inscripción, calcular meses exactos
  if (normalizedBirth && mmDd !== refMmDd) {
    const calc = calculateAgeFromBirthdate(normalizedBirth);
    return {
      ...p,
      fechaNacimiento: normalizedBirth,
      edadAnos: calc.anos,
      edadMeses: p.edadMeses && p.edadMeses > 0 ? p.edadMeses : calc.meses,
    };
  }

  return {
    ...p,
    fechaNacimiento: normalizedBirth,
  };
}

export async function fetchPatients(query = '', limit = 100, offset = 0): Promise<Patient[]> {
  if (isTauriEnv()) {
    const list = await invoke<Patient[]>('get_patients', { query, limit, offset });
    return list.map(normalizePatientDates);
  }
  const norm = (s: unknown) =>
    String(s ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  const rawQ = norm(query);
  if (/^(?:cod(?:igo)?\.?\s*#?|#)$/.test(rawQ)) {
    return FALLBACK_PATIENTS.map(normalizePatientDates);
  }
  const codeMatch = rawQ.match(/^(?:cod(?:igo)?\.?\s*#?\s*|#\s*)(\d+)$/);
  const q = codeMatch ? codeMatch[1] : rawQ;
  return FALLBACK_PATIENTS.map(normalizePatientDates).filter(
    (p) =>
      !q ||
      (codeMatch
        ? String(p.legacyId ?? p.id) === q
        : norm(p.nombres).includes(q) ||
          norm(p.apellidos).includes(q) ||
          norm(`${p.nombres} ${p.apellidos}`).includes(q) ||
          String(p.legacyId ?? p.id).includes(q) ||
          norm(p.telefono).includes(q) ||
          norm(p.direccion).includes(q))
  );
}

export async function addPatient(patient: Patient): Promise<number> {
  if (isTauriEnv()) {
    return await invoke<number>('create_patient', { patient });
  }
  const nextId = Math.max(0, ...FALLBACK_PATIENTS.map((p) => p.id ?? 0)) + 1;
  FALLBACK_PATIENTS.unshift({ ...patient, id: nextId, legacyId: nextId, createdAt: new Date().toISOString() });
  return nextId;
}

export async function editPatient(patient: Patient): Promise<boolean> {
  if (isTauriEnv()) {
    return await invoke<boolean>('update_patient', { patient });
  }
  const idx = FALLBACK_PATIENTS.findIndex((p) => p.id === patient.id);
  if (idx >= 0) FALLBACK_PATIENTS[idx] = { ...FALLBACK_PATIENTS[idx], ...patient };
  return true;
}

export async function removePatient(patientId: number): Promise<boolean> {
  if (isTauriEnv()) {
    return await invoke<boolean>('delete_patient', { patientId });
  }
  const idx = FALLBACK_PATIENTS.findIndex((p) => p.id === patientId);
  if (idx >= 0) FALLBACK_PATIENTS.splice(idx, 1);
  return true;
}

export async function fetchUsers(): Promise<User[]> {
  if (isTauriEnv()) {
    return await invoke<User[]>('get_users');
  }
  return FALLBACK_USERS;
}

export async function addUser(user: NewUser): Promise<number> {
  if (isTauriEnv()) {
    return await invoke<number>('create_user', { newUser: user });
  }
  const nextId = FALLBACK_USERS.length + 1;
  const rolId = user.rolId ?? 3;
  const rolNombre =
    rolId === 1 ? 'Administrador' : rolId === 2 ? 'Bioquímico / Laboratorista' : 'Asistente / Digitador';
  FALLBACK_USERS.push({
    id: nextId,
    legacyId: nextId,
    username: user.username,
    rolId,
    rolNombre,
    estado: user.estado ?? 'A',
    password: user.password,
  });
  return nextId;
}

export async function editUser(user: UpdateUserPayload): Promise<boolean> {
  if (isTauriEnv()) {
    return await invoke<boolean>('update_user', { user });
  }
  const idx = FALLBACK_USERS.findIndex((u) => u.id === user.id);
  if (idx >= 0) {
    const rolNombre =
      user.rolId === 1 ? 'Administrador' : user.rolId === 2 ? 'Bioquímico / Laboratorista' : 'Asistente / Digitador';
    const current = FALLBACK_USERS[idx]!;
    FALLBACK_USERS[idx] = {
      ...current,
      username: user.username,
      rolId: user.rolId,
      rolNombre,
      estado: user.estado,
      password: user.password ? user.password : current.password,
    };
  }
  return true;
}

export async function removeUser(userId: number): Promise<boolean> {
  if (isTauriEnv()) {
    return await invoke<boolean>('delete_user', { userId });
  }
  const idx = FALLBACK_USERS.findIndex((u) => u.id === userId);
  if (idx >= 0) FALLBACK_USERS.splice(idx, 1);
  return true;
}

export async function fetchDoctors(): Promise<Doctor[]> {
  if (isTauriEnv()) {
    return await invoke<Doctor[]>('get_doctors');
  }
  return FALLBACK_DOCTORS;
}

export async function addDoctor(doctor: NewDoctor): Promise<number> {
  if (isTauriEnv()) {
    return await invoke<number>('create_doctor', { newDoctor: doctor });
  }
  const nextId = Math.max(7005, ...FALLBACK_DOCTORS.map((d) => d.id)) + 1;
  FALLBACK_DOCTORS.push({ ...doctor, id: nextId, legacyId: nextId, estado: doctor.estado ?? 'A' });
  return nextId;
}

export async function editDoctor(doctor: Doctor): Promise<boolean> {
  if (isTauriEnv()) {
    return await invoke<boolean>('update_doctor', { doctor });
  }
  const idx = FALLBACK_DOCTORS.findIndex((d) => d.id === doctor.id);
  if (idx >= 0) FALLBACK_DOCTORS[idx] = doctor;
  return true;
}

export async function removeDoctor(doctorId: number): Promise<boolean> {
  if (isTauriEnv()) {
    return await invoke<boolean>('delete_doctor', { doctorId });
  }
  const idx = FALLBACK_DOCTORS.findIndex((d) => d.id === doctorId);
  if (idx >= 0) FALLBACK_DOCTORS.splice(idx, 1);
  return true;
}

export async function fetchExams(): Promise<Exam[]> {
  if (isTauriEnv()) {
    return await invoke<Exam[]>('get_exams');
  }
  return FALLBACK_EXAMS;
}

export async function addExam(exam: NewExam): Promise<number> {
  if (isTauriEnv()) {
    return await invoke<number>('create_exam', { newExam: exam });
  }
  const nextId = FALLBACK_EXAMS.length + 1;
  FALLBACK_EXAMS.push({
    id: nextId,
    legacyId: nextId,
    nombre: exam.nombre,
    categoria: exam.categoria ?? 'General',
    activo: exam.activo ?? true,
  });
  return nextId;
}

export async function editExam(exam: Exam): Promise<boolean> {
  if (isTauriEnv()) {
    return await invoke<boolean>('update_exam', { exam });
  }
  const idx = FALLBACK_EXAMS.findIndex((e) => e.id === exam.id);
  if (idx >= 0) FALLBACK_EXAMS[idx] = exam;
  return true;
}

export async function removeExam(examId: number): Promise<boolean> {
  if (isTauriEnv()) {
    return await invoke<boolean>('delete_exam', { examId });
  }
  const idx = FALLBACK_EXAMS.findIndex((e) => e.id === examId);
  if (idx >= 0) FALLBACK_EXAMS.splice(idx, 1);
  return true;
}

export async function fetchResults(tipo?: string, pacienteId?: number, limit = 100): Promise<ExamResult[]> {
  if (isTauriEnv()) {
    return await invoke<ExamResult[]>('get_results', { tipo, pacienteId, limit });
  }
  return FALLBACK_RESULTS.filter(
    (r) =>
      (!tipo || tipo === 'ALL' || r.tipo === tipo) &&
      (!pacienteId || r.pacienteId === pacienteId)
  );
}

export async function addResult(result: NewExamResult): Promise<number> {
  if (isTauriEnv()) {
    return await invoke<number>('create_result', { newResult: result });
  }
  const nextId = Math.floor(Math.random() * 10000) + 60000;
  const p = FALLBACK_PATIENTS.find((pt) => pt.id === result.pacienteId);
  FALLBACK_RESULTS.unshift({
    id: nextId,
    legacyId: nextId,
    tipo: result.tipo,
    pacienteId: result.pacienteId,
    pacienteNombre: p ? `${p.nombres} ${p.apellidos}` : `Paciente #${result.pacienteId}`,
    pacienteSexo: p?.sexo,
    pacienteEdad: p?.edadAnos,
    fechaExamen: result.fechaExamen ?? new Date().toISOString().slice(0, 19).replace('T', ' '),
    operador: result.operador ?? 'doris',
    resumen: 'Resultado clínico registrado',
    detalles: result.detalles,
  });
  return nextId;
}

export async function removeResult(tipo: string, resultId: number): Promise<boolean> {
  if (isTauriEnv()) {
    return await invoke<boolean>('delete_result', { tipo, resultId });
  }
  const idx = FALLBACK_RESULTS.findIndex((r) => r.id === resultId);
  if (idx >= 0) FALLBACK_RESULTS.splice(idx, 1);
  return true;
}

export async function fetchOrders(): Promise<LabOrder[]> {
  if (isTauriEnv()) {
    return await invoke<LabOrder[]>('get_orders');
  }
  return [
    {
      id: 1,
      legacyId: 1,
      pacienteId: 70937,
      pacienteNombre: 'MERCEDES HERNANDEZ',
      medicoId: 7000,
      medicoNombre: 'MARGARITA DIAZ DE MENDOZA',
      fechaOrden: '2026-11-10 08:20:00',
      validada: true,
      observaciones: 'Examen General de Heces y Orina',
    },
    {
      id: 2,
      legacyId: 2,
      pacienteId: 70936,
      pacienteNombre: 'MARIA CELIA GERMAN CHAVEZ',
      medicoId: 7002,
      medicoNombre: 'ROLANDO RAMIREZ RIVERA',
      fechaOrden: '2026-11-10 09:15:00',
      validada: true,
      observaciones: 'Perfil Bioquímico Completo y Hematología',
    },
    {
      id: 3,
      legacyId: 3,
      pacienteId: 70921,
      pacienteNombre: 'ROSA ELENA MARTINEZ RENDEROS',
      medicoId: 7001,
      medicoNombre: 'NYREE WENDALYN GUERRERO',
      fechaOrden: '2026-11-11 10:00:00',
      validada: false,
      observaciones: 'Urianálisis y Urocultivo',
    },
  ];
}

export async function addOrder(order: NewLabOrder): Promise<number> {
  if (isTauriEnv()) {
    return await invoke<number>('create_order', { newOrder: order });
  }
  return Date.now();
}

export async function setOrderValidation(orderId: number, validada: boolean): Promise<boolean> {
  if (isTauriEnv()) {
    return await invoke<boolean>('validate_order', { orderId, validada });
  }
  return true;
}

export async function removeOrder(orderId: number): Promise<boolean> {
  if (isTauriEnv()) {
    return await invoke<boolean>('delete_order', { orderId });
  }
  return true;
}

export async function fetchSettings(): Promise<ClinicSettings> {
  if (isTauriEnv()) {
    return await invoke<ClinicSettings>('get_settings');
  }
  return {
    id: 1,
    nombre: 'LABORATORIO CLINICO MARIA AUXILIADORA - SALESIANOS',
    direccion: '3a. Avenida Norte y Pasaje Don Rúa, San Salvador',
    codRegente: 1173,
    nombreRegente: 'Lic. Margarita Lara Posada',
    telefono: '2526-9734',
    fax: '',
    rutaLogo: 'C:\\APLIOCON\\IMAGENES\\MARIA09.JPG',
  };
}

export async function updateSettings(settings: ClinicSettings): Promise<boolean> {
  if (isTauriEnv()) {
    return await invoke<boolean>('update_settings', { settings });
  }
  return true;
}

export async function triggerBackup(): Promise<string> {
  if (isTauriEnv()) {
    return await invoke<string>('backup_database');
  }
  return 'backups/apliocon_backup_demo.db';
}

export async function runMigration(): Promise<string> {
  if (isTauriEnv()) {
    return await invoke<string>('run_migration');
  }
  return 'Migración DBF verificada correctamente';
}
