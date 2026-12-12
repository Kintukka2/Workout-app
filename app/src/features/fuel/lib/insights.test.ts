import { describe, expect, it } from 'vitest'
import { adherence, bridgeGaps, byDay, daysOnTarget, fullDaysWindow, intakeAverage, proteinPerKg, rollingMean, type IntakeRow } from './insights'

const row = (day: string, kcal: number, proteinG = 150): IntakeRow => ({ day, totals: { kcal, proteinG, carbsG: 0, fatG: 0 } })

describe('proteinPerKg', () => {
  it('divides by body weight', () => {
    expect(proteinPerKg(164, 82)).toBe(2)
    expect(proteinPerKg(164, undefined)).toBeUndefined()
    expect(proteinPerKg(164, 0)).toBeUndefined()
  })
})

describe('fullDaysWindow', () => {
  it('ends yesterday while today is still being logged', () => {
    expect(fullDaysWindow('2026-12-12', '2026-12-12')).toEqual({ from: '2026-12-05', to: '2026-12-11' })
    expect(fullDaysWindow('2026-12-14', '2026-12-12')).toEqual({ from: '2026-12-05', to: '2026-12-11' })
  })

  it('ends on a past day', () => {
    expect(fullDaysWindow('2026-12-09', '2026-12-12')).toEqual({ from: '2026-12-03', to: '2026-12-09' })
    expect(fullDaysWindow('2026-12-09', '2026-12-12', 3)).toEqual({ from: '2026-12-07', to: '2026-12-09' })
  })
})

describe('intakeAverage', () => {
  const window = { from: '2026-12-05', to: '2026-12-11' }

  it('averages the logged days and skips the rest', () => {
    const average = intakeAverage(
      [row('2026-12-04', 9000), row('2026-12-05', 2400, 160), row('2026-12-07', 2800, 180), row('2026-12-11', 0), row('2026-12-12', 9000)],
      window,
      () => 2600,
    )
    expect(average).toMatchObject({ windowDays: 7, loggedDays: 2, kcal: 2600, proteinG: 170, targetKcal: 2600, ratio: 1 })
  })

  it('measures against the mean target of the logged days', () => {
    const targets: Record<string, number> = { '2026-12-05': 3000, '2026-12-06': 2600 }
    const average = intakeAverage([row('2026-12-05', 2800), row('2026-12-06', 2800)], window, (day) => targets[day])
    expect(average?.targetKcal).toBe(2800)
    expect(average?.ratio).toBe(1)
  })

  it('has no ratio without targets and no answer without logs', () => {
    expect(intakeAverage([row('2026-12-05', 2500)], window)?.ratio).toBeUndefined()
    expect(intakeAverage([], window)).toBeUndefined()
  })
})

describe('series helpers', () => {
  const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']

  it('lines values up with days, leaving gaps', () => {
    const rows = [row('2026-12-02', 2500), row('2026-12-04', 2700), row('2026-11-30', 1)]
    expect(byDay(days, rows, (r) => r.day, (r) => r.totals.kcal)).toEqual([null, 2500, null, 2700])
  })

  it('takes a trailing mean over the values present', () => {
    expect(rollingMean([10, null, 20, 30, null, 60], 3, 2)).toEqual([null, null, 15, 25, 25, 45])
    expect(rollingMean([10, 20], 7, 3)).toEqual([null, null])
  })

  it('bridges gaps between known values, not the ends', () => {
    expect(bridgeGaps([null, 80, null, null, 83, null, 84, null])).toEqual([null, 80, 81, 82, 83, 83.5, 84, null])
    expect(bridgeGaps([null, null])).toEqual([null, null])
    expect(bridgeGaps([5])).toEqual([5])
  })

  it('judges a day against its target', () => {
    expect(adherence(2000, 2500)).toBe('under')
    expect(adherence(2300, 2500)).toBe('on')
    expect(adherence(2750, 2500)).toBe('on')
    expect(adherence(2800, 2500)).toBe('over')
  })

  it('counts days on target', () => {
    expect(daysOnTarget([2500, 3000, null, 2400], [2500, 2500, 2500, null])).toEqual({ on: 1, of: 2 })
  })
})
