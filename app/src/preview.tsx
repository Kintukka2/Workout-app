/**
 * Entry of the live preview build (`vite build --mode preview`): the same
 * app, started inside a sandboxed frame on sample data. See
 * `scripts/build-preview.mjs`.
 *
 * A sandboxed frame may have no working IndexedDB. The check and the
 * in-memory stand-in have to run before anything imports the database, so
 * this file imports nothing from the app statically.
 */
import '@/ui/styles.css'

function storageWorks(): Promise<boolean> {
  return new Promise((resolve) => {
    const giveUp = window.setTimeout(() => resolve(false), 2000)
    const answer = (ok: boolean) => {
      window.clearTimeout(giveUp)
      resolve(ok)
    }
    try {
      const request = indexedDB.open('soma-preview-probe')
      request.onsuccess = () => {
        request.result.close()
        answer(true)
      }
      request.onerror = () => answer(false)
      request.onblocked = () => answer(false)
    } catch {
      answer(false)
    }
  })
}

if (!(await storageWorks())) await import('fake-indexeddb/auto')

const { start } = await import('./preview/start')
await start()
