import { Outlet } from 'react-router-dom';
import { Sidebar } from '../../shared/components/Sidebar';
import { Navbar } from '../../shared/components/Navbar';

/**
 * Layout principal de la aplicación autenticada.
 * Contiene Sidebar fijo a la izquierda, Navbar superior y área de contenido.
 */
export function MainLayout() {
  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar de navegación */}
      <Sidebar />

      {/* Área principal */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Barra superior */}
        <Navbar />

        {/* Contenido de la ruta activa */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default MainLayout;
