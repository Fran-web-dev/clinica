import { useRef, type ChangeEvent, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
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
  Camera,
} from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDialog } from '../../app/providers/DialogProvider';
import { processAvatarFile } from '../utils/avatar';
import { clsx } from 'clsx';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  roles?: number[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Panel General', icon: <LayoutDashboard size={18} /> },
  { to: '/patients', label: 'Expediente de pacientes', icon: <UserCircle size={18} /> },
  { to: '/laboratory', label: 'Órdenes y Médicos', icon: <FlaskConical size={18} /> },
  { to: '/examinations', label: 'Catálogo de Exámenes', icon: <Microscope size={18} /> },
  { to: '/results', label: 'Captura de Resultados', icon: <ClipboardList size={18} /> },
  { to: '/reports', label: 'Impresión de Boletas', icon: <FileBarChart2 size={18} /> },
  { to: '/users', label: 'Usuarios y Accesos', icon: <Users size={18} />, roles: [1] },
  { to: '/settings', label: 'Parámetros y BD', icon: <Settings size={18} />, roles: [1, 2] },
];

export function Sidebar() {
  const { session, logout, updateAvatar } = useAuth();
  const { showAlert } = useDialog();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processAvatarFile(file);
      updateAvatar(dataUrl);
    } catch (err) {
      await showAlert({
        title: 'Error al subir foto',
        message: err instanceof Error ? err.message : 'Error al subir foto.',
        variant: 'warning',
      });
    } finally {
      e.target.value = '';
    }
  };

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.roles || (session !== null && item.roles.includes(session.roleId))
  );

  return (
    <aside className="no-print print:hidden w-60 bg-[#f8f9fa] text-[#444746] flex flex-col shrink-0 px-3 py-2">
      <nav className="flex-1 overflow-y-auto">
        <ul className="space-y-0.5">
          {visibleItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3.5 px-4 py-2.5 rounded-full text-[13px] transition-colors',
                    isActive
                      ? 'bg-[#c2e7ff] text-[#001d35] font-semibold'
                      : 'text-[#444746] hover:bg-[#e8eaed] font-medium'
                  )
                }
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="pt-3 mt-2 border-t border-[#dadce0]">
        {session && (
          <div className="px-3 py-2.5 mb-1 rounded-2xl bg-white border border-[#dadce0] flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Haga clic para cambiar su foto de perfil"
              className="relative group shrink-0"
            >
              {session.avatarUrl ? (
                <img
                  src={session.avatarUrl}
                  alt={session.username}
                  className="w-9 h-9 rounded-full object-cover border border-[#dadce0]"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#1a73e8] text-white flex items-center justify-center text-xs font-medium">
                  {session.username.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="absolute inset-0 rounded-full bg-black/45 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <Camera size={13} />
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              className="hidden"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#202124] truncate">
                {session.username}
              </p>
              <p className="text-[11px] text-[#5f6368] truncate">
                Nivel {session.roleId} · {session.roleName}
              </p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-4 py-2 rounded-full text-xs font-medium text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#d93025] transition-colors"
        >
          <LogOut size={16} />
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
