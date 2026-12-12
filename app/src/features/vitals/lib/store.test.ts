// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { attachmentsRepo, labsRepo } from '@/data/repos'
import { resetDb } from '@/test/db'
import { AU_CUMULATIVE } from './__fixtures__/labReports'
import { buildImport, planImport } from './importPlan'
import { parseLabReport } from './parseLabReport'
import { addResult, deleteResult, findOrCreateReport, saveImport, updateResult } from './store'

beforeEach(resetDb)

describe('findOrCreateReport', () => {
  it('creates a report for a new day and laboratory', async () => {
    const report = await findOrCreateReport({ day: '2026-03-04', lab: ' Example Lab ' })
    expect(report).toMatchObject({ day: '2026-03-04', lab: 'Example Lab', source: 'manual' })
    expect(await labsRepo.listReports()).toHaveLength(1)
  })

  it('reuses the report of the same day and laboratory', async () => {
    const first = await findOrCreateReport({ day: '2026-03-04', lab: 'Example Lab' })
    const again = await findOrCreateReport({ day: '2026-03-04', lab: 'example lab', source: 'pdf' })
    expect(again.id).toBe(first.id)
    expect(await labsRepo.listReports()).toHaveLength(1)
  })

  it('keeps reports of other days and laboratories apart', async () => {
    await findOrCreateReport({ day: '2026-03-04', lab: 'Example Lab' })
    await findOrCreateReport({ day: '2026-03-04' })
    await findOrCreateReport({ day: '2026-03-05', lab: 'Example Lab' })
    expect(await labsRepo.listReports()).toHaveLength(3)
  })

  it('adds a note and a fasting state to a report that has none', async () => {
    const first = await findOrCreateReport({ day: '2026-03-04', note: 'First note' })
    const again = await findOrCreateReport({ day: '2026-03-04', note: 'Second note', fasting: true })
    expect(again.id).toBe(first.id)
    expect(again.note).toBe('First note\nSecond note')
    expect(again.fasting).toBe(true)
  })
})

describe('results', () => {
  const sodium = { markerId: 'sodium', value: 140, unit: 'mmol/L' }

  it('adds a result to the report of its day and laboratory', async () => {
    const a = await addResult(sodium, { day: '2026-03-04', lab: 'Example Lab' })
    const b = await addResult({ markerId: 'potassium', value: 4.3, unit: 'mmol/L' }, { day: '2026-03-04', lab: 'Example Lab' })
    expect(a.reportId).toBe(b.reportId)
    expect(a.day).toBe('2026-03-04')
    expect(await labsRepo.resultsForReport(a.reportId)).toHaveLength(2)
  })

  it('updates a result in place and clears what was emptied', async () => {
    const stored = await addResult({ ...sodium, refLow: 134, refHigh: 146, rawValue: 140, rawUnit: 'mEq/L' }, { day: '2026-03-04', lab: 'Example Lab' })
    await updateResult(stored, { markerId: 'sodium', value: 141, unit: 'mmol/L' }, { day: '2026-03-04', lab: 'Example Lab' })
    const [after] = await labsRepo.resultsForMarker('sodium')
    expect(after).toMatchObject({ id: stored.id, value: 141 })
    expect(after?.refLow).toBeUndefined()
    expect(after?.rawUnit).toBeUndefined()
  })

  it('moves a result to the report of its new day and removes the report it emptied', async () => {
    const stored = await addResult(sodium, { day: '2026-03-04', lab: 'Example Lab' })
    await updateResult(stored, sodium, { day: '2026-03-06', lab: 'Example Lab' })
    const reports = await labsRepo.listReports()
    expect(reports.map((r) => r.day)).toEqual(['2026-03-06'])
    const [after] = await labsRepo.resultsForMarker('sodium')
    expect(after).toMatchObject({ day: '2026-03-06', value: 140 })
  })

  it('keeps the old report when other results are still on it', async () => {
    const stored = await addResult(sodium, { day: '2026-03-04' })
    await addResult({ markerId: 'potassium', value: 4.3, unit: 'mmol/L' }, { day: '2026-03-04' })
    await updateResult(stored, sodium, { day: '2026-03-04', lab: 'Other Lab' })
    expect((await labsRepo.listReports()).map((r) => r.lab).sort()).toEqual(['Other Lab', undefined])
  })

  it('deletes a result and puts it back', async () => {
    const stored = await addResult({ ...sodium, refLow: 134, refHigh: 146 }, { day: '2026-03-04' })
    await addResult({ markerId: 'potassium', value: 4.3, unit: 'mmol/L' }, { day: '2026-03-04' })
    const undo = await deleteResult(stored)
    expect(await labsRepo.resultsForMarker('sodium')).toEqual([])
    expect(await labsRepo.listReports()).toHaveLength(1)
    await undo()
    expect(await labsRepo.resultsForMarker('sodium')).toMatchObject([{ value: 140, refLow: 134, refHigh: 146, day: '2026-03-04' }])
  })

  it('removes a report left empty by a delete, and restores both on undo', async () => {
    const stored = await addResult(sodium, { day: '2026-03-04', lab: 'Example Lab', fasting: true })
    const undo = await deleteResult(stored)
    expect(await labsRepo.listReports()).toEqual([])
    await undo()
    expect(await labsRepo.listReports()).toMatchObject([{ day: '2026-03-04', lab: 'Example Lab', fasting: true }])
    expect(await labsRepo.resultsForMarker('sodium')).toHaveLength(1)
  })

  it('keeps an emptied report that still holds a note', async () => {
    const stored = await addResult(sodium, { day: '2026-03-04', note: 'Taken after a night shift.' })
    await deleteResult(stored)
    expect(await labsRepo.listReports()).toHaveLength(1)
  })
})

