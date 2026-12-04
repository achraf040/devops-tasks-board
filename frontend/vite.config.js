import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En dev (npm run dev), /api est redirigé vers le backend local,
// comme le fait nginx dans l'image Docker.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: process.env.BACKEND_URL || 'http://localhost:3000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
