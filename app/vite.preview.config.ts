/**
 * Build of the live preview: the app as a handful of static files that run
 * from any folder inside a sandboxed frame. Differences from the normal build:
 *
 * - one script and one stylesheet with fixed names (`assets/app.js`,
 *   `assets/app.css`), loaded by `preview/app.html` with relative paths;
 * - no service worker (the plugin stays, disabled, so its virtual module resolves);
 * - `VITE_SOMA_PREVIEW` switches the router to memory history.
 *
 *   node scripts/build-preview.mjs
 */
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  // Nothing from public/ belongs in the preview: its pictures are packed by the build script.
  publicDir: false,
  plugins: [react(), tailwindcss(), VitePWA({ disable: true })],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  define: {
    'import.meta.env.VITE_SOMA_PREVIEW': JSON.stringify('1'),
    'import.meta.env.VITE_SOMA_BUILD': JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  build: {
    outDir: 'dist-preview',
    emptyOutDir: true,
    cssCodeSplit: false,
    rolldownOptions: {
      input: fileURLToPath(new URL('./src/preview.tsx', import.meta.url)),
      output: {
        codeSplitting: false,
        entryFileNames: 'assets/app.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: (asset) => (asset.names.some((name) => name.endsWith('.css')) ? 'assets/app.css' : 'assets/[name][extname]'),
      },
    },
  },
})
