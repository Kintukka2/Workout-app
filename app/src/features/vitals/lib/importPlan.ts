/**
 * From parsed report rows to what gets saved.
 *
 * `planImport()` turns the parser's rows into review rows: each one is on or
 * off, belongs to a group of the review screen, and carries what the owner
 * can still change (marker, value, unit, range, day). `buildImport()` turns
 * the rows that are on into report and result inputs for the repository,
 * converting printed values to canonical units.
 *
 * Defaults
 * - Rows matched to the catalogue are on, unless the same result is already
 *   stored or is printed twice.
 * - Rows the catalogue does not know are off until the owner maps them to a
 *   marker or keeps them as a custom marker.
 * - Results reported as words, and infection screening and other sensitive
 *   tests, are off until the owner turns them on.
 *
 * Pure: no database, no files.
 */
import { customMarkerId, getBiomarker } from '@/data/biomarkers'
import type { BiomarkerDef, BiomarkerResult, Day, LabReport } from '@/data/types'
import type { BiomarkerResultInput, LabReportInput } from '@/data/repos'
import type { ParsedLabReport, ParsedRow, RowFlag } from './parseLabReport'
import { isPlausible, prettyUnit, resolveValue, sameUnit, tidyUnit, toCanonical } from './units'

export type ReviewGroup = 'matched' | 'unmatched' | 'held'

export type ReviewNote =
  /** Printed twice in the report; this copy is off. */
  | 'duplicate'
  /** The same result is already stored. */
  | 'saved'
  /** The unit was not printed and was worked out from the size of the value. */
  | 'unit_assumed'
  /** The printed unit is not one this marker is reported in. */
  | 'unit_unknown'
  /** The value is far from anything this marker can be: check the row. */
  | 'check_value'

export interface ReviewRow {
  id: string
  kind: 'quantitative' | 'qualitative'
  /** Included in the import. */
  include: boolean
  /** Test name as printed. */
  name: string
  /** Catalogue marker, when matched or mapped by the owner. */
  markerId?: string
  /** Keep an unmatched row as a marker of its own. */
  custom: boolean
  /** Value as printed. */
  value?: number
  comparator?: '<' | '>'
  /** Unit as printed, in its usual spelling. */
  unit?: string
  /** Reference interval as printed, in the printed unit. */
  refLow?: number
  refHigh?: number
  flag?: RowFlag
  /** Result of a qualitative test. */
  text?: string
  day?: Day
  section?: string
  sensitive: boolean
  /** From an earlier column of a cumulative report. */
  historical: boolean
  notes: ReviewNote[]
}

/** Which part of the review screen a row sits in. */
export function reviewGroup(row: Pick<ReviewRow, 'kind' | 'sensitive' | 'markerId'>): ReviewGroup {
  if (row.sensitive || row.kind === 'qualitative') return 'held'
  return row.markerId ? 'matched' : 'unmatched'
}

/** What was printed for a row, for checking it against the page: `6.2 ×10⁹/L (4 - 11)`. */
export function printedText(row: Pick<ReviewRow, 'kind' | 'text' | 'value' | 'comparator' | 'unit' | 'refLow' | 'refHigh'>): string {
  if (row.kind === 'qualitative') return row.text ?? ''
  const range =
    row.refLow !== undefined && row.refHigh !== undefined
      ? `(${row.refLow} - ${row.refHigh})`
      : row.refHigh !== undefined
        ? `(< ${row.refHigh})`
        : row.refLow !== undefined
          ? `(> ${row.refLow})`
          : ''
  return [`${row.comparator ?? ''}${row.value ?? ''}`, prettyUnit(row.unit), range].filter(Boolean).join(' ')
}

