import { Outlet } from 'react-router-dom';

/**
 * Layout para rutas de autenticación (login).
 * Centra el contenido en pantalla con fondo clínico azul oscuro.
 */
export function AuthLayout() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-700 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo / Cabecera */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white rounded-full shadow-lg mb-4">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-9 h-9 text-blue-700"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">ApliOcon</h1>
          <p className="text-blue-200 text-sm mt-1">Sistema de Laboratorio Clínico</p>
        </div>
        {/* Contenido de la ruta (LoginPage) */}
        <Outlet />
      </div>
    </div>
  );
}
