import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Configuración de Vite para desarrollo y empaquetado de ApliOcon.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // Ajustes requeridos por Tauri: no ocultar errores de Rust y usar un puerto fijo.
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      // No vigilar el backend nativo ni los archivos legacy de Visual FoxPro.
      ignored: ['**/src-tauri/**', '**/legacy/**'],
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    coverage: {
      reporter: ['text', 'json', 'html'],
    },
  },
});
