/**
 * Haptic feedback through the Vibration API, behind one global switch.
 *
 *   haptics.tap()      a key, a button, a row
 *   haptics.select()   a value changed: segmented control, stepper, scrub
 *   haptics.success()  a set completed, a save
 *   haptics.warning()  a limit reached, a destructive confirm
 *   haptics.error()    something failed
 *
 * The switch is remembered in localStorage so it holds before settings load.
 * The settings screen calls `haptics.setEnabled()` when the preference changes.
 * Chrome only vibrates after the page has had a user gesture, which every call
 * here follows by nature.
 */

const STORAGE_KEY = 'soma.haptics'

type Pattern = number | number[]

const PATTERNS = {
  tap: 8,
  select: 12,
  success: [14, 50, 22],
  warning: [24, 70, 24],
  error: [34, 50, 34, 50, 34],
} as const satisfies Record<string, Pattern>

export type HapticKind = keyof typeof PATTERNS

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

// Reading `localStorage` can itself throw (a sandboxed frame), so the check lives inside readStored().
let enabled = readStored()

function supported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
}

/**
 * The browser only vibrates once the user has touched the page. Before that a
 * call is refused and logged as an error, which a toast shown at start-up
 * (the backup reminder, for one) would otherwise cause every time.
 */
function touched(): boolean {
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation
  return activation ? activation.hasBeenActive : true
}

function fire(pattern: Pattern): void {
  if (!enabled || !supported() || !touched()) return
  try {
    navigator.vibrate(pattern)
  } catch {
    // A blocked vibration must never break the interaction that asked for it.
  }
}

export const haptics = {
  tap: () => fire(PATTERNS.tap),
  select: () => fire(PATTERNS.select),
  success: () => fire(PATTERNS.success),
  warning: () => fire(PATTERNS.warning),
  error: () => fire(PATTERNS.error),

  /** Free-form pattern in milliseconds, for timers and countdowns. */
  pattern: (pattern: Pattern) => fire(pattern),

  /** Stop a vibration that is still running. */
  cancel: () => {
    if (supported() && touched()) navigator.vibrate(0)
  },

  isEnabled: () => enabled,
  isSupported: supported,

  setEnabled(next: boolean): void {
    enabled = next
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off')
    } catch {
      // Private mode: the switch still holds for this session.
    }
    if (!next) haptics.cancel()
  },
}
