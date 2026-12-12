/**
 * Turns the positioned text runs of a PDF page into plain text that keeps the
 * page's layout, the way `pdftotext -layout` does: runs on one baseline form
 * one line, and each run starts at a column that follows its horizontal
 * position, so a value printed under a label is also under it in the text.
 *
 * The report parsers read this text. Keeping the geometry step separate and
 * pure means the parsers can be tested on text fixtures, and this function on
 * a handful of positioned runs.
 */

/** One run of text as a PDF reader reports it. Units are PDF points; the origin is the bottom-left corner. */
export interface PdfTextRun {
  str: string
  /** Left edge. */
  x: number
  /** Baseline. */
  y: number
  width: number
  /** Font size. */
  height: number
}

/** Page units per text column. Narrower than any glyph a report is set in, so runs keep their place. */
const COLUMN_WIDTH = 2.5

/** A gap of at least this many font sizes starts a new cell (two or more spaces). */
const CELL_GAP = 1
/** A gap below this many font sizes is no gap: the runs are one word. */
const WORD_GAP = 0.15

interface Line {
  /** Span of the tallest run, which stands for the line. */
  bottom: number
  top: number
  height: number
  runs: PdfTextRun[]
}

/**
 * Group runs into lines. A run joins a line when half of its height (or of the
 * line's, whichever is smaller) overlaps it, which keeps superscripts and small
 * print set beside a larger value on the line they belong to.
 */
function toLines(runs: readonly PdfTextRun[]): Line[] {
  const sorted = [...runs].sort((a, b) => b.y - a.y || a.x - b.x)
  const lines: Line[] = []
  for (const run of sorted) {
    const bottom = run.y
    const top = run.y + run.height
    let home: Line | undefined
    // Lines are opened from the top of the page down, so only the latest can still take a run.
    for (let i = lines.length - 1; i >= 0 && i >= lines.length - 4; i--) {
      const line = lines[i]
      const overlap = Math.min(top, line.top) - Math.max(bottom, line.bottom)
      if (overlap >= 0.5 * Math.min(run.height, line.height)) {
        home = line
        break
      }
    }
    if (!home) {
      lines.push({ bottom, top, height: run.height, runs: [run] })
    } else {
      home.runs.push(run)
      if (run.height > home.height) Object.assign(home, { bottom, top, height: run.height })
    }
  }
  return lines.sort((a, b) => b.bottom - a.bottom)
}

function lineText(runs: readonly PdfTextRun[], columnWidth: number): string {
  const ordered = [...runs].sort((a, b) => a.x - b.x)
  let text = ''
  let end = 0
  let size = 0
  for (const run of ordered) {
    const str = run.str.replace(/\s+/g, ' ')
    if (text === '') {
      text = ' '.repeat(Math.max(0, Math.round(run.x / columnWidth))) + str.trimStart()
    } else {
      const gap = run.x - end
      const em = Math.min(run.height, size)
      if (gap >= CELL_GAP * em) {
        const base = text.trimEnd()
        const column = Math.round(run.x / columnWidth)
        text = base + ' '.repeat(Math.max(2, column - base.length)) + str.trimStart()
      } else if (gap < WORD_GAP * em || text.endsWith(' ') || str.startsWith(' ')) {
        text += str
      } else {
        text += ' ' + str
      }
    }
    end = run.x + run.width
    size = run.height
  }
  return text.trimEnd()
}

export interface LayoutOptions {
  /** Page units per text column. Default 2.5. */
  columnWidth?: number
}

/** Lay one page out as text, top line first. Runs that are empty or have no size are ignored. */
export function layoutPage(runs: readonly PdfTextRun[], options: LayoutOptions = {}): string {
  const visible = runs.filter((run) => run.str.trim() !== '' && run.height > 0 && Number.isFinite(run.x) && Number.isFinite(run.y))
  return toLines(visible)
    .map((line) => lineText(line.runs, options.columnWidth ?? COLUMN_WIDTH))
    .join('\n')
}

/** Pages are separated by a form feed, as `pdftotext` does. */
export const PAGE_BREAK = '\f'

export function layoutPages(pages: readonly (readonly PdfTextRun[])[], options: LayoutOptions = {}): string {
  return pages.map((page) => layoutPage(page, options)).join(`\n${PAGE_BREAK}`)
}
