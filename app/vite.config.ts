import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/*
 * Three builds come from this source:
 *
 *   vite build                the installable web app, with its service worker
 *   vite build --mode native  the files that go into the Android package (../mobile);
 *                             the package holds every file, so no service worker
 *   vite.preview.config.ts    the self-contained preview on sample data
 */
// https://vite.dev/config/
export default defineConfig(({ command, mode }) => ({
  define:
    command === 'build'
      ? { 'import.meta.env.VITE_SOMA_BUILD': JSON.stringify(new Date().toISOString().slice(0, 10)) }
      : {},
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      disable: mode === 'native',
      // The app asks before reloading into a new build (src/app/UpdatePrompt.tsx).
      registerType: 'prompt',
      injectRegister: false,
      // Icons and the favicon are already matched by `workbox.globPatterns` below.
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: 'SOMA',
        short_name: 'SOMA',
        description: 'Training, body and health in one local-first app.',
        lang: 'en',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'portrait',
        theme_color: '#000000',
        background_color: '#000000',
        categories: ['health', 'fitness', 'sports'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/monochrome-512.png', sizes: '512x512', type: 'image/png', purpose: 'monochrome' },
        ],
        shortcuts: [
          {
            name: 'Start workout',
            short_name: 'Workout',
            url: '/workout',
            icons: [{ src: '/icons/shortcut-workout.png', sizes: '96x96', type: 'image/png' }],
          },
          {
            name: 'Log weight',
            short_name: 'Weight',
            url: '/body/weight',
            icons: [{ src: '/icons/shortcut-weight.png', sizes: '96x96', type: 'image/png' }],
          },
          {
            name: 'Add food',
            short_name: 'Food',
            url: '/fuel/add',
            icons: [{ src: '/icons/shortcut-food.png', sizes: '96x96', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        // Precache the shell: code, styles, fonts, icons and static data.
        // Exercise media is large and fetched on demand instead (below).
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,json}'],
        globIgnores: ['media/**'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/media\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            // Exercise stills and animations: cache first, they never change in place.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/media/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'soma-media',
              expiration: { maxEntries: 4000, maxAgeSeconds: 60 * 60 * 24 * 365, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [0, 200] },
              rangeRequests: true,
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
}))
