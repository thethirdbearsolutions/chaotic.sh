import react from '@vitejs/plugin-react';
import { copyFileSync, mkdirSync } from 'node:fs';
import { defineConfig } from 'vite';

/** The stand-in server, in the order it's loaded. */
const SHOP = ['shop.js', 'story.js', 'setups.js', 'pause.js', 'crew.js', 'server.js'];

// The app with no server: `npm run sketch`. One script and one stylesheet, all
// by relative address, so what it makes opens from any folder or page.
export default defineConfig({
    base: './',
    // What a browser has only one of, the stand-in gives each app its own.
    define: { location: 'window.__place', history: 'window.__past', localStorage: 'window.__store', sessionStorage: 'window.__store', indexedDB: 'window.__shelf' },
    plugins: [react(), {
        name: 'page',
        closeBundle() { mkdirSync('sketch/out', { recursive: true }); for (const f of [...SHOP, 'index.html']) copyFileSync(`sketch/${f}`, `sketch/out/${f}`); },
    }],
    build: {
        outDir: 'sketch/out', emptyOutDir: true, target: 'es2022', cssCodeSplit: false, assetsInlineLimit: 1e7, modulePreload: false,
        rollupOptions: { input: 'src/main.tsx', output: { format: 'iife', entryFileNames: 'app.js', assetFileNames: 'app[extname]' } },
    },
});
