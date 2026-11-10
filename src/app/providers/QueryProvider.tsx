import { QueryClient } from '@tanstack/react-query';

/**
 * Instancia global del QueryClient con configuración por defecto.
 * Se reintenta hasta 2 veces en caso de error, con 60s de cache activo.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 60, // 1 minuto
      gcTime: 1000 * 60 * 5, // 5 minutos
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
