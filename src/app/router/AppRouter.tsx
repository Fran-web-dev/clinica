import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import Dashboard from '../../modules/dashboard/Dashboard';
import Patients from '../../modules/patients/Patients';
import Users from '../../modules/users/Users';
import Laboratory from '../../modules/laboratory/Laboratory';
import Exams from '../../modules/exams/Exams';
import Results from '../../modules/results/Results';
import Reports from '../../modules/reports/Reports';
import Settings from '../../modules/settings/Settings';

const AppRouter: React.FC = () => {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="patients" element={<Patients />} />
        <Route path="users" element={<Users />} />
        <Route path="laboratory" element={<Laboratory />} />
        <Route path="exams" element={<Exams />} />
        <Route path="results" element={<Results />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  );
};

export default AppRouter;