describe('saveImport', () => {
  const parsed = parseLabReport(AU_CUMULATIVE, { today: '2026-12-12' })
  const planned = buildImport(planImport(parsed), { day: '2026-03-09', lab: 'Example Clinical Labs', fasting: true })

  it('saves one report per collection day with its results', async () => {
    const saved = await saveImport(planned)
    expect(saved).toMatchObject({ reports: 3, results: 40 })
    const reports = await labsRepo.listReports()
    expect(reports.map((r) => [r.day, r.source, r.lab])).toEqual([
      ['2026-03-09', 'pdf', 'Example Clinical Labs'],
      ['2026-03-04', 'pdf', 'Example Clinical Labs'],
      ['2025-09-17', 'pdf', 'Example Clinical Labs'],
    ])
    expect(reports[0]?.fasting).toBe(true)
    expect(await labsRepo.results()).toHaveLength(40)
    expect((await labsRepo.resultsForMarker('ferritin')).map((r) => [r.day, r.value])).toEqual([
      ['2025-09-17', 84],
      ['2026-03-04', 121],
    ])
  })

  it('stores values in canonical units and keeps what was printed', async () => {
    await saveImport(planned)
    const [hct] = await labsRepo.resultsForMarker('hematocrit')
    expect(hct).toMatchObject({ value: 45, unit: '%', rawValue: 0.45, rawUnit: 'L/L', refLow: 38, refHigh: 52 })
    const [tsh] = await labsRepo.resultsForMarker('tsh')
    expect(tsh).toMatchObject({ value: 1.84, unit: 'mU/L', rawUnit: 'mIU/L' })
  })

  it('keeps the original document with the newest report when asked to', async () => {
    const original = new Blob(['%PDF-1.4 synthetic'], { type: 'application/pdf' })
    const saved = await saveImport(planned, { original, originalName: 'report.pdf' })
    const attachments = await attachmentsRepo.forOwner('labReport', saved.reportId as string)
    expect(attachments).toMatchObject([{ name: 'report.pdf', mime: 'application/pdf' }])
    expect((await labsRepo.getReport(saved.reportId as string))?.attachmentId).toBe(attachments[0]?.id)
    expect((await labsRepo.getReport(saved.reportId as string))?.day).toBe('2026-03-09')
  })

  it('does not store the document unless asked', async () => {
    const saved = await saveImport(planned)
    expect(await attachmentsRepo.forOwner('labReport', saved.reportId as string)).toEqual([])
  })

  it('offers nothing to save when the same report is imported again', async () => {
    await saveImport(planned)
    const again = planImport(parsed, await labsRepo.results())
    expect(again.filter((row) => row.include)).toEqual([])
    expect(buildImport(again, { day: '2026-03-09' })).toEqual([])
  })

  it('joins an existing report of the same day and laboratory', async () => {
    await addResult({ markerId: 'zinc', value: 14, unit: 'µmol/L' }, { day: '2026-03-04', lab: 'Example Clinical Labs' })
    await saveImport(planned)
    expect(await labsRepo.listReports()).toHaveLength(3)
    expect(await labsRepo.results()).toHaveLength(41)
  })
})
