/**
 * Getting a file out of the app.
 *
 * In a browser that is a download, or a new tab for something to look at.
 * The Android package can do neither (its WebView ignores downloads and
 * blocks new windows), so there the file is written to `Documents/SOMA/` and
 * can be handed to the system share sheet.
 *
 * Every export in the app goes through `saveBlob`; every "open the original"
 * goes through `openBlob`.
 */
import { isNative, nativeSaveFile, nativeShareFile } from './native'

export interface SavedFile {
  /** Where it went, in words for a toast: `Downloads` or `Documents/SOMA/soma-backup.json`. */
  location: string
  /** Set in the Android package: the file's URI, for `shareSavedFile`. */
  uri?: string
}

function clickLink(properties: Partial<HTMLAnchorElement>, url: string): void {
  const link = Object.assign(document.createElement('a'), { href: url, rel: 'noopener', ...properties })
  link.style.display = 'none'
  document.body.append(link)
  link.click()
  link.remove()
  // The browser reads the URL asynchronously: give it time before revoking.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Save a file where the user will find it. Call from a tap. */
export async function saveBlob(blob: Blob, fileName: string, options: { subfolder?: string } = {}): Promise<SavedFile> {
  if (isNative()) {
    const saved = await nativeSaveFile(fileName, blob, options.subfolder)
    return { location: saved.location, uri: saved.uri }
  }
  clickLink({ download: fileName }, URL.createObjectURL(blob))
  return { location: 'Downloads' }
}

/** Offer a file saved by `saveBlob` to other apps. Only does something in the Android package. */
export function shareSavedFile(saved: SavedFile, title: string): Promise<boolean> {
  return saved.uri ? nativeShareFile(saved.uri, title) : Promise.resolve(false)
}

/**
 * Show a stored document (a scan or lab report PDF, a photo) outside the app:
 * a new tab in a browser, the share sheet's "open with" in the Android
 * package. Call from a tap.
 */
export async function openBlob(blob: Blob, fileName: string): Promise<void> {
  if (isNative()) {
    const saved = await nativeSaveFile(fileName, blob, 'originals')
    await nativeShareFile(saved.uri, fileName)
    return
  }
  clickLink({ target: '_blank' }, URL.createObjectURL(blob))
}

/** True in the Android package: exports are files in `Documents/SOMA/`, not downloads. */
export function savesToDocuments(): boolean {
  return isNative()
}
