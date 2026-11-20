import { Outlet } from 'react-router-dom';
import { Sidebar } from '../../shared/components/Sidebar';
import { Navbar } from '../../shared/components/Navbar';
import { useAuth } from '../providers/AuthProvider';

/**
 * Layout principal estilo Google Workspace (Drive / Admin Console).
 */
export function MainLayout() {
  const { session } = useAuth();

  return (
    <div className="flex flex-col h-screen bg-[#f8f9fa] text-[#202124] overflow-hidden print-reset">
      <Navbar />

      <div className="flex flex-1 min-h-0 overflow-hidden print-reset">
        <Sidebar />

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden pr-3 pb-2 print-reset">
          <main className="flex-1 overflow-y-auto bg-white rounded-2xl border border-[#dadce0] p-6 shadow-[0_1px_2px_rgba(60,64,67,0.05)] print-reset">
            <Outlet />
          </main>
        </div>
      </div>

      {/* Barra inferior sutil estilo Google Workspace */}
      <footer className="no-print print:hidden h-6 bg-[#f8f9fa] text-[#5f6368] text-[11px] px-5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-[#34A853]" />
            SQLite Local (apliocon.db)
          </span>
          <span className="text-[#dadce0]">·</span>
          <span>Regente: Lic. Margarita Lara Posada (J.V.P.L.C. #1173)</span>
        </div>
        <div className="flex items-center gap-3">
          {session && (
            <span>
              {session.username} ({session.roleName})
            </span>
          )}
          <span className="text-[#dadce0]">·</span>
          <span>ClinicaSuite Pro v1.0</span>
        </div>
      </footer>
    </div>
  );
}

export default MainLayout;
