/**
 * Exercise pictures for the preview build. Instead of 1,400 small files the
 * preview carries one `media.json`: an array with one record per line,
 * `{ "p": "/media/ex/name.webp", "d": "<the image, base64>" }`. Each picture
 * becomes a blob URL the first time the library asks for it.
 */
import { setMediaResolver } from '@/data/library'

interface PackedPicture {
  /** The path the library stores for the picture. */
  p: string
  /** The WebP file, base64. */
  d: string
}

function toBlob(base64: string): Blob {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: 'image/webp' })
}

export async function loadMediaPack(): Promise<number> {
  const response = await fetch('./media.json')
  if (!response.ok) throw new Error(`media.json ${response.status}`)
  const pictures = (await response.json()) as PackedPicture[]
  const packed = new Map(pictures.map((picture) => [picture.p, picture.d]))
  const urls = new Map<string, string>()
  setMediaResolver((path) => {
    const known = urls.get(path)
    if (known) return known
    const data = packed.get(path)
    if (data === undefined) return undefined
    const url = URL.createObjectURL(toBlob(data))
    urls.set(path, url)
    // The text is not needed again once the picture exists as a blob.
    packed.delete(path)
    return url
  })
  return pictures.length
}
