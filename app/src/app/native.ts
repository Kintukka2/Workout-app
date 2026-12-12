/**
 * Shell wiring for the Android package. Each part is best effort: if the
 * native side refuses, the app carries on exactly as it does in a browser.
 *
 * - Back closes the top sheet or dialog, else goes back one screen, else
 *   puts the app in the background.
 * - A rest timer that ends while the app is not on screen raises a system
 *   notification (the in-app cue cannot run while the WebView is paused).
 * - Once a day a backup file is written to `Documents/SOMA/auto/`, where it
 *   survives uninstalling the app. The newest seven are kept.
 */
import { useActiveWorkout } from '@/state'
import { closeTopOverlay, setNativeBack } from '@/ui/backClose'
import { isNative, nativeBridge, nativeDeleteFile, nativeListFiles, nativeSaveFile, type CapacitorBridge } from '@/ui/native'
import { setPlatformStatus } from '@/ui/platformStatus'

const REST_NOTIFICATION_ID = 4201
const REST_CHANNEL = 'rest'
const AUTO_FOLDER = 'auto'
const AUTO_KEEP = 7
const AUTO_EVERY_MS = 20 * 60 * 60 * 1000
const AUTO_STAMP_KEY = 'soma.autoBackupAt'

/** Call once before the app renders. Does nothing in a browser. */
export function initNative(): void {
  const cap = nativeBridge()
  if (!cap || !isNative()) return
  document.documentElement.dataset.native = 'android'
  wireBackButton(cap)
  wireRestNotification(cap)
  wireAutoBackup()
}

// ── Back ────────────────────────────────────────────────────────────────────

function wireBackButton(cap: CapacitorBridge): void {
  setNativeBack(true)
  cap.addListener('App', 'backButton', (data) => {
    if (closeTopOverlay()) return
    const canGoBack = (data as { canGoBack?: boolean } | null)?.canGoBack === true
    if (canGoBack) window.history.back()
    else void cap.nativePromise('App', 'minimizeApp').catch(() => undefined)
  })
}

// ── Rest timer ──────────────────────────────────────────────────────────────

function wireRestNotification(cap: CapacitorBridge): void {
  let channelReady = false
  let asked = false
  let scheduledFor: number | null = null

  const call = <T = unknown>(method: string, options?: unknown) => cap.nativePromise<T>('LocalNotifications', method, options)

  async function allowed(): Promise<boolean> {
    const state = await call<{ display: string }>('checkPermissions')
    if (state.display === 'granted') return true
    // Ask once per app start, the first time a rest is actually running.
    if (asked || state.display === 'denied') return false
    asked = true
    return (await call<{ display: string }>('requestPermissions')).display === 'granted'
  }

  async function sync(): Promise<void> {
    const rest = useActiveWorkout.getState().rest
    const pending = rest && rest.endsAt > Date.now() + 1500 ? rest.endsAt : null
    // While the app is on screen its own cue (sound, vibration) does the job.
    const wanted = pending !== null && document.visibilityState === 'hidden' ? pending : null
    if (wanted === scheduledFor) return
    try {
      if (scheduledFor !== null) await call('cancel', { notifications: [{ id: REST_NOTIFICATION_ID }] })
      scheduledFor = null
      if (wanted === null || !(await allowed())) return
      if (!channelReady) {
        await call('createChannel', {
          id: REST_CHANNEL,
          name: 'Rest timer',
          description: 'Tells you when a rest is over while SOMA is in the background.',
          importance: 4,
          visibility: 1,
          vibration: true,
        })
        channelReady = true
      }
      await call('schedule', {
        notifications: [
          {
            id: REST_NOTIFICATION_ID,
            title: 'Rest over',
            body: 'The next set is ready.',
            channelId: REST_CHANNEL,
            schedule: { at: new Date(wanted).toISOString(), allowWhileIdle: true },
            autoCancel: true,
          },
        ],
      })
      scheduledFor = wanted
    } catch {
      // No notification this time; the timer itself is unaffected.
    }
  }

  // Ask for permission while the app is still on screen: the system dialog
  // cannot be shown from the background.
  let warmed = false
  useActiveWorkout.subscribe((state) => {
    if (state.rest && !warmed) {
      warmed = true
      void allowed().catch(() => false)
    }
    void sync()
  })
  document.addEventListener('visibilitychange', () => void sync())
}

// ── Automatic backups ───────────────────────────────────────────────────────

function wireAutoBackup(): void {
  setPlatformStatus({ autoBackupAt: lastAutoBackupAt(), backupNow: () => autoBackup(true) })
  const run = () => void autoBackup().catch(() => undefined)
  // Not during start-up, and never while a workout is being logged.
  window.setTimeout(run, 20_000)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') run()
  })
}

function lastAutoBackupAt(): number {
  try {
    return Number(localStorage.getItem(AUTO_STAMP_KEY)) || 0
  } catch {
    return 0
  }
}

/** Write today's automatic backup if one is due. Resolves to the file's location, or null when nothing was written. */
export async function autoBackup(force = false): Promise<string | null> {
  if (!isNative()) return null
  if (!force && Date.now() - lastAutoBackupAt() < AUTO_EVERY_MS) return null
  if (useActiveWorkout.getState().workout && !force) return null

  const [{ exportBackup, serializeBackup, countDataRows, totalDataRows }, { format }] = await Promise.all([
    import('@/data/io'),
    import('date-fns'),
  ])
  // Nothing worth keeping yet.
  if (totalDataRows(await countDataRows()) === 0) return null

  // Photos and stored PDFs stay out: they would make every daily file large.
  const backup = await exportBackup({ includePhotos: false, includeAttachments: false })
  const blob = new Blob([serializeBackup(backup)], { type: 'application/json' })
  const saved = await nativeSaveFile(`soma-auto-${format(new Date(), 'yyyy-MM-dd')}.json`, blob, AUTO_FOLDER)
  try {
    localStorage.setItem(AUTO_STAMP_KEY, String(Date.now()))
  } catch {
    // Without the stamp the next start writes another one; harmless.
  }
  setPlatformStatus({ autoBackupAt: Date.now() })

  const files = await nativeListFiles(AUTO_FOLDER)
  const stale = files.filter((file) => file.name.startsWith('soma-auto-')).slice(0, -AUTO_KEEP)
  await Promise.all(stale.map((file) => nativeDeleteFile(`${AUTO_FOLDER}/${file.name}`).catch(() => undefined)))
  return saved.location
}
