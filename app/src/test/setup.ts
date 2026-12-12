/**
 * Vitest setup, loaded before every test file (see `vitest.config.ts`).
 *
 * - `fake-indexeddb/auto` puts an in-memory IndexedDB on the global scope, so
 *   the real Dexie database (`@/data/db`) works unchanged in tests.
 * - `@testing-library/jest-dom/vitest` adds DOM matchers (`toBeInTheDocument`
 *   and friends) for component tests.
 *
 * Each test file runs in its own module graph and therefore gets its own empty
 * database. Inside a file, call `resetDb()` from `@/test/db` in `beforeEach`
 * to start every test from a clean slate.
 */
import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
