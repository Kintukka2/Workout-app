/**
 * Build of the live preview: the app as static files that run from any
 * folder inside a sandboxed frame. Differences from the normal build:
 *
 * - relative asset paths (`base: './'`), entry `app.html` (src/preview.tsx);
 * - no service worker (the plugin stays, disabled, so its virtual module resolves);
 * - `VITE_SOMA_PREVIEW` switches the router to memory history and the
 *   exercise media to relative URLs.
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
    rolldownOptions: { input: fileURLToPath(new URL('./app.html', import.meta.url)) },
  },
})
