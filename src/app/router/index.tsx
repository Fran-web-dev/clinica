import { Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../providers/AuthProvider';
import { MainLayout } from '../layouts/MainLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { LoginPage } from '../../modules/auth/LoginPage';
import { DashboardPage } from '../../modules/dashboard/DashboardPage';
import { PatientsPage } from '../../modules/patients/PatientsPage';
import { PatientDetailPage } from '../../modules/patients/PatientDetailPage';
import { UsersPage } from '../../modules/users/UsersPage';
import { LaboratoryPage } from '../../modules/laboratory/LaboratoryPage';
import { ExaminationsPage } from '../../modules/examinations/ExaminationsPage';
import { ResultsPage } from '../../modules/results/ResultsPage';
import { ReportsPage } from '../../modules/reports/ReportsPage';
import { SettingsPage } from '../../modules/settings/SettingsPage';

/**
 * Componente de ruta protegida: verifica sesión activa y permisos por rol.
 */
function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: ReactNode;
  allowedRoles?: number[];
}) {
  const { isAuthenticated, session } = useAuth();
  if (!isAuthenticated || !session) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(session.roleId)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

/**
 * Definición centralizada de rutas de la aplicación.
 */
export function AppRouter() {
  return (
    <Routes>
      {/* Rutas públicas */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      {/* Rutas protegidas */}
      <Route
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/patients" element={<PatientsPage />} />
        <Route path="/patients/:id" element={<PatientDetailPage />} />
        <Route
          path="/users"
          element={
            <ProtectedRoute allowedRoles={[1]}>
              <UsersPage />
            </ProtectedRoute>
          }
        />
        <Route path="/laboratory" element={<LaboratoryPage />} />
        <Route path="/examinations" element={<ExaminationsPage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route
          path="/settings"
          element={
            <ProtectedRoute allowedRoles={[1, 2]}>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* Ruta no encontrada */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
