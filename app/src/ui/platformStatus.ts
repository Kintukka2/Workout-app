/**
 * Facts about the platform that the shell knows and a screen may want to
 * show: the Android package's automatic backup, and how many exercise
 * pictures the installed web app holds for offline use. The shell publishes
 * them (`@/app/native`, `@/app/mediaWarmer`); screens only read.
 */
import { useSyncExternalStore } from 'react'

export interface PlatformStatus {
  /** Android package: when the last automatic backup file was written (epoch ms, 0 for never). */
  autoBackupAt?: number
  /** Android package: write an automatic backup now. Resolves to where it went, or null when there was nothing to save. */
  backupNow?: () => Promise<string | null>
  /** Installed web app: exercise pictures available offline, out of all the library has. */
  media?: { cached: number; total: number }
}

let status: PlatformStatus = {}
const listeners = new Set<() => void>()

/** Publish platform facts. Called by the shell. */
export function setPlatformStatus(patch: PlatformStatus): void {
  status = { ...status, ...patch }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const read = (): PlatformStatus => status

/** The current platform facts; re-renders when the shell publishes new ones. */
export function usePlatformStatus(): PlatformStatus {
  return useSyncExternalStore(subscribe, read, read)
}
