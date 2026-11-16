import { Outlet } from 'react-router-dom';

/**
 * Layout de acceso inspirado en Google Sign-In (Material Design 3).
 */
export function AuthLayout() {
  return (
    <div className="min-h-screen bg-[#f0f4f9] flex flex-col justify-between p-4 sm:p-6">
      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-[448px]">
          <div className="bg-white rounded-[28px] border border-[#dadce0]/80 shadow-[0_2px_6px_rgba(60,64,67,0.08)] overflow-hidden px-8 pt-9 pb-8 sm:px-10">
            {/* Identificador visual estilo Google */}
            <div className="flex flex-col items-center text-center mb-6">
              <div className="flex items-center gap-1.5 mb-3">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4285F4]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#EA4335]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#FBBC05]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#34A853]" />
              </div>
              <span className="text-xs font-medium text-[#5f6368] tracking-wide">
                SACIPELAC · ApliOcon
              </span>
            </div>

            <Outlet />
          </div>

          <footer className="mt-4 px-4 flex flex-wrap items-center justify-between text-xs text-[#444746] gap-2">
            <span>Español (El Salvador)</span>
            <div className="flex items-center gap-4 text-[#5f6368]">
              <span>ApliOcon v1.0</span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
