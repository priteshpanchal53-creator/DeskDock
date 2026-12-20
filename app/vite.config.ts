import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  build: {
    sourcemap: false,
  },
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, 'shared'),
      '@phone': path.resolve(__dirname, 'phone'),
      '@panel': path.resolve(__dirname, 'panel'),
    },
  },
  server: {
    port: 5188,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:8420',
      '/health': 'http://127.0.0.1:8420',
      '/ws': {
        target: 'ws://127.0.0.1:8420',
        ws: true,
      },
    },
  },
});
