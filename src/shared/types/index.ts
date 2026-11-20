/**
 * Contratos de datos compartidos entre la interfaz React y los comandos Tauri.
 * Los comandos Rust serializan los campos en camelCase.
 */

export interface UserSession {
  id: number;
  username: string;
  roleId: number;
  roleName: string;
  token: string;
  avatarUrl?: string | null;
}

export interface User {
  id: number;
  legacyId?: number;
  username: string;
  rolId: number;
  rolNombre: string;
  estado: 'A' | 'D' | string;
  createdAt?: string;
}

export interface NewUser {
  username: string;
  password: string;
  rolId?: number;
  role?: string;
  estado?: string;
}

export interface UpdateUserPayload {
  id: number;
  username: string;
  password?: string;
  rolId: number;
  estado: string;
}

export interface Patient {
  id?: number;
  legacyId?: number;
  nombres: string;
  apellidos: string;
  sexo: 'MASCULINO' | 'FEMENINO' | string;
  fechaNacimiento?: string;
  edadAnos?: number;
  edadMeses?: number;
  medicoId?: number;
  direccion?: string;
  telefono?: string;
  observaciones?: string;
  createdAt?: string;
}

export interface Doctor {
  id: number;
  legacyId?: number;
  nombres: string;
  apellidos: string;
  sexo?: string;
  consultorio?: string;
  direccion?: string;
  telefonoConsultorio?: string;
  telefonoSecundario?: string;
  telefonoMovil?: string;
  estado?: string;
}

export interface NewDoctor {
  nombres: string;
  apellidos: string;
  sexo?: string;
  consultorio?: string;
  direccion?: string;
  telefonoConsultorio?: string;
  telefonoSecundario?: string;
  telefonoMovil?: string;
  estado?: string;
}

export interface Exam {
  id: number;
  legacyId?: number;
  nombre: string;
  categoria?: string;
  activo: boolean;
}

export interface NewExam {
  nombre: string;
  categoria?: string;
  activo?: boolean;
}

export interface LabOrder {
  id: number;
  legacyId?: number;
  pacienteId: number;
  pacienteNombre: string;
  medicoId?: number;
  medicoNombre?: string;
  usuarioId?: number;
  fechaOrden: string;
  validada: boolean;
  fechaValidacion?: string;
  observaciones?: string;
}

export interface NewLabOrder {
  pacienteId: number;
  medicoId?: number;
  usuarioId?: number;
  observaciones?: string;
  validada?: boolean;
}

export type ExamTypeKey =
  | 'HECES'
  | 'ORINA'
  | 'HEMATOLOGIA'
  | 'QUIMICA'
  | 'INMUNOLOGIA'
  | 'BACTERIOLOGIA'
  | 'DIVERSOS';

export interface ExamResult {
  id: number;
  legacyId?: number;
  tipo: ExamTypeKey | string;
  pacienteId: number;
  pacienteNombre: string;
  pacienteSexo?: string;
  pacienteEdad?: number;
  fechaExamen: string;
  operador?: string;
  resumen: string;
  detalles: Record<string, any>;
}

export interface NewExamResult {
  tipo: ExamTypeKey | string;
  pacienteId: number;
  fechaExamen?: string;
  operador?: string;
  detalles: Record<string, any>;
}

export interface ClinicSettings {
  id: number;
  nombre: string;
  direccion: string;
  codRegente: number;
  nombreRegente: string;
  telefono: string;
  fax: string;
  rutaLogo: string;
}

export interface ExamTypeCounts {
  heces: number;
  orina: number;
  hematologia: number;
  quimica: number;
  bacteriologia: number;
  diversos: number;
}

export interface DashboardStats {
  totalPatients: number;
  totalDoctors: number;
  totalExams: number;
  pendingResults: number;
  recentPatients: number;
  countsByType?: ExamTypeCounts;
}

export interface DatabaseMergeSummary {
  backupPath: string;
  sourceName: string;
  usuariosAdded: number;
  medicosAdded: number;
  examenesAdded: number;
  pacientesAdded: number;
  ordenesAdded: number;
  resultadosAdded: number;
  antibiogramasAdded: number;
  skippedDuplicates: number;
  warnings: string[];
}
