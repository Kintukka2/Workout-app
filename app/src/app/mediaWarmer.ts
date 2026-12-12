/**
 * Exercise pictures for offline use.
 *
 * The service worker caches each picture the first time it is shown
 * (`soma-media`, see vite.config.ts). A gym is where the signal is worst, so
 * once the installed web app is idle this fetches the rest in the background:
 * thumbnails first, then the stills, a few at a time. It stops when the
 * device goes offline or asks to save data, and picks up on the next start.
 *
 * The Android package and the live preview carry every file already, so this
 * does nothing there.
 */
import { ensureLibrary, getLibrarySnapshot } from '@/data/library'
import { isNative } from '@/ui/native'
import { setPlatformStatus } from '@/ui/platformStatus'

const CACHE = 'soma-media'
const DONE_KEY = 'soma.mediaWarmed'
const START_AFTER_MS = 12_000
const PARALLEL = 4

export interface MediaCacheStatus {
  cached: number
  total: number
}

function mediaUrls(): string[] {
  const thumbs: string[] = []
  const frames: string[] = []
  for (const exercise of getLibrarySnapshot().byId.values()) {
    const media = exercise.media
    if (!media) continue
    if (media.thumb) thumbs.push(media.thumb)
    if (media.anim) frames.push(media.anim)
    if (media.frames) frames.push(...media.frames)
  }
  return [...new Set([...thumbs, ...frames])]
}

function canWarm(): boolean {
  return (
    !isNative() &&
    !import.meta.env.VITE_SOMA_PREVIEW &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    typeof caches !== 'undefined'
  )
}

function shouldPause(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return !navigator.onLine || connection?.saveData === true
}

/** How many of the library's pictures are in the offline cache. `undefined` where there is no such cache. */
export async function mediaCacheStatus(): Promise<MediaCacheStatus | undefined> {
  if (!canWarm()) return undefined
  try {
    await ensureLibrary()
    const urls = mediaUrls()
    const cache = await caches.open(CACHE)
    const keys = new Set((await cache.keys()).map((request) => new URL(request.url).pathname))
    return { cached: urls.filter((url) => keys.has(new URL(url, location.href).pathname)).length, total: urls.length }
  } catch {
    return undefined
  }
}

async function warm(): Promise<void> {
  // Only once a service worker controls the page: without one nothing would read the cache.
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration?.active) return
  await ensureLibrary()
  const urls = mediaUrls()
  if (urls.length === 0) return
  const stamp = String(urls.length)
  try {
    if (localStorage.getItem(DONE_KEY) === stamp) return
  } catch {
    // No stamp: check the cache itself below.
  }

  const cache = await caches.open(CACHE)
  const have = new Set((await cache.keys()).map((request) => new URL(request.url).pathname))
  const missing = urls.filter((url) => !have.has(new URL(url, location.href).pathname))

  let next = 0
  let stopped = false
  const worker = async (): Promise<void> => {
    while (!stopped && next < missing.length) {
      if (shouldPause()) {
        stopped = true
        return
      }
      const url = missing[next++] as string
      try {
        const response = await fetch(url, { credentials: 'same-origin' })
        if (response.ok) await cache.put(url, response)
      } catch {
        // Offline mid-way, or out of space: leave the rest for next time.
        stopped = true
        return
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker))

  if (!stopped) {
    try {
      localStorage.setItem(DONE_KEY, stamp)
    } catch {
      // Harmless: the next start finds nothing missing.
    }
  }
}

async function publish(): Promise<void> {
  const media = await mediaCacheStatus()
  if (media) setPlatformStatus({ media })
}

/** Start the background fill a little after the app has opened. Safe to call anywhere; a no-op where it does not apply. */
export function warmMediaCache(): void {
  if (!canWarm()) return
  window.setTimeout(() => {
    void publish()
      .then(warm)
      .catch(() => undefined)
      .then(publish)
  }, START_AFTER_MS)
}
