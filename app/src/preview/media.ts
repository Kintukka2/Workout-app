/**
 * Exercise pictures for the preview build. Instead of 1,400 small files the
 * preview carries one `media.pack` (the images end to end) and
 * `media.index.json` (`{ "/media/ex/name.webp": [offset, length] }`). Each
 * picture becomes a blob URL over its slice of the pack: no copying, and
 * nothing is decoded until an `<img>` asks for it.
 */
import { setMediaResolver } from '@/data/library'

export async function loadMediaPack(): Promise<number> {
  const [pack, index] = await Promise.all([
    fetch('./media.pack').then((response) => (response.ok ? response.blob() : Promise.reject(new Error(`media.pack ${response.status}`)))),
    fetch('./media.index.json').then((response) => (response.ok ? (response.json() as Promise<Record<string, [number, number]>>) : Promise.reject(new Error(`media.index.json ${response.status}`)))),
  ])
  const urls = new Map<string, string>()
  setMediaResolver((path) => {
    const known = urls.get(path)
    if (known) return known
    const entry = index[path]
    if (!entry) return undefined
    const url = URL.createObjectURL(pack.slice(entry[0], entry[0] + entry[1], 'image/webp'))
    urls.set(path, url)
    return url
  })
  return Object.keys(index).length
}
