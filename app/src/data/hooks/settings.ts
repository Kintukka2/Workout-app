import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { completeSettings, DEFAULT_SETTINGS } from '../defaults'
import { onDataReset } from '../events'
import type { Settings } from '../types'

/** Last settings read from the database, shared by every `useSettings()` so screens never flash defaults. */
let cached: Settings | undefined

async function read(): Promise<Settings> {
  const settings = completeSettings(await db.settings.get('settings'))
  cached = settings
  return settings
}

/**
 * Read settings once before the first render, so that `useSettings()` returns
 * the stored values on the very first frame instead of defaults:
 *
 * ```ts
 * await preloadSettings()
 * createRoot(el).render(<App />)
 * ```
 */
export function preloadSettings(): Promise<Settings> {
  return read()
}

/**
 * The user's settings and profile, live. Always a complete object: defaults
 * until the database has answered (see `useSettingsLoaded()` if that
 * difference matters, as it does for the onboarding redirect).
 */
export function useSettings(): Settings {
  const settings = useLiveQuery(read, [], cached)
  // `cached` is read at render time on purpose. Each caller has its own live
  // query, and one of them answers first: without the shared value a component
  // could see `useSettingsLoaded()` turn true while its own `useSettings()`
  // still held the defaults for one render.
  return settings ?? cached ?? DEFAULT_SETTINGS
}

/**
 * False until settings have been read from the database at least once. Use
 * it to hold off decisions that depend on stored values, such as redirecting
 * to onboarding when `onboardedAt` is missing.
 */
export function useSettingsLoaded(): boolean {
  const settings = useLiveQuery(read, [], cached)
  return settings !== undefined || cached !== undefined
}

// After "delete all data" the cache must not hand out the old settings.
onDataReset(() => {
  cached = undefined
})

/** Test hook: forget the cached settings. */
export function __resetSettingsCacheForTests(): void {
  cached = undefined
}
