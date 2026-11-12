import React from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';

const navigation = [
  { name: 'Dashboard', path: '/dashboard' },
  { name: 'Patients', path: '/patients' },
  { name: 'Users', path: '/users' },
  { name: 'Laboratory', path: '/laboratory' },
  { name: 'Exams', path: '/exams' },
  { name: 'Results', path: '/results' },
  { name: 'Reports', path: '/reports' },
  { name: 'Settings', path: '/settings' },
];

const MainLayout: React.FC = () => {
  const location = useLocation();
  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="w-64 bg-white shadow-md p-4">
        <h2 className="text-xl font-bold mb-6">ApliOcon</h2>
        <nav>
          <ul>
            {navigation.map((item) => (
              <li key={item.name} className="mb-2">
                <Link
                  to={item.path}
                  className={`block px-3 py-2 rounded hover:bg-gray-200 ${location.pathname.startsWith(item.path) ? 'bg-gray-200 font-medium' : ''}`}
                >
                  {item.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-16 bg-white shadow flex items-center justify-between px-6">
          <div className="text-lg font-semibold">{navigation.find((n) => location.pathname.startsWith(n.path))?.name || 'ApliOcon'}</div>
          <div className="text-sm text-gray-600">Usuario</div>
        </header>
        {/* Page */}
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
