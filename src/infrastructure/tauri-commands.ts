import { invoke } from '@tauri-apps/api/core';
import type { User, NewUser, Doctor, NewDoctor, Exam, NewExam, ExamResult, NewExamResult, Report, NewReport, ClinicSettings, NewClinicSettings } from '../shared/types';

export async function fetchUsers(): Promise<User[]> {
  return await invoke<User[]>('get_users');
}
export async function addUser(user: NewUser): Promise<number> {
  return await invoke<number>('create_user', { newUser: user });
}
export async function editUser(user: User): Promise<boolean> {
  return await invoke<boolean>('update_user', { user });
}
export async function removeUser(userId: number): Promise<boolean> {
  return await invoke<boolean>('delete_user', { userId });
}

export async function fetchDoctors(): Promise<Doctor[]> {
  return await invoke<Doctor[]>('get_doctors');
}
export async function addDoctor(doctor: NewDoctor): Promise<number> {
  return await invoke<number>('create_doctor', { newDoctor: doctor });
}
export async function editDoctor(doctor: Doctor): Promise<boolean> {
  return await invoke<boolean>('update_doctor', { doctor });
}
export async function removeDoctor(doctorId: number): Promise<boolean> {
  return await invoke<boolean>('delete_doctor', { doctorId });
}

export async function fetchExams(): Promise<Exam[]> {
  return await invoke<Exam[]>('get_exams');
}
export async function addExam(exam: NewExam): Promise<number> {
  return await invoke<number>('create_exam', { newExam: exam });
}
export async function editExam(exam: Exam): Promise<boolean> {
  return await invoke<boolean>('update_exam', { exam });
}
export async function removeExam(examId: number): Promise<boolean> {
  return await invoke<boolean>('delete_exam', { examId });
}

export async function fetchResults(): Promise<ExamResult[]> {
  return await invoke<ExamResult[]>('get_results');
}
export async function addResult(result: NewExamResult): Promise<number> {
  return await invoke<number>('create_result', { newResult: result });
}
export async function editResult(result: ExamResult): Promise<boolean> {
  return await invoke<boolean>('update_result', { result });
}
export async function removeResult(resultId: number): Promise<boolean> {
  return await invoke<boolean>('delete_result', { resultId });
}

export async function fetchReports(): Promise<Report[]> {
  return await invoke<Report[]>('get_reports');
}
export async function addReport(report: NewReport): Promise<number> {
  return await invoke<number>('create_report', { newReport: report });
}
export async function removeReport(reportId: number): Promise<boolean> {
  return await invoke<boolean>('delete_report', { reportId });
}

export async function fetchSettings(): Promise<ClinicSettings> {
  return await invoke<ClinicSettings>('get_settings');
}
export async function updateSettings(settings: ClinicSettings): Promise<boolean> {
  return await invoke<boolean>('update_settings', { settings });
}

export async function runMigration(): Promise<string> {
  return await invoke<string>('run_migration');
}
