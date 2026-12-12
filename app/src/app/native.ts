/**
 * The Android package (`mobile/`) runs this same web app inside the system
 * WebView through Capacitor. Nothing from Capacitor is bundled: its native
 * bridge injects `window.Capacitor`, and the few native calls the app needs
 * go through that object directly. In a browser every function here is a
 * no-op or reports that it did nothing.
 */
import { closeTopOverlay, setNativeBack } from '@/ui/backClose'

interface CapacitorBridge {
  isNativePlatform?: () => boolean
  nativePromise: <T = unknown>(plugin: string, method: string, options?: unknown) => Promise<T>
  addListener: (plugin: string, event: string, callback: (data: unknown) => void) => { remove: () => Promise<void> }
}

function bridge(): CapacitorBridge | undefined {
  return (globalThis as { Capacitor?: CapacitorBridge }).Capacitor
}

/** True inside the Android package, false in any browser. */
export function isNative(): boolean {
  return bridge()?.isNativePlatform?.() === true
}

/** Folder inside the phone's Documents where exports and automatic backups go. */
export const NATIVE_FOLDER = 'SOMA'

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'))
    reader.onload = () => {
      const url = String(reader.result)
      resolve(url.slice(url.indexOf(',') + 1))
    }
    reader.readAsDataURL(blob)
  })
}

export interface NativeSaveResult {
  /** Where the file went, in words for a toast: `Documents/SOMA/name.json`. */
  location: string
  /** The file's native URI, for sharing. */
  uri: string
}

/**
 * Write a file to `Documents/SOMA/` on the phone, where the Files app shows
 * it and where it survives uninstalling the app. Falls back to the app's
 * cache if the shared folder refuses. Throws outside the Android package.
 */
export async function nativeSaveFile(name: string, blob: Blob, subfolder?: string): Promise<NativeSaveResult> {
  const cap = bridge()
  if (!cap || !isNative()) throw new Error('Not running in the Android package')
  const data = await toBase64(blob)
  const path = [NATIVE_FOLDER, subfolder, name].filter(Boolean).join('/')
  try {
    const written = await cap.nativePromise<{ uri: string }>('Filesystem', 'writeFile', {
      path,
      data,
      directory: 'DOCUMENTS',
      recursive: true,
    })
    return { location: `Documents/${path}`, uri: written.uri }
  } catch {
    const written = await cap.nativePromise<{ uri: string }>('Filesystem', 'writeFile', {
      path: name,
      data,
      directory: 'CACHE',
      recursive: true,
    })
    return { location: 'the app cache', uri: written.uri }
  }
}

/** Open Android's share sheet for a file written by `nativeSaveFile`. Resolves false if it was dismissed. */
export async function nativeShareFile(uri: string, title: string): Promise<boolean> {
  const cap = bridge()
  if (!cap || !isNative()) return false
  try {
    await cap.nativePromise('Share', 'share', { title, files: [uri], dialogTitle: title })
    return true
  } catch {
    return false
  }
}

/** Remove a file written by `nativeSaveFile` (used to prune old automatic backups). */
export async function nativeDeleteFile(path: string): Promise<void> {
  const cap = bridge()
  if (!cap || !isNative()) return
  await cap.nativePromise('Filesystem', 'deleteFile', { path: `${NATIVE_FOLDER}/${path}`, directory: 'DOCUMENTS' })
}

/** File names in a subfolder of `Documents/SOMA/`, oldest first. Empty outside the Android package. */
export async function nativeListFiles(subfolder: string): Promise<{ name: string; mtime: number; size: number }[]> {
  const cap = bridge()
  if (!cap || !isNative()) return []
  try {
    const listing = await cap.nativePromise<{ files: { name: string; mtime: number; size: number; type: string }[] }>(
      'Filesystem',
      'readdir',
      { path: `${NATIVE_FOLDER}/${subfolder}`, directory: 'DOCUMENTS' },
    )
    return listing.files
      .filter((file) => file.type === 'file')
      .map(({ name, mtime, size }) => ({ name, mtime, size }))
      .sort((a, b) => a.mtime - b.mtime)
  } catch {
    return []
  }
}

/**
 * Wire the native shell's Back button: close the top overlay, else go back
 * one screen, else put the app in the background. Call once at start-up.
 */
export function initNative(): void {
  const cap = bridge()
  if (!cap || !isNative()) return
  document.documentElement.dataset.native = 'android'
  setNativeBack(true)
  cap.addListener('App', 'backButton', (data) => {
    if (closeTopOverlay()) return
    const canGoBack = (data as { canGoBack?: boolean } | null)?.canGoBack === true
    if (canGoBack) window.history.back()
    else void cap.nativePromise('App', 'minimizeApp').catch(() => undefined)
  })
}
