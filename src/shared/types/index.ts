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
}

export interface Patient {
  id?: number;
  legacyId?: number;
  nombres: string;
  apellidos: string;
  sexo: 'MASCULINO' | 'FEMENINO';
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
  telefonoConsultorio?: string;
  estado?: string;
}

export interface DashboardStats {
  totalPatients: number;
  totalDoctors: number;
  totalExams: number;
  pendingResults: number;
  recentPatients: number;
}
