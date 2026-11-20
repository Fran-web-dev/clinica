import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { queryClient } from './app/providers/QueryProvider';
import { AuthProvider } from './app/providers/AuthProvider';
import { DialogProvider } from './app/providers/DialogProvider';
import { AppRouter } from './app/router';
import './styles/index.css';

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#f8f9fa] text-[#202124] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#dadce0] rounded-[28px] p-6 shadow-xl">
            <h1 className="text-base font-medium text-[#d93025] mb-2">
              Aviso en la interfaz de ClinicaSuite Pro
            </h1>
            <p className="text-xs text-[#5f6368] mb-5 leading-relaxed">
              {this.state.error.message}
            </p>
            <button
              type="button"
              onClick={() => {
                sessionStorage.removeItem('apliocon_session');
                localStorage.removeItem('apliocon_session');
                window.location.href = '/';
              }}
              className="px-5 py-2 bg-[#1a73e8] hover:bg-[#1557b0] text-white rounded-full text-xs font-medium transition-colors"
            >
              Reiniciar sesión y recargar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('No se encontró el elemento #root en el DOM');
}

createRoot(rootElement).render(
  <StrictMode>
    <RootErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <DialogProvider>
              <AppRouter />
            </DialogProvider>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </RootErrorBoundary>
  </StrictMode>
);
