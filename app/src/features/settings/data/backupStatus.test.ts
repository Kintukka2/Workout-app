import { describe, expect, it } from 'vitest'
import { DATA_TABLES } from '@/data/db'
import type { DataRowCounts } from '@/data/io'
import { backupStatus, describeDaysAgo, userDataRows } from './backupStatus'

const DAY = 86_400_000
const NOW = Date.UTC(2026, 11, 12, 12)

function counts(partial: Partial<DataRowCounts>): DataRowCounts {
  const all = Object.fromEntries(DATA_TABLES.map((name) => [name, 0])) as DataRowCounts
  return { ...all, ...partial }
}

describe('userDataRows', () => {
  it('ignores settings, starter foods and derived tables', () => {
    expect(userDataRows(counts({ settings: 1, foods: 71, exerciseMeta: 12, records: 40, activeProgram: 1 }))).toBe(0)
  })

  it('counts what the user entered', () => {
    expect(userDataRows(counts({ workouts: 3, bodyEntries: 2, settings: 1 }))).toBe(5)
  })

  it('is zero while the counts are loading', () => {
    expect(userDataRows(undefined)).toBe(0)
  })
})

describe('backupStatus', () => {
  it('is due two weeks after the last backup', () => {
    const status = backupStatus({ lastBackupAt: NOW - 14 * DAY, rows: 10, demo: false, now: NOW })
    expect(status).toEqual({ due: true, never: false, daysSince: 14 })
  })

  it('is not due on day thirteen', () => {
    expect(backupStatus({ lastBackupAt: NOW - 13.9 * DAY, rows: 10, demo: false, now: NOW }).due).toBe(false)
  })

  it('counts from first use when there never was a backup', () => {
    const status = backupStatus({ firstUseAt: NOW - 20 * DAY, rows: 10, demo: false, now: NOW })
    expect(status).toEqual({ due: true, never: true, daysSince: 20 })
  })

  it('does not nag a fresh install', () => {
    expect(backupStatus({ firstUseAt: NOW - 2 * DAY, rows: 500, demo: false, now: NOW }).due).toBe(false)
  })

  it('is never due without a reference point', () => {
    expect(backupStatus({ firstUseAt: 0, rows: 10, demo: false, now: NOW })).toEqual({ due: false, never: true })
  })

  it('is not due with nothing to lose, or for demo data', () => {
    expect(backupStatus({ lastBackupAt: NOW - 30 * DAY, rows: 0, demo: false, now: NOW }).due).toBe(false)
    expect(backupStatus({ lastBackupAt: NOW - 30 * DAY, rows: 10, demo: true, now: NOW }).due).toBe(false)
  })

  it('survives a clock that went backwards', () => {
    expect(backupStatus({ lastBackupAt: NOW + DAY, rows: 10, demo: false, now: NOW }).daysSince).toBe(0)
  })
})

describe('describeDaysAgo', () => {
  it('reads naturally', () => {
    expect(describeDaysAgo(0)).toBe('today')
    expect(describeDaysAgo(1)).toBe('yesterday')
    expect(describeDaysAgo(16)).toBe('16 days ago')
  })
})
