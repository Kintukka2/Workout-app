import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/**
 * Unit-test configuration. Kept separate from `vite.config.ts` so the test run
 * does not load the Tailwind and PWA plugins, and so the two files can change
 * independently.
 *
 * - jsdom gives hooks and stores a DOM plus `localStorage`.
 * - `src/test/setup.ts` installs fake-indexeddb, so Dexie works in every test.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    // Dexie keeps IndexedDB connections open between tests; each file gets its
    // own worker and module graph, so files cannot see each other's data.
    isolate: true,
  },
})
