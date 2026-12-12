// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { MS_PER_DAY } from './dates'
import { deloadAdvice, detectPlateau, hardWeeksInARow, type PerformancePoint } from './plateau'

const series = (...values: number[]): PerformancePoint[] => values.map((value, i) => ({ ts: i * 3 * MS_PER_DAY, value }))

describe('detectPlateau', () => {
  it('needs enough sessions', () => {
    const result = detectPlateau(series(100, 101, 102))
    expect(result.status).toBe('insufficient_data')
    expect(result.best).toBe(102)
    expect(result.change).toBe(0)
    expect(result.summary).toBe('Needs 6 sessions to judge progress; 3 logged so far.')
    expect(detectPlateau([]).status).toBe('insufficient_data')
    expect(detectPlateau([]).best).toBe(0)
  })

  it('recognises steady progress', () => {
    const result = detectPlateau(series(100, 101, 102, 103, 104, 105, 106))
    expect(result.status).toBe('progressing')
    expect(result.change).toBeCloseTo(4 / 102, 9)
    expect(result.sessionsSinceBest).toBe(0)
    expect(result.summary).toBe('Up 3.9% over the last 4 sessions.')
  })

  it('recognises a plateau', () => {
    const result = detectPlateau(series(100, 105, 110, 110, 109, 110, 109.5))
    expect(result.status).toBe('plateau')
    expect(result.best).toBe(110)
    // The best was first reached on the third session; four have followed.
    expect(result.sessionsSinceBest).toBe(4)
    expect(result.summary).toBe('No improvement in the last 4 sessions.')
  })

  it('recognises a regression', () => {
    const result = detectPlateau(series(100, 105, 110, 104, 103, 102, 101))
    expect(result.status).toBe('regressing')
    expect(result.change).toBeLessThan(0)
    expect(result.summary).toContain('below your best')
  })

  it('treats a tiny gain as a plateau', () => {
    const result = detectPlateau(series(100, 100, 100, 100, 100, 100.3, 100.2))
    expect(result.status).toBe('plateau')
    expect(detectPlateau(series(100, 100, 100, 100, 100, 101, 100)).status).toBe('progressing')
  })

  it('honours window and thresholds', () => {
    const points = series(100, 102, 104, 104, 104)
    expect(detectPlateau(points, { window: 2 }).status).toBe('plateau')
    expect(detectPlateau(points, { window: 3 }).status).toBe('progressing')
    const dip = series(100, 100, 100, 100, 98, 98, 98, 98)
    expect(detectPlateau(dip).status).toBe('plateau')
    expect(detectPlateau(dip, { regression: 0.01 }).status).toBe('regressing')
  })

  it('reports days since the best', () => {
    const points = series(100, 105, 110, 110, 109, 110, 109.5)
    const now = 30 * MS_PER_DAY
    const result = detectPlateau(points, { now })
    expect(result.bestTs).toBe(6 * MS_PER_DAY)
    expect(result.daysSinceBest).toBe(24)
  })

  it('ignores empty sessions', () => {
    const result = detectPlateau(series(100, 0, 101, 102, 0, 103, 104, 105))
    expect(result.status).toBe('progressing')
  })
})

describe('hardWeeksInARow', () => {
  it('counts hard weeks back to the last easy one', () => {
    expect(hardWeeksInARow([60, 62, 58, 64, 61])).toBe(5)
    expect(hardWeeksInARow([60, 62, 30, 64, 61])).toBe(2)
    expect(hardWeeksInARow([60, 62, 58, 64, 20])).toBe(0)
    expect(hardWeeksInARow([60, 0, 58, 64, 61])).toBe(3)
    expect(hardWeeksInARow([])).toBe(0)
    expect(hardWeeksInARow([0, 0])).toBe(0)
  })
})

describe('deloadAdvice', () => {
  const steady = (n: number): number[] => Array.from({ length: n }, (_, i) => 60 + (i % 3))

  it('says nothing when all is well', () => {
    const advice = deloadAdvice({ weeklySets: steady(4), lifts: ['progressing', 'progressing'], recentReadiness: [70, 72, 68, 75] })
    expect(advice).toMatchObject({ level: 'none', recommend: false, hardWeeks: 4, reasons: [] })
    expect(advice.suggestion).toBe('No deload needed right now.')
  })

  it('suggests considering a deload after six hard weeks', () => {
    const advice = deloadAdvice({ weeklySets: steady(6) })
    expect(advice.level).toBe('consider')
    expect(advice.recommend).toBe(false)
    expect(advice.reasons).toEqual(['6 hard weeks in a row without an easier one.'])
  })

  it('recommends a deload after eight hard weeks', () => {
    const advice = deloadAdvice({ weeklySets: steady(9) })
    expect(advice.level).toBe('recommended')
    expect(advice.recommend).toBe(true)
    expect(advice.suggestion).toContain('half your usual sets')
  })

  it('adds up stalled lifts and poor recovery', () => {
    const advice = deloadAdvice({
      weeklySets: steady(5),
      lifts: ['plateau', 'plateau', 'progressing', 'insufficient_data'],
      recentReadiness: [45, 48, 44, 49, 47],
    })
    expect(advice.level).toBe('recommended')
    expect(advice.reasons).toEqual(['2 of 3 main lifts have stalled.', 'Readiness has averaged 47 over the last week.'])
  })

  it('weights regressing lifts and very low readiness more heavily', () => {
    expect(deloadAdvice({ weeklySets: steady(4), lifts: ['regressing', 'regressing'] }).level).toBe('recommended')
    expect(deloadAdvice({ weeklySets: steady(4), recentReadiness: [35, 38, 30, 39] }).level).toBe('recommended')
    expect(deloadAdvice({ weeklySets: steady(4), lifts: ['plateau', 'progressing', 'progressing'] }).level).toBe('none')
  })

  it('needs four readiness values', () => {
    expect(deloadAdvice({ weeklySets: steady(4), recentReadiness: [20, 20, 20] }).level).toBe('none')
  })

  it('stays quiet right after an easy week', () => {
    const advice = deloadAdvice({
      weeklySets: [60, 61, 62, 60, 61, 62, 25, 60, 61],
      lifts: ['regressing', 'regressing'],
      recentReadiness: [30, 30, 30, 30],
    })
    expect(advice.hardWeeks).toBe(2)
    expect(advice.level).toBe('none')
    expect(advice.reasons).toEqual([])
  })
})
