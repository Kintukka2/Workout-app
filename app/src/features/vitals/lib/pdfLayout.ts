/**
 * Rebuilds the lines of a PDF page from its positioned text.
 *
 * A PDF holds words with coordinates, not lines and columns. Pathology
 * reports are tables, so the columns matter: this puts each piece of text
 * back at its horizontal position on a character grid, which keeps columns
 * apart by runs of spaces and keeps them aligned from line to line. The
 * result reads like the printed page and is what `parseLabReport()` takes.
 *
 * Pure: it works on plain `{ str, x, y, width, height }` records, so it can
 * be tested without a PDF.
 */

/** A run of text on a page. Coordinates are PDF points, y growing upwards. */
export interface PositionedText {
  str: string
  /** Left edge. */
  x: number
  /** Baseline. */
  y: number
  width: number
  height: number
}

function median(values: number[]): number | undefined {
  if (values.length === 0) return undefined
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

/**
 * The lines of a page, top to bottom, with columns kept apart by spaces. A
 * vertical gap wider than the usual line spacing becomes an empty line.
 */
export function layoutLines(items: readonly PositionedText[]): string[] {
  const texts = items.filter((item) => item.str.trim() !== '')
  if (texts.length === 0) return []

  // Width of one character: the grid everything is placed on.
  const charWidth = median(texts.filter((t) => t.str.length >= 2 && t.width > 0).map((t) => t.width / t.str.length)) ?? 5
  const height = median(texts.map((t) => t.height).filter((h) => h > 0)) ?? 10
  const tolerance = Math.max(2, height * 0.45)
  const left = Math.min(...texts.map((t) => t.x))

  // Group into lines by baseline.
  const lines: { y: number; items: PositionedText[] }[] = []
  for (const item of [...texts].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const line = lines.find((l) => Math.abs(l.y - item.y) <= tolerance)
    if (line) line.items.push(item)
    else lines.push({ y: item.y, items: [item] })
  }
  lines.sort((a, b) => b.y - a.y)

  const pitch = median(lines.slice(1).map((line, i) => (lines[i] as { y: number }).y - line.y).filter((gap) => gap < height * 3)) ?? height * 1.2

  const out: string[] = []
  lines.forEach((line, index) => {
    if (index > 0) {
      const gap = (lines[index - 1] as { y: number }).y - line.y
      if (gap > pitch * 1.5) out.push('')
    }
    let text = ''
    let end = left
    for (const item of [...line.items].sort((a, b) => a.x - b.x)) {
      const column = Math.round((item.x - left) / charWidth)
      const gap = item.x - end
      let spaces: number
      if (text === '') spaces = column
      else if (gap <= charWidth * 0.3) spaces = 0
      else if (gap < charWidth * 1.5) spaces = 1
      else spaces = Math.max(2, column - text.length)
      text += ' '.repeat(Math.max(0, spaces)) + item.str
      end = item.x + item.width
    }
    out.push(text.replace(/\s+$/, ''))
  })
  return out
}
