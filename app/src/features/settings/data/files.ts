/**
 * Getting files out of the app and into it: the browser's download, the
 * system share sheet where it takes files, and reading a chosen file.
 *
 * In the Android package neither a download nor the web share sheet exists;
 * `@/ui/files` writes to `Documents/SOMA/` and opens the system share sheet
 * there. `saveExport` and `shareBlob` cover both.
 */
import { saveBlob, savesToDocuments, shareSavedFile } from '@/ui/files'

/**
 * Save an export where the user will find it. Resolves to a sentence for the
 * toast: `soma-backup.json is in Downloads`, or where it went in Documents.
 */
export async function saveExport(blob: Blob, fileName: string): Promise<string> {
  const saved = await saveBlob(blob, fileName)
  return savesToDocuments() ? `Saved to ${saved.location}` : `${fileName} is in Downloads`
}

/** True when `shareBlob` can offer this file to other apps. */
export function canShareFile(blob: Blob, fileName: string): boolean {
  return savesToDocuments() || shareableFile(blob, fileName) !== undefined
}

/** Save a Blob through the browser's download (it lands in Downloads on Android). */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.append(link)
  link.click()
  link.remove()
  // The download reads the URL asynchronously: give it time before revoking.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

function asFile(blob: Blob, fileName: string, type = blob.type || 'application/octet-stream'): File {
  return new File([blob], fileName, { type })
}

function canShare(file: File): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false
  try {
    return navigator.canShare({ files: [file] })
  } catch {
    return false
  }
}

/**
 * The file as the share sheet will take it, or `undefined` when it will not
 * take it at all.
 *
 * Chrome shares a fixed list of file kinds, and JSON is not on it, so a
 * backup that cannot be shared as `.json` is offered as the same text in a
 * `.txt` file. Restore reads a backup by its content, whatever it is called.
 */
export function shareableFile(blob: Blob, fileName: string): File | undefined {
  const file = asFile(blob, fileName)
  if (canShare(file)) return file
  if (/\.json$/i.test(fileName)) {
    const asText = asFile(blob, fileName.replace(/\.json$/i, '.txt'), 'text/plain')
    if (canShare(asText)) return asText
  }
  return undefined
}

export type ShareOutcome = { status: 'shared'; fileName: string } | { status: 'cancelled' } | { status: 'unsupported' }

/**
 * Hand a file to the system share sheet (Drive, e-mail, a messenger). Must be
 * called from a tap. `cancelled` means the sheet was dismissed.
 */
export async function shareBlob(blob: Blob, fileName: string, title: string): Promise<ShareOutcome> {
  if (savesToDocuments()) {
    // The Android package: write the file, then hand it to the system share sheet.
    try {
      const saved = await saveBlob(blob, fileName)
      return (await shareSavedFile(saved, title)) ? { status: 'shared', fileName } : { status: 'cancelled' }
    } catch {
      return { status: 'unsupported' }
    }
  }
  const file = shareableFile(blob, fileName)
  if (!file) return { status: 'unsupported' }
  try {
    await navigator.share({ files: [file], title })
    return { status: 'shared', fileName: file.name }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return { status: 'cancelled' }
    return { status: 'unsupported' }
  }
}

/** `1.2 MB`, `640 KB`, `12 GB`: a byte count for reading, not for arithmetic. */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return '–'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = Math.max(0, bytes)
  let index = 0
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024
    index += 1
  }
  const decimals = index === 0 || value >= 100 ? 0 : value >= 10 ? 1 : 2
  // Drop trailing zeros: 1.00 MB reads as 1 MB.
  return `${Number(value.toFixed(decimals))} ${units[index] as string}`
}

/** `soma-workouts-2026-12-12.csv` */
export function workoutsCsvFileName(day: string): string {
  return `soma-workouts-${day}.csv`
}
