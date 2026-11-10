import { useLocation } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';

/** Mapa de rutas a nombres legibles en español */
const ROUTE_LABELS: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/patients': 'Pacientes',
  '/laboratory': 'Laboratorio',
  '/examinations': 'Exámenes',
  '/results': 'Resultados',
  '/reports': 'Reportes',
  '/users': 'Usuarios',
  '/settings': 'Configuración',
};

/**
 * Barra de navegación superior: título de sección y perfil del usuario.
 */
export function Navbar() {
  const { session } = useAuth();
  const location = useLocation();

  const pageTitle =
    Object.entries(ROUTE_LABELS).find(([path]) => location.pathname.startsWith(path))?.[1] ??
    'ApliOcon';

  return (
    <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-6 shrink-0">
      {/* Título de sección */}
      <h2 className="text-base font-semibold text-gray-800">{pageTitle}</h2>

      {/* Acciones de usuario */}
      <div className="flex items-center gap-3">
        {/* Notificaciones: se conectará en la Fase 5 */}
        <button
          type="button"
          className="p-2 text-gray-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
          aria-label="Notificaciones"
        >
          <Bell size={18} />
        </button>

        {/* Perfil de usuario */}
        {session && (
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-700 rounded-full flex items-center justify-center text-white text-xs font-bold">
              {session.username.charAt(0).toUpperCase()}
            </div>
            <span className="text-sm text-gray-700 font-medium hidden md:block">
              {session.username}
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
