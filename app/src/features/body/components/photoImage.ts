/**
 * Prepares a picked or captured photo for storage: a copy small enough to
 * keep hundreds of them on a phone, and a thumbnail for grids. Everything
 * happens on the device.
 */

/** Long edge of the stored photo, px. Enough to fill the screen at 3x. */
const FULL_EDGE = 2000
/** Long edge of the thumbnail, px. */
const THUMB_EDGE = 480
/** Files at or under this size that already fit are stored as they are. */
const KEEP_BYTES = 1_500_000

export interface PreparedPhoto {
  blob: Blob
  thumb?: Blob
  width?: number
  height?: number
}

function draw(source: ImageBitmap, edge: number, quality: number): Promise<Blob | null> {
  const scale = Math.min(1, edge / Math.max(source.width, source.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(source.width * scale))
  canvas.height = Math.max(1, Math.round(source.height * scale))
  const context = canvas.getContext('2d')
  if (!context) return Promise.resolve(null)
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

/**
 * Downscale a photo and make its thumbnail. A file the browser cannot decode
 * is stored untouched, without a thumbnail.
 */
export async function preparePhoto(file: Blob): Promise<PreparedPhoto> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return { blob: file }
  }
  try {
    const { width, height } = bitmap
    const fits = Math.max(width, height) <= FULL_EDGE && file.size <= KEEP_BYTES
    const full = fits ? file : ((await draw(bitmap, FULL_EDGE, 0.88)) ?? file)
    const thumb = (await draw(bitmap, THUMB_EDGE, 0.8)) ?? undefined
    const scale = fits ? 1 : Math.min(1, FULL_EDGE / Math.max(width, height))
    return { blob: full, thumb, width: Math.round(width * scale), height: Math.round(height * scale) }
  } finally {
    bitmap.close()
  }
}
