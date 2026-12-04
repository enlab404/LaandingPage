import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const api = 'http://127.0.0.1:3001';
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': api,
      '/uploads': api,
      // Só os sites publicados (/s/<slug>/...). Usar '/s' sozinho capturava /src/...
      '^/s/.*': api,
    },
  },
});