/** The canonical value of a review row for its marker, with how the unit was read. */
export function resolveRow(row: Pick<ReviewRow, 'markerId' | 'value' | 'unit'>): { def: BiomarkerDef; value: number; unit: string; inferred: boolean } | undefined {
  const def = row.markerId ? getBiomarker(row.markerId) : undefined
  if (!def || row.value === undefined) return undefined
  const resolved = resolveValue(def, row.value, row.unit)
  return resolved ? { def, ...resolved } : undefined
}

function close(a: number, b: number): boolean {
  return Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * 0.005 + 1e-9
}

function copyRow(row: ParsedRow): ReviewRow {
  const out: ReviewRow = {
    id: row.id,
    kind: row.kind,
    include: false,
    name: row.name,
    custom: false,
    sensitive: row.sensitive,
    historical: row.historical,
    notes: [],
  }
  if (row.markerId) out.markerId = row.markerId
  if (row.value !== undefined) out.value = row.value
  if (row.comparator) out.comparator = row.comparator
  if (row.unit) out.unit = row.unit
  if (row.refLow !== undefined) out.refLow = row.refLow
  if (row.refHigh !== undefined) out.refHigh = row.refHigh
  if (row.flag) out.flag = row.flag
  if (row.text !== undefined) out.text = row.text
  if (row.day) out.day = row.day
  if (row.section) out.section = row.section
  return out
}

/**
 * Review rows for a parsed report.
 *
 * @param existing results already stored, to leave out what was imported before
 */
export function planImport(parsed: ParsedLabReport, existing: readonly Pick<BiomarkerResult, 'markerId' | 'day' | 'value'>[] = []): ReviewRow[] {
  const rows = parsed.rows.map(copyRow)
  const kept = new Map<string, ReviewRow>()

  parsed.rows.forEach((source, index) => {
    const row = rows[index] as ReviewRow
    if (reviewGroup(row) === 'held') return
    if (source.duplicate) {
      row.notes.push('duplicate')
      return
    }
    if (!row.markerId) return

    const resolved = resolveRow(row)
    if (!resolved) {
      // Matched by name, but in a unit the marker is never reported in: a different test.
      delete row.markerId
      row.notes.push('unit_unknown')
      return
    }
    if (resolved.inferred) row.notes.push('unit_assumed')
    if (!isPlausible(resolved.def, resolved.value)) row.notes.push('check_value')

    const day = row.day ?? parsed.day
    if (day && existing.some((r) => r.markerId === row.markerId && r.day === day && close(r.value, resolved.value))) {
      row.notes.push('saved')
      return
    }

    // The same marker twice on one day (HbA1c in % and in mmol/mol): keep one.
    const key = `${row.markerId}|${day ?? ''}`
    const other = kept.get(key)
    if (other) {
      const preferNew = sameUnit(row.unit, resolved.def.unit) && !sameUnit(other.unit, resolved.def.unit)
      const loser = preferNew ? other : row
      loser.include = false
      loser.notes.push('duplicate')
      if (!preferNew) return
    }
    kept.set(key, row)
    row.include = true
  })
  return rows
}

export interface ImportMeta {
  /** Day for rows that carry none. */
  day: Day
  lab?: string
  fasting?: boolean
}

export interface PlannedReport {
  report: LabReportInput
  results: BiomarkerResultInput[]
}

/** A result input for a catalogue marker from a value in a printed unit. `undefined` when the unit cannot be read. */
export function catalogueResult(
  def: BiomarkerDef,
  entry: { value: number; unit?: string; comparator?: '<' | '>'; refLow?: number; refHigh?: number; note?: string },
): BiomarkerResultInput | undefined {
  const resolved = resolveValue(def, entry.value, entry.unit)
  if (!resolved) return undefined
  const result: BiomarkerResultInput = { markerId: def.id, value: resolved.value, unit: def.unit }
  // Keep what was printed whenever it was not simply the canonical unit.
  if (tidyUnit(resolved.unit) !== def.unit) {
    result.rawValue = entry.value
    result.rawUnit = tidyUnit(resolved.unit)
  }
  if (entry.comparator) result.comparator = entry.comparator
  const low = entry.refLow === undefined ? undefined : toCanonical(def, entry.refLow, resolved.unit)
  const high = entry.refHigh === undefined ? undefined : toCanonical(def, entry.refHigh, resolved.unit)
  if (low !== undefined) result.refLow = low
  if (high !== undefined) result.refHigh = high
  if (entry.note) result.note = entry.note
  return result
}

