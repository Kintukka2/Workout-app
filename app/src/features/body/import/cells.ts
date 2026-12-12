/**
 * Reading laid-out report text: lines split into cells with their columns,
 * and the small value grammars the report parsers share.
 */
import { setAt } from '../scan/paths'
import type { ScanDoc, ScanFlag, ScanIssue } from '../scan/model'

/** A run of text on a line, separated from its neighbours by two or more spaces. */
export interface Cell {
  text: string
  /** Column of the first character. */
  col: number
  /** Column after the last character. */
  end: number
  line: number
}

/** A number as reports print it: `47.6`, `-1.2`, `4,750`. */
export const NUMBER = String.raw`-?\d[\d,]*(?:\.\d+)?`

/** A value cell: a number, an optional unit, an optional status word after a slash. */
export const VALUE = new RegExp(String.raw`^(${NUMBER})\s*(%|kcal|cm2|cm|kg|lbs?|g)?(?:\s*\/\s*([A-Za-z][A-Za-z ]*?))?$`, 'i')

/** A bracketed or parenthesised annotation: `[43.1 - 52.7]`, `[ 22.6% ]`, `(Less than 88 cm)`. */
export const NOTE = /^(\[.*\]|\(.*\))$/

/** Read a printed number. A comma groups thousands (`4,750`). */
export function toNumber(text: string | undefined): number | undefined {
  if (text === undefined) return undefined
  const cleaned = text.trim().replace(/,(?=\d{3}(?:\D|$))/g, '')
  if (!/^-?\d+(?:\.\d+)?$/.test(cleaned)) return undefined
  const value = Number(cleaned)
  return Number.isFinite(value) ? value : undefined
}

/**
 * Split a line into cells. A bracketed annotation that follows a value with
 * one space or none (`8.31 / High [4.91 - 8.1]`) becomes a cell of its own.
 */
export function cellsOf(line: string, lineIndex: number): Cell[] {
  const cells: Cell[] = []
  const pattern = /\S(?:[^\s]| (?! ))*/g // text up to the next run of two spaces, a tab or the line end
  for (const match of line.matchAll(pattern)) {
    const text = match[0].trimEnd()
    const col = match.index
    const split = /^(.*?\S)\s?(\[.*\]|\(.*\))$/.exec(text)
    if (split && VALUE.test(split[1])) {
      cells.push({ text: split[1], col, end: col + split[1].length, line: lineIndex })
      const noteCol = col + text.length - split[2].length
      cells.push({ text: split[2], col: noteCol, end: col + text.length, line: lineIndex })
    } else {
      cells.push({ text, col, end: col + text.length, line: lineIndex })
    }
  }
  return cells
}

/** A status word as printed, normalised. */
export function toFlag(word: string | undefined): ScanFlag | undefined {
  const text = word?.trim().toLowerCase()
  if (!text) return undefined
  if (text.startsWith('under') || text === 'low') return 'under'
  if (text === 'optimal' || text === 'normal') return 'optimal'
  if (text.startsWith('over')) return 'over'
  if (text === 'high') return 'high'
  if (text === 'balanced') return 'balanced'
  return undefined
}

/** A value cell taken apart. */
export interface ReadValue {
  value: number
  unit?: string
  flag?: ScanFlag
  /** The status word as printed, when there is one this parser does not know. */
  flagText?: string
}

export function readValue(text: string): ReadValue | undefined {
  const match = VALUE.exec(text.trim())
  if (!match) return undefined
  const value = toNumber(match[1])
  if (value === undefined) return undefined
  const out: ReadValue = { value }
  if (match[2]) out.unit = match[2].toLowerCase()
  if (match[3]) {
    const flag = toFlag(match[3])
    if (flag) out.flag = flag
    else out.flagText = match[3].trim()
  }
  return out
}

/** `[43.1 - 52.7]` as a pair. */
export function readRange(text: string | undefined): { low: number; high: number } | undefined {
  const match = text && new RegExp(String.raw`^\[\s*(${NUMBER})\s*[-–]\s*(${NUMBER})\s*\]$`).exec(text.trim())
  if (!match) return undefined
  const low = toNumber(match[1])
  const high = toNumber(match[2])
  return low !== undefined && high !== undefined ? { low, high } : undefined
}

/** `[ 22.6% ]` as a number. */
export function readShare(text: string | undefined): number | undefined {
  const match = text && new RegExp(String.raw`^\[\s*(${NUMBER})\s*%\s*\]$`).exec(text.trim())
  return match ? toNumber(match[1]) : undefined
}

/** What a parser has gathered: the scan so far, which fields it filled and what looks doubtful. */
export interface Collector {
  doc: ScanDoc
  found: Set<string>
  issues: ScanIssue[]
  /** Printed values that are not stored (shares, summary figures), kept for cross-checks. */
  printed: Record<string, number>
  /** Set a field and mark it found. `undefined` is ignored. */
  set: (id: string, value: unknown) => void
  /** Record a printed status word for a field. */
  flag: (fieldId: string, flag: ScanFlag | undefined) => void
  /** Note that a field needs a look. */
  check: (field: string, message: string) => void
  /** Keep a printed value that has no field of its own. */
  note: (id: string, value: number | undefined) => void
}

export function createCollector(doc: ScanDoc): Collector {
  const collector: Collector = {
    doc,
    found: new Set(),
    issues: [],
    printed: {},
    set(id, value) {
      if (value === undefined || (typeof value === 'number' && !Number.isFinite(value))) return
      collector.doc = setAt(collector.doc, id, value)
      collector.found.add(id)
    },
    flag(fieldId, flag) {
      if (!flag) return
      const flags = { ...collector.doc.report?.flags, [fieldId]: flag }
      collector.doc = { ...collector.doc, report: { ...collector.doc.report, flags } }
      collector.found.add(`flag:${fieldId}`)
    },
    check(field, message) {
      if (!collector.issues.some((issue) => issue.field === field && issue.message === message)) {
        collector.issues.push({ field, level: 'check', message })
      }
    },
    note(id, value) {
      if (value === undefined) return
      collector.printed[id] = value
      collector.found.add(id)
    },
  }
  return collector
}

/** The result of reading one report. */
export interface ParsedScan {
  kind: 'evolt' | 'dexa'
  /** The scan as it would be stored. */
  doc: ScanDoc
  /** Ids of everything the report gave: fields, `flag:<field>` status words, `share:<field>` printed shares. */
  found: string[]
  /** Ids this layout normally prints that could not be read. */
  missing: string[]
  /** Values that were read but look doubtful, and why. */
  issues: ScanIssue[]
  /** Printed values with no field of their own, by id. */
  printed: Record<string, number>
}

export function finish(kind: ParsedScan['kind'], collector: Collector, expected: readonly string[]): ParsedScan {
  return {
    kind,
    doc: collector.doc,
    found: [...collector.found],
    missing: expected.filter((id) => !collector.found.has(id)),
    issues: collector.issues,
    printed: collector.printed,
  }
}
