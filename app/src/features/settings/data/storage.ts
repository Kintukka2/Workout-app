/**
 * Browser storage facts for the Data screen: how much space the app uses,
 * whether the browser has promised to keep it, and asking for that promise.
 *
 * Storage that is not persistent may be cleared by the browser when the
 * device runs low on space. Chrome grants persistence without a prompt when
 * the app is installed to the home screen (among other signals), and
 * otherwise declines silently.
 */
import { useCallback, useEffect, useState } from 'react'

export interface StorageFacts {
  /** The Storage API exists in this browser. */
  supported: boolean
  /** Bytes used by this app: database, cached shell and media. */
  usage?: number
  /** Bytes the browser is prepared to give this app. */
  quota?: number
  /** The browser will not clear this app's storage on its own. */
  persisted?: boolean
}

function storageManager(): StorageManager | undefined {
  return typeof navigator !== 'undefined' && navigator.storage ? navigator.storage : undefined
}

export async function readStorageFacts(): Promise<StorageFacts> {
  const manager = storageManager()
  if (!manager) return { supported: false }
  const facts: StorageFacts = { supported: true }
  try {
    const estimate = await manager.estimate()
    if (estimate.usage !== undefined) facts.usage = estimate.usage
    if (estimate.quota !== undefined) facts.quota = estimate.quota
  } catch {
    // Some browsers refuse the estimate in private mode; the rest still works.
  }
  try {
    if (typeof manager.persisted === 'function') facts.persisted = await manager.persisted()
  } catch {
    // Leave it unknown.
  }
  return facts
}

/** Ask the browser to keep the app's storage. Resolves to whether it agreed. */
export async function requestPersistence(): Promise<boolean> {
  const manager = storageManager()
  if (!manager || typeof manager.persist !== 'function') return false
  try {
    return await manager.persist()
  } catch {
    return false
  }
}

/**
 * Storage facts, read when the screen opens. Call `refresh()` after anything
 * that changes them (an import, an erase, a persistence request). The key
 * lets a screen re-read when its data changes: pass a number that changes.
 */
export function useStorageFacts(refreshKey: unknown = 0): { facts: StorageFacts | undefined; refresh: () => void } {
  const [facts, setFacts] = useState<StorageFacts | undefined>(undefined)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let cancelled = false
    void readStorageFacts().then((next) => {
      if (!cancelled) setFacts(next)
    })
    return () => {
      cancelled = true
    }
  }, [tick, refreshKey])
  const refresh = useCallback(() => setTick((n) => n + 1), [])
  return { facts, refresh }
}
