// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/data/db'
import { scansRepo } from '@/data/repos'
import type { BodyScan } from '@/data/types'
import { dayAt } from '@/domain/dates'
import { resetDb } from '@/test/db'
import { commitImport, resolveImport, useScanImport, withMoment, type ImportItem } from './session'

const item = (id: string, day: string | undefined, overrides: Partial<ImportItem> = {}): ImportItem => ({
  id,
  fileName: `${id}.pdf`,
  status: 'ready',
  kind: 'evolt',
  doc: { source: 'evolt', day, weightKg: 80 },
  ...overrides,
})

const stored = (id: string, day: string, source: BodyScan['source'] = 'evolt'): BodyScan => ({ id, source, day, ts: dayAt(day, 8), createdAt: 0, updatedAt: 0 })

describe('resolveImport', () => {
  it('saves new scans and skips the ones already stored', () => {
    const resolved = resolveImport([item('a', '2025-05-14'), item('b', '2025-06-14')], [stored('x', '2025-05-14')])
    expect(resolved.map((entry) => entry.action)).toEqual(['skip', 'save'])
    expect(resolved[0].duplicate?.id).toBe('x')
    expect(resolved[1].duplicate).toBeUndefined()
  })

  it('treats a second file of the same source and day as a repeat', () => {
    const resolved = resolveImport([item('a', '2025-05-14'), item('b', '2025-05-14'), item('c', '2025-05-14', { doc: { source: 'dexa', day: '2025-05-14' } })], [])
    expect(resolved.map((entry) => entry.action)).toEqual(['save', 'skip', 'save'])
    expect(resolved[1].repeats?.id).toBe('a')
  })

  it('follows the user\'s choice, and turns "replace" into "save" when there is nothing to replace', () => {
    const resolved = resolveImport([item('a', '2025-05-14', { choice: 'replace' }), item('b', '2025-06-14', { choice: 'replace' }), item('c', '2025-07-14', { choice: 'skip' })], [stored('x', '2025-05-14')])
    expect(resolved.map((entry) => entry.action)).toEqual(['replace', 'save', 'skip'])
  })

  it('holds back a scan that has no date', () => {
    const resolved = resolveImport([item('a', undefined), item('b', undefined, { choice: 'save' })], [])
    expect(resolved.map((entry) => [entry.action, entry.undated])).toEqual([
      ['skip', true],
      ['skip', true],
    ])
  })

  it('never saves a file that is still being read or could not be', () => {
    const resolved = resolveImport([item('a', undefined, { status: 'reading', doc: undefined }), item('b', undefined, { status: 'failed', doc: undefined, error: 'Not a PDF.' })], [])
    expect(resolved.map((entry) => entry.action)).toEqual(['skip', 'skip'])
  })
})

describe('withMoment', () => {
  it('gives a scan a day and a time when it lacks them', () => {
    expect(withMoment({ source: 'manual', day: '2025-05-14' })).toMatchObject({ day: '2025-05-14', ts: dayAt('2025-05-14', 12) })
    expect(withMoment({ source: 'manual' }, dayAt('2025-08-01', 9))).toMatchObject({ day: '2025-08-01', ts: dayAt('2025-08-01', 12) })
    expect(withMoment({ source: 'manual', day: '2025-05-14', ts: 5 }).ts).toBe(5)
  })
})

describe('commitImport', () => {
  beforeEach(async () => {
    await resetDb()
    useScanImport.setState({ items: [], keepOriginals: true })
  })

  it('saves, replaces and skips as resolved, and keeps the original files', async () => {
    const old = await scansRepo.add({ source: 'evolt', day: '2025-05-14', weightKg: 79 })
    const file = new Blob(['%PDF-synthetic'], { type: 'application/pdf' })
    const items = [
      item('a', '2025-05-14', { choice: 'replace', file, doc: { source: 'evolt', day: '2025-05-14', weightKg: 80, report: { goal: 'fat_loss' } } }),
      item('b', '2025-06-14', { file }),
      item('c', '2025-06-14'),
    ]
    useScanImport.setState({ items })
    const result = await commitImport(resolveImport(items, [old]), true)

    expect(result).toMatchObject({ saved: 1, replaced: 1, skipped: 1 })
    const scans = await scansRepo.list()
    expect(scans.map((scan) => scan.day)).toEqual(['2025-06-14', '2025-05-14'])
    expect(scans.find((scan) => scan.id === old.id)).toBeUndefined()
    const replaced = scans[1] as BodyScan & { report?: { goal?: string } }
    expect(replaced.weightKg).toBe(80)
    expect(replaced.report?.goal).toBe('fat_loss')
    expect(replaced.ts).toBe(dayAt('2025-05-14', 12))
    expect(await db.attachments.count()).toBe(2)
    expect(replaced.attachmentId).toBeDefined()
    expect(useScanImport.getState().items).toEqual([])
  })

  it('stores no files when asked not to', async () => {
    const items = [item('a', '2025-05-14', { file: new Blob(['x']) })]
    const result = await commitImport(resolveImport(items, []), false)
    expect(result.ids).toHaveLength(1)
    expect(await db.attachments.count()).toBe(0)
  })
})
