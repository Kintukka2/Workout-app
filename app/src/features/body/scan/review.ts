/**
 * Looks a scan over before it is saved and lists what deserves a second
 * look: fields the report should have had, values outside what a body can
 * be, and figures that contradict each other. Nothing here blocks saving;
 * the editor shows each issue on its field.
 */
import type { BodyScan, Day } from '@/data/types'
import { fieldById, SCAN_FIELDS } from './fields'
import type { ScanDoc, ScanIssue } from './model'
import { getAt } from './paths'

/** What an importer learned beyond the scan itself. */
export interface ParseNotes {
  missing: readonly string[]
  issues: readonly ScanIssue[]
  /** Printed values that are not stored, by id (`share:subcutaneousFatKg`). */
  printed?: Readonly<Record<string, number>>
}

const num = (doc: ScanDoc, id: string): number | undefined => {
  const value = getAt(doc, id)
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function missingIssue(id: string): ScanIssue | undefined {
  if (id.startsWith('share:')) return undefined // a printed share is derived, not stored
  if (id === 'time') return { field: 'ts', level: 'missing', message: 'No time on the report. Noon is used.' }
  if (id.startsWith('flag:')) return { field: id.slice(5), level: 'check', message: 'The status word next to this value was not read.' }
  const field = fieldById(id)
  if (field?.of) return { field: field.of, level: 'check', message: 'The reference range was not read.' }
  return { field: id, level: 'missing', message: 'Not found in the report.' }
}

interface Sum {
  /** Fields that should add up to `total`. */
  parts: string[]
  total: string
  /** Allowed difference, in the stored unit. */
  tolerance: number
  message: string
}

const SUMS: Sum[] = [
  { parts: ['subcutaneousFatKg', 'visceralFatKg'], total: 'fatMassKg', tolerance: 0.25, message: 'Subcutaneous and visceral fat do not add up to fat mass.' },
  { parts: ['intracellularFluidMl', 'extracellularFluidMl'], total: 'totalBodyWaterMl', tolerance: 250, message: 'Fluid inside and outside the cells does not add up to body water.' },
]

/** Every issue of a scan: the importer's own, then what the numbers say. */
export function reviewScan(doc: ScanDoc, notes?: ParseNotes, today?: Day): ScanIssue[] {
  const issues: ScanIssue[] = []
  const add = (issue: ScanIssue | undefined) => {
    if (issue && !issues.some((other) => other.field === issue.field && other.message === issue.message)) issues.push(issue)
  }

  for (const id of notes?.missing ?? []) {
    // A value the user has since typed in is no longer missing.
    if (!id.includes(':') && getAt(doc, id) !== undefined) continue
    if (id.startsWith('flag:') && getAt(doc, id.slice(5)) === undefined) continue // the value itself is already reported
    const issue = missingIssue(id)
    if (issue?.message === 'The reference range was not read.' && getAt(doc, issue.field) === undefined) continue
    add(issue)
  }
  for (const issue of notes?.issues ?? []) add(issue)

  if (!doc.day) add({ field: 'day', level: 'missing', message: 'A scan needs a date.' })
  else if (today && doc.day > today) add({ field: 'day', level: 'check', message: 'This date is in the future.' })

  for (const field of SCAN_FIELDS) {
    const value = num(doc, field.id)
    if (value === undefined) continue
    if (value < field.min || value > field.max) {
      add({ field: field.of ?? field.id, level: 'check', message: field.of ? 'The reference range looks implausible.' : 'This value looks implausible. Check it against the report.' })
    }
    if (field.range) {
      const low = num(doc, field.range.low)
      const high = num(doc, field.range.high)
      if (low !== undefined && high !== undefined && low > high) add({ field: field.id, level: 'check', message: 'The reference range reads upside down.' })
    }
  }

  // Figures that should agree with each other.
  const weight = num(doc, 'weightKg')
  const lean = num(doc, 'leanBodyMassKg')
  const fat = num(doc, 'fatMassKg')
  const pct = num(doc, 'bodyFatPct')
  const bone = doc.source === 'dexa' ? (num(doc, 'dexa.boneMineralContentKg') ?? 0) : 0
  if (weight !== undefined && lean !== undefined && fat !== undefined) {
    const off = Math.abs(lean + fat + bone - weight)
    // A DEXA without its bone figure is short by the weight of the skeleton.
    const tolerance = doc.source === 'dexa' && bone === 0 ? 5 : 0.6
    if (off > tolerance) add({ field: 'leanBodyMassKg', level: 'check', message: 'Lean mass and fat mass do not add up to body weight.' })
  }
  if (weight !== undefined && fat !== undefined && pct !== undefined && weight > 0) {
    // DEXA states fat as a share of soft tissue, a little above its share of total mass.
    const tolerance = doc.source === 'dexa' ? 2 : 0.6
    if (Math.abs((fat / weight) * 100 - pct) > tolerance) add({ field: 'bodyFatPct', level: 'check', message: 'Body fat % does not match fat mass over body weight.' })
  }
  for (const sum of SUMS) {
    const parts = sum.parts.map((id) => num(doc, id))
    const total = num(doc, sum.total)
    if (total === undefined || parts.some((part) => part === undefined)) continue
    const added = (parts as number[]).reduce((a, b) => a + b, 0)
    if (Math.abs(added - total) > sum.tolerance) add({ field: sum.parts[0], level: 'check', message: sum.message })
  }

  // Shares a report prints next to a value say the same thing a second way.
  const printed = notes?.printed ?? {}
  const share = (id: string, of: number | undefined, label: string) => {
    const value = num(doc, id)
    const stated = printed[`share:${id}`]
    if (value === undefined || stated === undefined || of === undefined || !(of > 0)) return
    if (Math.abs((value / of) * 100 - stated) > 1.5) add({ field: id, level: 'check', message: `The printed share of ${label} does not match this value.` })
  }
  share('subcutaneousFatKg', weight, 'body weight')
  share('visceralFatKg', weight, 'body weight')
  share('intracellularFluidMl', num(doc, 'totalBodyWaterMl'), 'body water')
  share('extracellularFluidMl', num(doc, 'totalBodyWaterMl'), 'body water')

  return issues
}

/** Issues by field id, for showing each on its input. */
export function issuesByField(issues: readonly ScanIssue[]): Map<string, ScanIssue[]> {
  const map = new Map<string, ScanIssue[]>()
  for (const issue of issues) map.set(issue.field, [...(map.get(issue.field) ?? []), issue])
  return map
}

/**
 * The stored scan a new one would duplicate: same source, same day. Two
 * scans on one machine on one day are almost always the same report picked
 * twice.
 */
export function findDuplicate<T extends Pick<BodyScan, 'id' | 'source' | 'day'>>(
  doc: Pick<ScanDoc, 'source' | 'day'>,
  existing: readonly T[],
  ownId?: string,
): T | undefined {
  if (!doc.day) return undefined
  return existing.find((scan) => scan.id !== ownId && scan.source === doc.source && scan.day === doc.day)
}

/** True when a scan has nothing in it worth saving. */
export function isEmptyScan(doc: ScanDoc): boolean {
  return !SCAN_FIELDS.some((field) => !field.of && field.section !== 'basics' && num(doc, field.id) !== undefined) && num(doc, 'weightKg') === undefined
}
