/**
 * Database helpers for tests.
 *
 * ```ts
 * beforeEach(async () => { await resetDb() })
 * ```
 */
import { db } from '@/data/db'

/** Empty every table of the app database. */
export async function resetDb(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })
}

/** Resolve after pending live queries and promise callbacks have had a chance to run. */
export function flush(ms = 0): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Poll until `check` returns a truthy value, or fail after `timeoutMs`. */
export async function waitUntil<T>(check: () => T | undefined | null | false, timeoutMs = 2000): Promise<T> {
  const started = Date.now()
  for (;;) {
    const value = check()
    if (value) return value
    if (Date.now() - started > timeoutMs) throw new Error('waitUntil: timed out')
    await flush(5)
  }
}
