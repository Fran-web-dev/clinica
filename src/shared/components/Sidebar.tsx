import { NavLink, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import {
  LayoutDashboard,
  Users,
  UserCircle,
  FlaskConical,
  ClipboardList,
  FileBarChart2,
  Settings,
  Microscope,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { clsx } from 'clsx';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  /** Roles autorizados: 1 = Administrador, 2 = Bioquímico, 3 = Asistente */
  roles?: number[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { to: '/patients', label: 'Pacientes', icon: <UserCircle size={18} /> },
  { to: '/laboratory', label: 'Laboratorio', icon: <FlaskConical size={18} /> },
  { to: '/examinations', label: 'Exámenes', icon: <Microscope size={18} /> },
  { to: '/results', label: 'Resultados', icon: <ClipboardList size={18} /> },
  { to: '/reports', label: 'Reportes', icon: <FileBarChart2 size={18} /> },
  { to: '/users', label: 'Usuarios', icon: <Users size={18} />, roles: [1] },
  { to: '/settings', label: 'Configuración', icon: <Settings size={18} />, roles: [1, 2] },
];

/**
 * Sidebar de navegación lateral con control de acceso por rol.
 */
export function Sidebar() {
  const { session, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.roles || (session !== null && item.roles.includes(session.roleId))
  );

  return (
    <aside className="w-60 bg-blue-900 text-white flex flex-col shrink-0">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-blue-800">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-400 rounded-lg flex items-center justify-center">
            <FlaskConical size={16} className="text-white" />
          </div>
          <div>
            <p className="font-bold text-sm leading-none">ApliOcon</p>
            <p className="text-blue-300 text-xs mt-0.5">Lab. Clínico</p>
          </div>
        </div>
      </div>

      {/* Navegación */}
      <nav className="flex-1 py-4 px-3 overflow-y-auto">
        <ul className="space-y-0.5">
          {visibleItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors',
                    isActive
                      ? 'bg-blue-700 text-white font-medium'
                      : 'text-blue-200 hover:bg-blue-800 hover:text-white'
                  )
                }
              >
                {item.icon}
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Perfil y cerrar sesión */}
      <div className="px-3 py-4 border-t border-blue-800">
        {session && (
          <div className="px-3 mb-3">
            <p className="text-xs text-blue-300 truncate">{session.username}</p>
            <p className="text-xs text-blue-400 truncate">{session.roleName}</p>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm text-blue-200 hover:bg-red-700 hover:text-white transition-colors"
        >
          <LogOut size={18} />
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
