import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5176,               // updated port
    strictPort: true,         // fail if port is busy
    watch: {
      ignored: ['**/target/**', '**/node_modules/.pnpm/**'] // ignore Rust build output
    }
  }
});
