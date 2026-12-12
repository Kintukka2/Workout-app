/**
 * Applies the saved preferences that live outside React: the haptics and
 * sound switches, the in-app "reduce motion" switch, and the reminder to back
 * up. Call it once, from the shell:
 *
 * ```tsx
 * // src/app/AppShell.tsx
 * const { reducedMotion } = useApplyPreferences()
 * ```
 *
 * It keeps following the settings afterwards, so a restore or "erase
 * everything" is picked up without a reload. Nothing here depends on the
 * router, so it can be called above or below the `RouterProvider`.
 *
 * Without the hook the app still starts with the switches as they were last
 * left (haptics, sound and reduce-motion each remember themselves in
 * localStorage; see ./startup.ts). What the hook adds is the database as the
 * source of truth, and the backup reminder.
 *
 * The return value is for `<MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>`:
 * CSS animations, transitions and page transitions are handled here, but
 * `motion/react` animations only follow the in-app switch if the shell passes
 * it on.
 *
 * This module is deliberately small (it sits in the main bundle): it must not
 * import the Settings screens, `@/data/io` or `@/data/seed`.
 */
import { useEffect } from 'react'
import { useSettings, useSettingsLoaded } from '@/data/hooks'
import { countDataRows } from '@/data/io/overview'
import { META_KEYS, metaRepo } from '@/data/repos'
import { useActiveWorkout } from '@/state'
import { haptics } from '@/ui/haptics'
import { sound } from '@/ui/sound'
import { toast } from '@/ui/toast'
import { backupStatus, describeDaysAgo, userDataRows } from './data/backupStatus'
import { reducedMotionOf } from './preferences'
import { applyReducedMotion } from './startup'

const REMINDED_AT_KEY = 'backupRemindedAt'
/** A due backup is mentioned at most this often. */
const REMIND_EVERY_MS = 3 * 86_400_000
/** Wait for the first screen to settle before saying anything. */
const REMIND_AFTER_MS = 6000

export interface ApplyPreferencesOptions {
  /**
   * Opens Settings > Data from the backup reminder, usually
   * `() => navigate('/settings/data')`. Without it the reminder loads that
   * address directly.
   */
  onOpenBackup?: () => void
}

export interface AppliedPreferences {
  /** The in-app "reduce motion" switch is on. */
  reducedMotion: boolean
}

export function useApplyPreferences(options: ApplyPreferencesOptions = {}): AppliedPreferences {
  const settings = useSettings()
  const loaded = useSettingsLoaded()
  const reducedMotion = reducedMotionOf(settings)

  // Until settings have loaded `useSettings()` returns defaults, which must
  // not overwrite the switches remembered from the last visit.
  useEffect(() => {
    if (loaded) haptics.setEnabled(settings.haptics)
  }, [loaded, settings.haptics])

  useEffect(() => {
    if (loaded) sound.setEnabled(settings.sound)
  }, [loaded, settings.sound])

  useEffect(() => {
    if (loaded) applyReducedMotion(reducedMotion)
  }, [loaded, reducedMotion])

  const { onOpenBackup } = options
  const firstUseAt = settings.createdAt
  useEffect(() => {
    if (!loaded) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      void remindToBackUp(firstUseAt, () => cancelled, onOpenBackup)
    }, REMIND_AFTER_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
    // Once per app start: the reminder must not repeat when a setting changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded])

  return { reducedMotion }
}

/**
 * Say that a backup is due, if it is and it has not been said in the last
 * few days. Resolves to whether the reminder was shown. Exported for tests;
 * the hook calls it once, a few seconds after the app starts.
 */
export async function remindToBackUp(firstUseAt: number, cancelled: () => boolean = () => false, onOpenBackup?: () => void): Promise<boolean> {
  try {
    const now = Date.now()
    const remindedAt = await metaRepo.get<number>(REMINDED_AT_KEY)
    if (remindedAt !== undefined && now - remindedAt < REMIND_EVERY_MS) return false
    const status = backupStatus({
      lastBackupAt: await metaRepo.get<number>(META_KEYS.lastBackupAt),
      firstUseAt,
      rows: userDataRows(await countDataRows()),
      demo: (await metaRepo.get<number>(META_KEYS.demoSeededAt)) !== undefined,
      now,
    })
    // Never interrupt a session, and stay quiet on the screen that already shows it.
    if (!status.due || cancelled() || useActiveWorkout.getState().workout) return false
    if (window.location.pathname.startsWith('/settings/data')) return false
    await metaRepo.set(REMINDED_AT_KEY, now)
    const since = status.daysSince ?? 0
    toast('Time to back up', {
      description: status.never
        ? 'Your data lives only on this device and has never been backed up.'
        : `The last backup was ${describeDaysAgo(since)}. Your data lives only on this device.`,
      duration: 9000,
      action: {
        label: 'Back up',
        onClick: () => {
          haptics.tap()
          if (onOpenBackup) onOpenBackup()
          else window.location.assign('/settings/data')
        },
      },
    })
    return true
  } catch {
    // A reminder is never worth an error.
    return false
  }
}
