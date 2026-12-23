import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';

const server = process.env.CHAOTIC_URL ?? 'http://127.0.0.1:24267';

export default defineConfig(({ command }) => ({
  plugins: [solid()],
  base: command === 'build' ? '/static/next/' : '/next/',
  build: {
    outDir: '../static/next',
    emptyOutDir: true,
    rollupOptions: { output: { entryFileNames: 'app.js', assetFileNames: 'app[extname]' } },
  },
  server: { port: 3001, proxy: { '/api': server, '/ws': { target: server.replace('http', 'ws'), ws: true } } },
}));
