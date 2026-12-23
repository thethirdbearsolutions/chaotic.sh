import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const server = process.env.CHAOTIC_URL ?? 'http://127.0.0.1:24310';

export default defineConfig({
  base: '/static/next/',
  plugins: [react()],
  build: { outDir: '../static/next', emptyOutDir: true, target: 'es2022' },
  server: { proxy: { '/api': server, '/ws': { target: server, ws: true } } },
});
