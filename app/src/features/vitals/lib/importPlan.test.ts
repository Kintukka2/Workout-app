import { describe, expect, it } from 'vitest'
import type { LabReport } from '@/data/types'
import { AU_CUMULATIVE } from './__fixtures__/labReports'
import { buildImport, catalogueResult, countRows, customResult, findReport, planImport, resolveRow, reviewGroup, rowResult, type ReviewRow } from './importPlan'
import { getBiomarker } from '@/data/biomarkers'
import { parseLabReport } from './parseLabReport'

const TODAY = '2026-12-12'
const parsed = parseLabReport(AU_CUMULATIVE, { today: TODAY })
const find = (rows: readonly ReviewRow[], markerId: string, day?: string): ReviewRow => {
  const row = rows.find((r) => r.markerId === markerId && (day === undefined || r.day === day) && !r.notes.includes('duplicate'))
  if (!row) throw new Error(`no row ${markerId}`)
  return row
}

describe('planImport', () => {
  const rows = planImport(parsed)

  it('includes matched rows and leaves the rest out', () => {
    const counts = countRows(rows)
    expect(counts).toEqual({ included: 40, matched: 41, unmatched: 4, held: 5 })
    expect(rows.filter((r) => r.include).every((r) => reviewGroup(r) === 'matched')).toBe(true)
  })

  it('leaves out the copy of a result printed twice', () => {
    const glucose = rows.filter((r) => r.markerId === 'glucose' && r.day === '2026-03-04')
    expect(glucose.map((r) => r.include).sort()).toEqual([false, true])
    expect(glucose.find((r) => !r.include)?.notes).toContain('duplicate')
  })

  it('keeps unmatched rows off until the owner decides', () => {
    const unmatched = rows.filter((r) => reviewGroup(r) === 'unmatched')
    expect(unmatched.map((r) => r.name).sort()).toEqual(['Adj.Ca', 'Bicarbonate', 'Globulin', 'MPV'])
    expect(unmatched.every((r) => !r.include && !r.custom)).toBe(true)
  })

  it('holds back results reported as words and sensitive tests', () => {
    const held = rows.filter((r) => reviewGroup(r) === 'held')
    expect(held).toHaveLength(5)
    expect(held.every((r) => !r.include)).toBe(true)
  })

  it('notes a unit worked out from the value', () => {
    expect(find(rows, 'hematocrit').notes).toEqual(['unit_assumed'])
    expect(resolveRow(find(rows, 'hematocrit'))).toMatchObject({ value: 45, unit: 'L/L', inferred: true })
    expect(find(rows, 'sodium').notes).toEqual([])
  })

  it('leaves out results that are already stored', () => {
    const again = planImport(parsed, [
      { markerId: 'sodium', day: '2026-03-04', value: 140 },
      { markerId: 'hematocrit', day: '2026-03-04', value: 45 },
      { markerId: 'potassium', day: '2026-03-04', value: 9.9 },
      { markerId: 'ferritin', day: '2025-09-17', value: 84 },
    ])
    expect(find(again, 'sodium')).toMatchObject({ include: false, notes: ['saved'] })
    expect(find(again, 'hematocrit')).toMatchObject({ include: false })
    expect(find(again, 'potassium').include).toBe(true)
    expect(find(again, 'ferritin', '2025-09-17').include).toBe(false)
    expect(find(again, 'ferritin', '2026-03-04').include).toBe(true)
  })

  it('unmatches a row whose unit the marker is never reported in', () => {
    const report = parseLabReport('Test          Result    Units    Range\nNeutrophils    55        %       40-75\nNeutrophils    3.1       x10^9/L  1.8-7.6', { today: TODAY })
    const plan = planImport(report)
    expect(plan.map((r) => [r.markerId, r.include, r.notes])).toEqual([
      [undefined, false, ['unit_unknown']],
      ['neutrophils', true, []],
    ])
  })

  it('keeps one of two rows for the same marker and day, preferring the canonical unit', () => {
    const report = parseLabReport('Collected: 04/03/2026\nHbA1c (NGSP)     5.3     %          4.0-6.0\nHbA1c (IFCC)     34      mmol/mol   20-42', { today: TODAY })
    const plan = planImport(report)
    expect(plan.map((r) => [r.unit, r.include])).toEqual([
      ['%', false],
      ['mmol/mol', true],
    ])
  })

  it('flags a value that cannot be right for its marker', () => {
    const report = parseLabReport('Sodium      14000     mmol/L    134-146', { today: TODAY })
    expect(planImport(report)[0]?.notes).toContain('check_value')
  })
})