/** A result input for a marker the catalogue does not know, stored as printed. */
export function customResult(entry: { name: string; value: number; unit?: string; comparator?: '<' | '>'; refLow?: number; refHigh?: number; note?: string }): BiomarkerResultInput {
  const result: BiomarkerResultInput = { markerId: customMarkerId(entry.name), value: entry.value, unit: tidyUnit(entry.unit), name: entry.name }
  if (entry.comparator) result.comparator = entry.comparator
  if (entry.refLow !== undefined) result.refLow = entry.refLow
  if (entry.refHigh !== undefined) result.refHigh = entry.refHigh
  if (entry.note) result.note = entry.note
  return result
}

/** The repository input for one review row that is on, or `undefined` when it cannot be saved as a number. */
export function rowResult(row: ReviewRow): BiomarkerResultInput | undefined {
  if (row.kind !== 'quantitative' || row.value === undefined) return undefined
  const entry: { value: number; unit?: string; comparator?: '<' | '>'; refLow?: number; refHigh?: number } = { value: row.value }
  if (row.unit) entry.unit = row.unit
  if (row.comparator) entry.comparator = row.comparator
  if (row.refLow !== undefined) entry.refLow = row.refLow
  if (row.refHigh !== undefined) entry.refHigh = row.refHigh
  const def = row.markerId ? getBiomarker(row.markerId) : undefined
  if (def) return catalogueResult(def, entry)
  return customResult({ ...entry, name: row.name })
}

/**
 * Reports to create from the rows that are on: one per collection day, newest
 * first. Results reported as words are kept as lines of the report's note,
 * since a result row can only hold a number.
 */
export function buildImport(rows: readonly ReviewRow[], meta: ImportMeta): PlannedReport[] {
  const byDay = new Map<Day, { results: BiomarkerResultInput[]; words: string[] }>()
  for (const row of rows) {
    if (!row.include) continue
    const day = row.day ?? meta.day
    let group = byDay.get(day)
    if (!group) {
      group = { results: [], words: [] }
      byDay.set(day, group)
    }
    if (row.kind === 'qualitative') {
      if (row.text) group.words.push(`${row.name}: ${row.text}`)
      continue
    }
    const result = rowResult(row)
    if (result) group.results.push(result)
  }

  return [...byDay.entries()]
    .filter(([, group]) => group.results.length > 0 || group.words.length > 0)
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([day, group]) => {
      const report: LabReportInput = { day, source: 'pdf' }
      if (meta.lab) report.lab = meta.lab
      // The fasting state belongs to the collection the report is about.
      if (meta.fasting !== undefined && day === meta.day) report.fasting = meta.fasting
      if (group.words.length > 0) report.note = group.words.join('\n')
      return { report, results: group.results }
    })
}

export interface ImportCounts {
  /** Rows that will be saved. */
  included: number
  matched: number
  unmatched: number
  held: number
}

export function countRows(rows: readonly ReviewRow[]): ImportCounts {
  const counts: ImportCounts = { included: 0, matched: 0, unmatched: 0, held: 0 }
  for (const row of rows) {
    if (row.include) counts.included += 1
    counts[reviewGroup(row)] += 1
  }
  return counts
}

/** Reports that already hold a day's results from the same laboratory: an import adds to one instead of making a twin. */
export function findReport(reports: readonly LabReport[], day: Day, lab: string | undefined): LabReport | undefined {
  const wanted = (lab ?? '').trim().toLowerCase()
  return reports.find((report) => report.day === day && (report.lab ?? '').trim().toLowerCase() === wanted)
}
