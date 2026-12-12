/**
 * The browser's install prompt, kept for the Install screen.
 *
 * Chrome fires `beforeinstallprompt` once, early, when the app can be
 * installed. This module holds on to the event so that Settings > Install can
 * offer a button later. It is imported by `useApplyPreferences()`, which the
 * shell calls at start, so the listener is in place before the event fires.
 */
import { useSyncExternalStore } from 'react'

/** Not in lib.dom yet. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable'

export interface InstallState {
  /** The browser has offered to install the app and the offer is still open. */
  available: boolean
  /** The app was installed during this visit. */
  installed: boolean
  /** The app is running from the home screen (its own window, no browser chrome). */
  standalone: boolean
}

let deferred: BeforeInstallPromptEvent | null = null
let installed = false
let state: InstallState = { available: false, installed: false, standalone: false }
const listeners = new Set<() => void>()

/** True when the app runs from the home screen, in its own window. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return true
  if (typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: minimal-ui)').matches
}

function publish(): void {
  const next: InstallState = { available: deferred !== null, installed, standalone: isStandalone() }
  if (next.available === state.available && next.installed === state.installed && next.standalone === state.standalone) return
  state = next
  for (const listener of listeners) listener()
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Keep the offer for the Install screen instead of the browser's own banner,
    // which could otherwise appear in the middle of a set.
    event.preventDefault()
    deferred = event as BeforeInstallPromptEvent
    publish()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    installed = true
    publish()
  })
  if (typeof window.matchMedia === 'function') window.matchMedia('(display-mode: standalone)').addEventListener('change', publish)
  state = { available: false, installed: false, standalone: isStandalone() }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getState = (): InstallState => state

/** Whether the app can be installed right now, and whether it already is. */
export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, getState, getState)
}

/**
 * Show the browser's install dialog. Must be called from a tap. Resolves to
 * what the person chose, or `unavailable` when the browser has made no offer.
 */
export async function promptInstall(): Promise<InstallOutcome> {
  const event = deferred
  if (!event) return 'unavailable'
  // An offer can be used once.
  deferred = null
  try {
    await event.prompt()
    const choice = await event.userChoice
    if (choice.outcome === 'accepted') installed = true
    return choice.outcome
  } catch {
    return 'unavailable'
  } finally {
    publish()
  }
}
