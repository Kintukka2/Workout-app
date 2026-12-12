/**
 * Editing a scan document: setting one field, the moment it was taken, and
 * deciding which sections of the editor a scan needs.
 */
import type { Day, ScanSource } from '@/data/types'
import { dayAt, toDay } from '@/domain/dates'
import { fieldById, fieldsOf, type FieldSection } from './fields'
import type { ScanDoc } from './model'
import { getAt, setAt } from './paths'

/**
 * A copy of the scan with one field set (`undefined` clears it). The status
 * word a report printed for the field is dropped: it described the old value.
 */
export function setField(doc: ScanDoc, id: string, value: unknown): ScanDoc {
  let next = setAt(doc, id, value)
  const owner = fieldById(id)?.of ?? id
  const flags = next.report?.flags
  if (flags && owner in flags) {
    const { [owner]: _dropped, ...rest } = flags
    next = setAt(next, 'report.flags', Object.keys(rest).length > 0 ? rest : undefined)
  }
  return next
}

const pad = (n: number): string => String(n).padStart(2, '0')

/** The clock time of a scan as `HH:MM`, or an empty string when it has no moment yet. */
export function timeOf(doc: Pick<ScanDoc, 'ts'>): string {
  if (doc.ts === undefined) return ''
  const date = new Date(doc.ts)
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** Set the day and the clock time of a scan together. A missing time means noon. */
export function setMoment(doc: ScanDoc, day: Day | undefined, time: string): ScanDoc {
  if (!day) {
    const { day: _day, ts: _ts, ...rest } = doc
    return rest
  }
  const match = /^(\d{1,2}):(\d{2})/.exec(time)
  const ts = match ? dayAt(day, Number(match[1]), Number(match[2])) : dayAt(day, 12)
  return { ...doc, day, ts }
}

/** A scan to start typing into: today, from the given source. */
export function blankScan(source: ScanSource, now: number = Date.now()): ScanDoc {
  return { source, day: toDay(now), ts: now }
}

/** Sections every scan of a source is asked for. The rest appear once they hold a value, or on request. */
const SECTIONS_BY_SOURCE: Record<ScanSource, readonly FieldSection[]> = {
  evolt: ['basics', 'composition', 'fat', 'water', 'energy', 'segments', 'nutrition'],
  inbody: ['basics', 'composition', 'fat', 'water', 'energy', 'segments'],
  manual: ['basics', 'composition', 'fat', 'water', 'energy', 'segments'],
  dexa: ['basics', 'composition', 'fat', 'energy', 'segments', 'android', 'bone'],
}

/** True when any field of a section, or one of its reference ranges, has a value. */
export function sectionHasData(doc: ScanDoc, section: FieldSection): boolean {
  if (section === 'nutrition' && (doc.report?.supplements?.length || doc.report?.goal)) return true
  if (section === 'segments' && doc.report?.balance) return true
  if (section === 'bone' && (doc.dexa?.regions?.length || doc.report?.boneRegions?.length)) return true
  return fieldsOf(section).some((field) => getAt(doc, field.id) !== undefined)
}

/** The sections the editor shows for a scan: its source's own, and any other that already has data. */
export function visibleSections(doc: ScanDoc, added: readonly FieldSection[] = []): FieldSection[] {
  const base = SECTIONS_BY_SOURCE[doc.source]
  return (['basics', 'composition', 'fat', 'water', 'energy', 'segments', 'nutrition', 'android', 'bone'] as const).filter(
    (section) => base.includes(section) || added.includes(section) || sectionHasData(doc, section),
  )
}

/** True when the scan carries any reference range. */
export function hasRanges(doc: ScanDoc): boolean {
  return Object.keys(doc.referenceRanges ?? {}).length > 0 || Object.keys(doc.report?.segmentRanges?.lean ?? {}).length > 0 || Object.keys(doc.report?.segmentRanges?.fat ?? {}).length > 0
}

/** Tidy what free text left behind before a scan is stored: blank supplement lines, padded notes. */
export function cleanScan(doc: ScanDoc): ScanDoc {
  let next = doc
  const supplements = doc.report?.supplements?.map((line) => line.trim()).filter((line) => line !== '')
  if (doc.report?.supplements) next = setAt(next, 'report.supplements', supplements && supplements.length > 0 ? supplements : undefined)
  if (doc.notes !== undefined) next = setAt(next, 'notes', doc.notes.trim() === '' ? undefined : doc.notes.trim())
  if (doc.device !== undefined) next = setAt(next, 'device', doc.device.trim() === '' ? undefined : doc.device.trim())
  return next
}
