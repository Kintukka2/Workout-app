/**
 * What Settings needs in place from the first frame, before any of its
 * screens (or the settings themselves) have loaded:
 *
 * - the in-app "reduce motion" switch, remembered in localStorage like the
 *   haptics and sound switches, and its stylesheet;
 * - the listener that keeps the browser's install offer for the Install screen;
 * - for an installed app, the request that its storage be kept.
 *
 * Imported for its side effects by `routes.tsx`, which the router loads at
 * start, and by `useApplyPreferences()`. Keep it tiny: no database, no UI.
 */
import { isStandalone } from './install/installPrompt'
import './motion.css'

const MOTION_STORAGE_KEY = 'soma.motion'

function writeMotionAttribute(reduce: boolean): void {
  if (typeof document === 'undefined') return
  if (reduce) document.documentElement.dataset.motion = 'reduce'
  else delete document.documentElement.dataset.motion
}

try {
  if (typeof localStorage !== 'undefined' && localStorage.getItem(MOTION_STORAGE_KEY) === 'reduce') writeMotionAttribute(true)
} catch {
  // Storage blocked: the attribute is set once settings arrive.
}

/** Set the in-app reduce-motion switch for this page and remember it for the next start. */
export function applyReducedMotion(reduce: boolean): void {
  writeMotionAttribute(reduce)
  try {
    if (reduce) localStorage.setItem(MOTION_STORAGE_KEY, 'reduce')
    else localStorage.removeItem(MOTION_STORAGE_KEY)
  } catch {
    // Private mode: the switch still holds for this session.
  }
}

/** True while the in-app switch is applied to this page. */
export function isReducedMotionApplied(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduce'
}

/**
 * An app opened from the home screen asks the browser to keep its storage.
 * Chrome grants that to installed apps without a prompt, so the data is no
 * longer the browser's to clear when the device runs low on space. In a
 * browser tab nothing is asked here: the Data screen has a button for it.
 */
async function keepStorageWhenInstalled(): Promise<void> {
  try {
    if (!isStandalone() || typeof navigator === 'undefined' || !navigator.storage?.persist) return
    if (await navigator.storage.persisted()) return
    await navigator.storage.persist()
  } catch {
    // Declined or unsupported: the app works the same, and the Data screen says where things stand.
  }
}

void keepStorageWhenInstalled()
