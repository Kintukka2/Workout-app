import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/data/db'
import { at } from '@/test/factories'
import { bodyRepo, scansRepo } from './index'

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('a scan is also a weigh-in', () => {
  it('records the scan weight for a day that has none', async () => {
    const scan = await scansRepo.add({ source: 'evolt', ts: at(2026, 3, 1, 8, 15), weightKg: 81.4, bodyFatPct: 17.2 })
    const entries = await bodyRepo.list()
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ day: scan.day, ts: scan.ts, weightKg: 81.4 })
    // Body fat stays on the scan: the weigh-in carries the weight alone.
    expect(entries[0]?.bodyFatPct).toBeUndefined()
    expect(await bodyRepo.latestWeight()).toBe(81.4)
  })

  it('leaves a weight already logged that day alone', async () => {
    await bodyRepo.logWeight(80.9, { day: '2026-03-01', ts: at(2026, 3, 1, 7) })
    await scansRepo.add({ source: 'dexa', ts: at(2026, 3, 1, 10), weightKg: 81.6 })
    const entries = await bodyRepo.list()
    expect(entries).toHaveLength(1)
    expect(entries[0]?.weightKg).toBe(80.9)
  })

  it('still records the weight on a day that only has measurements', async () => {
    await bodyRepo.logMeasurements({ waist: 84 }, { day: '2026-03-01', ts: at(2026, 3, 1, 7) })
    await scansRepo.add({ source: 'evolt', ts: at(2026, 3, 1, 10), weightKg: 81.6 })
    const entries = await bodyRepo.list()
    expect(entries.filter((entry) => entry.weightKg !== undefined).map((entry) => entry.weightKg)).toEqual([81.6])
    expect(entries.some((entry) => entry.measurementsCm?.waist === 84)).toBe(true)
  })

  it('writes nothing for a scan without a weight', async () => {
    await scansRepo.add({ source: 'manual', ts: at(2026, 3, 1), bodyFatPct: 18 })
    expect(await bodyRepo.list()).toHaveLength(0)
  })

  it('gives each scan day its own weigh-in', async () => {
    await scansRepo.add({ source: 'evolt', ts: at(2026, 1, 10), weightKg: 80 })
    await scansRepo.add({ source: 'evolt', ts: at(2026, 2, 14), weightKg: 80.8 })
    await scansRepo.add({ source: 'evolt', ts: at(2026, 3, 14), weightKg: 81.5 })
    expect((await bodyRepo.list()).map((entry) => entry.weightKg)).toEqual([80, 80.8, 81.5])
  })
})
