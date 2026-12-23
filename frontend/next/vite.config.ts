import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Served by the backend: the page at /next, its files from /static/next/.
export default defineConfig({
    base: '/static/next/',
    plugins: [react()],
    build: { outDir: '../static/next', emptyOutDir: true, target: 'es2022' },
    server: { proxy: { '/api': 'http://127.0.0.1:24399', '/ws': { target: 'ws://127.0.0.1:24399', ws: true } } },
});
