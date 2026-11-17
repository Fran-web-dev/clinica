import { useRef, useState, useEffect, type ChangeEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { Calendar, Camera, Trash2, LogOut, X } from 'lucide-react';
import { processAvatarFile } from '../utils/avatar';
import { useDialog } from '../../app/providers/DialogProvider';

const ROUTE_LABELS: Record<string, string> = {
  '/dashboard': 'Panel General de Operaciones',
  '/patients': 'Expediente de pacientes',
  '/laboratory': 'Control de Órdenes y Directorio Médico',
  '/examinations': 'Catálogo Maestro de Exámenes',
  '/results': 'Registro y Consulta de Resultados',
  '/reports': 'Emisión e Impresión de Boletas',
  '/users': 'Administración de Usuarios y Niveles',
  '/settings': 'Parámetros Institucionales y Mantenimiento',
};

export function Navbar() {
  const { session, logout, updateAvatar } = useAuth();
  const { showAlert } = useDialog();
  const location = useLocation();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const pageTitle =
    Object.entries(ROUTE_LABELS).find(([path]) => location.pathname.startsWith(path))?.[1] ??
    'Sistema Clínico ApliOcon';

  const todayStr = new Date().toLocaleDateString('es-SV', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processAvatarFile(file);
      updateAvatar(dataUrl);
    } catch (err) {
      await showAlert({
        title: 'Error al subir imagen',
        message: err instanceof Error ? err.message : 'Error al procesar la imagen.',
        variant: 'warning',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="no-print print:hidden h-14 bg-[#f8f9fa] flex items-center justify-between px-4 shrink-0 relative z-30">
      {/* Marca estilo Google Workspace con logo de María Auxiliadora a la izquierda */}
      <div className="flex items-center gap-3 w-56 shrink-0 pl-2">
        <img
          src="/app-icon.png"
          alt="Logo María Auxiliadora"
          className="w-9 h-9 rounded-lg object-contain shrink-0"
        />
        <div className="min-w-0">
          <h1 className="text-[17px] font-normal text-[#202124] tracking-tight leading-tight truncate">
            ApliOcon
          </h1>
          <p className="text-[11px] text-[#5f6368] truncate">
            Lab. María Auxiliadora
          </p>
        </div>
      </div>

      {/* Barra central tipo píldora Google Search / Contexto */}
      <div className="flex-1 max-w-2xl mx-4">
        <div className="bg-[#eaf1fb] rounded-full px-5 py-2 flex items-center justify-center text-center">
          <span className="text-sm font-medium text-[#202124] truncate text-center">
            {pageTitle}
          </span>
        </div>
      </div>

      {/* Cápsula de fecha y perfil estilo cuenta de Google */}
      <div className="flex items-center gap-2.5 pr-1" ref={menuRef}>
        <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#444746] bg-white border border-[#dadce0] px-3 py-1.5 rounded-full">
          <Calendar size={13} className="text-[#1a73e8]" />
          <span>{todayStr}</span>
        </div>

        {session && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              title="Cuenta y foto de perfil"
              className="flex items-center gap-2 bg-white hover:bg-[#f8faff] border border-[#dadce0] pl-1.5 pr-3 py-1 rounded-full transition-colors cursor-pointer"
            >
              {session.avatarUrl ? (
                <img
                  src={session.avatarUrl}
                  alt={session.username}
                  className="w-7 h-7 rounded-full object-cover border border-[#dadce0]"
                />
              ) : (
                <div className="w-7 h-7 bg-[#1a73e8] rounded-full flex items-center justify-center text-white text-xs font-medium">
                  {session.username.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="text-xs text-[#202124] font-medium hidden sm:block">
                {session.username}
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            {/* Tarjeta desplegable estilo Cuenta de Google */}
            {menuOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-[28px] bg-[#e9eef6] p-4 shadow-xl border border-[#dadce0] z-50">
                <div className="flex items-center justify-between px-2 mb-2">
                  <span className="text-xs font-medium text-[#444746] truncate">
                    SACIPELAC · ApliOcon
                  </span>
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    className="p-1 rounded-full text-[#444746] hover:bg-black/5"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="bg-white rounded-3xl p-5 flex flex-col items-center text-center shadow-2xs">
                  <div className="relative group mb-3">
                    {session.avatarUrl ? (
                      <img
                        src={session.avatarUrl}
                        alt={session.username}
                        className="w-20 h-20 rounded-full object-cover border-2 border-[#e8f0fe]"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-[#1a73e8] text-white flex items-center justify-center text-2xl font-normal">
                        {session.username.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title="Cambiar foto de perfil"
                      className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-white border border-[#dadce0] shadow-sm flex items-center justify-center text-[#202124] hover:text-[#1a73e8] hover:bg-[#e8f0fe] transition-colors"
                    >
                      <Camera size={14} />
                    </button>
                  </div>

                  <p className="text-base font-normal text-[#202124]">
                    ¡Hola, {session.username}!
                  </p>
                  <span className="mt-1 px-3 py-0.5 rounded-full bg-[#e8f0fe] text-[#1a73e8] text-[11px] font-medium">
                    Nivel {session.roleId} · {session.roleName}
                  </span>

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2 w-full">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full border border-[#dadce0] bg-white hover:bg-[#f8faff] text-xs font-medium text-[#1a73e8] transition-colors"
                    >
                      <Camera size={14} />
                      {session.avatarUrl ? 'Cambiar foto' : 'Añadir foto de perfil'}
                    </button>
                    {session.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => updateAvatar(null)}
                        title="Quitar foto de perfil"
                        className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-full border border-[#dadce0] bg-white hover:bg-[#fce8e6] text-xs font-medium text-[#d93025] transition-colors"
                      >
                        <Trash2 size={13} />
                        Quitar
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2.5 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-white hover:bg-[#fce8e6] text-xs font-medium text-[#444746] hover:text-[#d93025] transition-colors shadow-2xs"
                >
                  <LogOut size={15} />
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
