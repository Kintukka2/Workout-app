/**
 * Object URLs for stored images (photos are Blobs in IndexedDB).
 *
 * A URL is made the first time a blob is rendered and shared by everything
 * that shows that blob, so an image is there on the first frame. It is
 * revoked shortly after the last user is gone, which also covers a render
 * that was thrown away before it mounted.
 */
import { useEffect } from 'react'

interface Entry {
  url: string
  users: number
  timer?: ReturnType<typeof setTimeout>
}

const entries = new WeakMap<Blob, Entry>()

/** How long an unused URL is kept, ms. Long enough to survive a remount. */
const LINGER = 1500

/** Revoke a URL nobody uses any more, after a pause. */
function scheduleRelease(blob: Blob, entry: Entry): void {
  clearTimeout(entry.timer)
  entry.timer = setTimeout(() => {
    if (entry.users > 0) return
    URL.revokeObjectURL(entry.url)
    entries.delete(blob)
  }, LINGER)
}

function entryFor(blob: Blob): Entry {
  let entry = entries.get(blob)
  if (!entry) {
    entry = { url: URL.createObjectURL(blob), users: 0 }
    entries.set(blob, entry)
    scheduleRelease(blob, entry)
  }
  return entry
}

/** Count a mounted user of a blob's URL. Returns the function that gives it up. */
function retain(blob: Blob): () => void {
  const entry = entryFor(blob)
  entry.users += 1
  clearTimeout(entry.timer)
  return () => {
    entry.users -= 1
    if (entry.users === 0) scheduleRelease(blob, entry)
  }
}

/** A URL for a stored image. `undefined` without a blob. */
export function useObjectUrl(blob: Blob | undefined | null): string | undefined {
  useEffect(() => (blob ? retain(blob) : undefined), [blob])
  return blob ? entryFor(blob).url : undefined
}
