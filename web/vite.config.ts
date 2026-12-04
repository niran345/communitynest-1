import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run dev` proxies API calls to the Spring Boot server on :8080.
// `npm run build:demo` builds a self-contained demo that runs with no server (sample data in the browser).
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: './',
  define: {
    __DEMO_BUILD__: JSON.stringify(mode === 'demo'),
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8080',
      '/ws': { target: 'ws://localhost:8080', ws: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
  },
}));