describe('building results', () => {
  it('converts the printed value and range to the canonical unit and keeps what was printed', () => {
    const def = getBiomarker('total_cholesterol')!
    expect(catalogueResult(def, { value: 190, unit: 'mg/dL', refHigh: 200 })).toEqual({
      markerId: 'total_cholesterol',
      value: expect.closeTo(4.913, 3),
      unit: 'mmol/L',
      rawValue: 190,
      rawUnit: 'mg/dL',
      refHigh: expect.closeTo(5.172, 3),
    })
  })

  it('stores nothing extra for a value already in the canonical unit', () => {
    expect(catalogueResult(getBiomarker('sodium')!, { value: 140, unit: 'mmol/L', refLow: 134, refHigh: 146 })).toEqual({ markerId: 'sodium', value: 140, unit: 'mmol/L', refLow: 134, refHigh: 146 })
    expect(catalogueResult(getBiomarker('creatinine')!, { value: 96, unit: 'umol/L' })).toEqual({ markerId: 'creatinine', value: 96, unit: 'µmol/L' })
  })

  it('keeps a different spelling of the same unit', () => {
    expect(catalogueResult(getBiomarker('tsh')!, { value: 1.84, unit: 'mIU/L' })).toEqual({ markerId: 'tsh', value: 1.84, unit: 'mU/L', rawValue: 1.84, rawUnit: 'mIU/L' })
  })

  it('keeps a bound and a note', () => {
    expect(catalogueResult(getBiomarker('egfr')!, { value: 85, comparator: '>', refLow: 60, unit: 'mL/min/1.73m2', note: 'fasting' })).toEqual({
      markerId: 'egfr',
      value: 85,
      unit: 'mL/min/1.73m²',
      comparator: '>',
      refLow: 60,
      note: 'fasting',
    })
  })

  it('returns nothing for a unit the marker does not have', () => {
    expect(catalogueResult(getBiomarker('sodium')!, { value: 140, unit: 'mg/dL' })).toBeUndefined()
  })

  it('stores a custom marker as printed', () => {
    expect(customResult({ name: 'Bicarbonate', value: 26, unit: 'mmol/L', refLow: 21, refHigh: 31 })).toEqual({
      markerId: 'custom:bicarbonate',
      value: 26,
      unit: 'mmol/L',
      name: 'Bicarbonate',
      refLow: 21,
      refHigh: 31,
    })
  })

  it('turns a review row into a result for its marker, or a custom one', () => {
    const rows = planImport(parsed)
    expect(rowResult(find(rows, 'hematocrit'))).toEqual({ markerId: 'hematocrit', value: 45, unit: '%', rawValue: 0.45, rawUnit: 'L/L', refLow: 38, refHigh: 52 })
    const custom = rows.find((r) => r.name === 'Globulin')!
    expect(rowResult(custom)).toMatchObject({ markerId: 'custom:globulin', value: 26, unit: 'g/L', name: 'Globulin' })
    expect(rowResult(rows.find((r) => r.kind === 'qualitative')!)).toBeUndefined()
  })
})

describe('buildImport', () => {
  const meta = { day: '2026-03-09', lab: 'Example Clinical Labs', fasting: true }

  it('makes one report per collection day, newest first', () => {
    const planned = buildImport(planImport(parsed), meta)
    expect(planned.map((p) => [p.report.day, p.results.length])).toEqual([
      ['2026-03-09', 1],
      ['2026-03-04', 38],
      ['2025-09-17', 1],
    ])
    expect(planned.every((p) => p.report.lab === 'Example Clinical Labs' && p.report.source === 'pdf')).toBe(true)
    expect(planned.map((p) => p.report.fasting)).toEqual([true, undefined, undefined])
  })

  it('saves only rows that are on', () => {
    const rows = planImport(parsed).map((row) => ({ ...row, include: row.markerId === 'sodium' }))
    const planned = buildImport(rows, meta)
    expect(planned).toHaveLength(1)
    expect(planned[0]?.results).toEqual([{ markerId: 'sodium', value: 140, unit: 'mmol/L', refLow: 134, refHigh: 146 }])
  })

  it('uses the given day for rows that carry none', () => {
    const report = parseLabReport('Sodium      140     mmol/L    134-146', { today: TODAY })
    const planned = buildImport(planImport(report), { day: '2026-05-01' })
    expect(planned.map((p) => p.report.day)).toEqual(['2026-05-01'])
    expect(planned[0]?.report.lab).toBeUndefined()
  })

  it('keeps included word results as lines of the report note', () => {
    const rows = planImport(parsed).map((row) => (row.kind === 'qualitative' ? { ...row, include: true } : { ...row, include: false }))
    const planned = buildImport(rows, meta)
    expect(planned).toHaveLength(1)
    expect(planned[0]?.results).toEqual([])
    expect(planned[0]?.report.note?.split('\n')).toHaveLength(5)
    expect(planned[0]?.report.note).toContain('SARS-CoV-2 RNA: Not Detected')
  })

  it('saves an unmatched row the owner kept as a custom marker', () => {
    const rows = planImport(parsed).map((row) => (row.name === 'Bicarbonate' ? { ...row, include: true, custom: true } : { ...row, include: false }))
    expect(buildImport(rows, meta)[0]?.results[0]).toMatchObject({ markerId: 'custom:bicarbonate', value: 26 })
  })

  it('returns nothing when no row is on', () => {
    expect(buildImport(planImport(parsed).map((row) => ({ ...row, include: false })), meta)).toEqual([])
  })
})

describe('findReport', () => {
  const report = (id: string, day: string, lab?: string): LabReport => ({ id, day, source: 'manual', createdAt: 0, updatedAt: 0, ...(lab ? { lab } : {}) })
  const reports = [report('a', '2026-03-04', 'Example Clinical Labs'), report('b', '2026-03-04'), report('c', '2026-03-05', 'Other Lab')]

  it('finds the report of a day and laboratory, ignoring case and spacing', () => {
    expect(findReport(reports, '2026-03-04', ' example clinical labs ')?.id).toBe('a')
    expect(findReport(reports, '2026-03-04', undefined)?.id).toBe('b')
    expect(findReport(reports, '2026-03-05', 'Example Clinical Labs')).toBeUndefined()
    expect(findReport(reports, '2026-03-06', undefined)).toBeUndefined()
  })
})
