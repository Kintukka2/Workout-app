import { useSyncExternalStore } from 'react'
import { toDayString } from './format'

/**
 * The current local day as `YYYY-MM-DD`, kept current: it changes at midnight
 * and when the app comes back to the foreground on a later day. Use it
 * instead of calling `Date.now()` while rendering.
 */
export function useToday(): string {
  return useSyncExternalStore(subscribe, getToday, getToday)
}

let current = toDayString(Date.now())
const listeners = new Set<() => void>()
let timer: number | undefined

function getToday(): string {
  return current
}

function refresh(): void {
  const next = toDayString(Date.now())
  if (next !== current) {
    current = next
    for (const listener of listeners) listener()
  }
  schedule()
}

/** Wake up just after the next local midnight. */
function schedule(): void {
  window.clearTimeout(timer)
  const now = new Date()
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1)
  timer = window.setTimeout(refresh, Math.min(midnight.getTime() - now.getTime(), 2 ** 31 - 1))
}

function onVisible(): void {
  if (document.visibilityState === 'visible') refresh()
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) {
    refresh()
    document.addEventListener('visibilitychange', onVisible)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }
}
