/**
 * Keeps the screen on, for the active workout and for timers.
 *
 *   const release = await wakeLock.request()   // later: release()
 *   useWakeLock(isWorkoutActive && settings.keepAwake)
 *
 * The browser drops a wake lock whenever the page is hidden, so this module
 * takes it again when the page comes back, for as long as someone still holds
 * a request. Requests are counted: two holders, one lock.
 */
import { useEffect } from 'react'

let sentinel: WakeLockSentinel | null = null
let holders = 0
let listening = false

function supported(): boolean {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return false
  // Inside a frame the feature can be switched off by policy. Asking anyway
  // would be refused and logged as an error on every workout.
  const policy = (document as Document & { featurePolicy?: { allowsFeature(name: string): boolean } }).featurePolicy
  try {
    return policy ? policy.allowsFeature('screen-wake-lock') : true
  } catch {
    return true
  }
}

async function acquire(): Promise<void> {
  if (!supported() || sentinel || document.visibilityState !== 'visible') return
  try {
    const next = await navigator.wakeLock.request('screen')
    if (holders === 0) {
      // Everyone let go while the request was in flight.
      void next.release().catch(() => {})
      return
    }
    sentinel = next
    next.addEventListener('release', () => {
      if (sentinel === next) sentinel = null
    })
  } catch {
    // Refused (battery saver, no permission): the app works without it.
  }
}

function onVisibility(): void {
  if (document.visibilityState === 'visible' && holders > 0) void acquire()
}

function listen(): void {
  if (listening || typeof document === 'undefined') return
  listening = true
  document.addEventListener('visibilitychange', onVisibility)
}

export const wakeLock = {
  isSupported: supported,

  /** True while the screen is actually being held awake. */
  isActive: () => sentinel !== null && !sentinel.released,

  /** Ask for the screen to stay on. Resolves to a function that gives the request back. */
  async request(): Promise<() => void> {
    holders += 1
    listen()
    await acquire()
    let released = false
    return () => {
      if (released) return
      released = true
      holders = Math.max(0, holders - 1)
      if (holders === 0 && sentinel) {
        const current = sentinel
        sentinel = null
        void current.release().catch(() => {})
      }
    }
  },
}

/** Hold the screen awake while `active` is true. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return
    let release: (() => void) | undefined
    let cancelled = false
    void wakeLock.request().then((fn) => {
      if (cancelled) fn()
      else release = fn
    })
    return () => {
      cancelled = true
      release?.()
    }
  }, [active])
}
