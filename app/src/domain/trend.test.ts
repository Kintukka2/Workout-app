// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { BodyEntry } from '@/data/types'
import { addDays, dayAt } from './dates'
import {
  bodyFatSeries,
  linearRegression,
  measurementSeries,
  movingAverage,
  projectTargetDay,
  seriesChange,
  smoothTrend,
  weeklyRate,
  weightSeries,
  weightTrend,
  type DayValue,
} from './trend'

const START = '2026-01-01'
const series = (values: number[], step = 1): DayValue[] => values.map((value, i) => ({ day: addDays(START, i * step), value }))

let n = 0
function entry(day: string, overrides: Partial<BodyEntry> = {}, hour = 7): BodyEntry {
  n += 1
  const ts = dayAt(day, hour)
  return { id: `b${n}`, day, ts, createdAt: ts, updatedAt: ts, ...overrides }
}

describe('smoothTrend', () => {
  it('starts at the first reading and moves a tenth of the way each day', () => {
    const trend = smoothTrend(series([80, 81, 81]))
    expect(trend.map((p) => p.trend)).toEqual([80, 80.1, 80.19])
    expect(trend.map((p) => p.value)).toEqual([80, 81, 81])
  })

  it('stays flat for a flat series and lags a moving one', () => {
    expect(smoothTrend(series([75, 75, 75, 75])).every((p) => p.trend === 75)).toBe(true)
    const falling = smoothTrend(series(Array.from({ length: 30 }, (_, i) => 90 - i * 0.2)))
    const last = falling.at(-1)!
    expect(last.trend).toBeGreaterThan(last.value)
    expect(last.trend).toBeLessThan(90)
  })

  it('moves further after a gap', () => {
    const daily = smoothTrend(series([80, 82]))
    const gap = smoothTrend(series([80, 82], 5))
    expect(daily[1]!.trend).toBeCloseTo(80.2, 9)
    expect(gap[1]!.trend).toBeCloseTo(80 + 2 * (1 - 0.9 ** 5), 9)
  })

  it('damps noise', () => {
    const noisy = series(Array.from({ length: 40 }, (_, i) => 80 + (i % 2 === 0 ? 0.8 : -0.8)))
    const trend = smoothTrend(noisy)
    const tail = trend.slice(-10).map((p) => p.trend)
    expect(Math.max(...tail) - Math.min(...tail)).toBeLessThan(0.2)
  })

  it('sorts by day and lets the last duplicate win', () => {
    const trend = smoothTrend([
      { day: '2026-01-03', value: 82 },
      { day: '2026-01-01', value: 80 },
      { day: '2026-01-01', value: 81 },
    ])
    expect(trend.map((p) => p.day)).toEqual(['2026-01-01', '2026-01-03'])
    expect(trend[0]!.value).toBe(81)
  })

  it('honours alpha and handles empty input', () => {
    expect(smoothTrend(series([80, 90]), 0.5)[1]!.trend).toBe(85)
    expect(smoothTrend([])).toEqual([])
  })
})

describe('helpers', () => {
  it('computes a moving average', () => {
    expect(movingAverage([1, 2, 3, 4, 5], 3)).toEqual([1, 1.5, 2, 3, 4])
    expect(movingAverage([4, 6], 1)).toEqual([4, 6])
    expect(movingAverage([], 3)).toEqual([])
  })

  it('fits a line', () => {
    const fit = linearRegression([
      { x: 0, y: 1 },
      { x: 1, y: 3 },
      { x: 2, y: 5 },
    ])
    expect(fit).toEqual({ slope: 2, intercept: 1, r2: 1 })
    const noisy = linearRegression([
      { x: 0, y: 0 },
      { x: 1, y: 2 },
      { x: 2, y: 1 },
      { x: 3, y: 3 },
    ])!
    expect(noisy.slope).toBeCloseTo(0.8, 9)
    expect(noisy.r2).toBeGreaterThan(0)
    expect(noisy.r2).toBeLessThan(1)
    expect(linearRegression([{ x: 1, y: 1 }])).toBeUndefined()
    expect(linearRegression([{ x: 1, y: 1 }, { x: 1, y: 2 }])).toBeUndefined()
    expect(linearRegression([{ x: 0, y: 5 }, { x: 1, y: 5 }])).toEqual({ slope: 0, intercept: 5, r2: 1 })
  })

  it('measures the weekly rate of a trend', () => {
    const points = series(Array.from({ length: 30 }, (_, i) => 80 - i * 0.1)).map((p) => ({ ...p, trend: p.value }))
    expect(weeklyRate(points)).toBeCloseTo(-0.7, 9)
    expect(weeklyRate(points, 7)).toBeCloseTo(-0.7, 9)
    expect(weeklyRate([])).toBeUndefined()
    expect(weeklyRate(points.slice(0, 1))).toBeUndefined()
  })

  it('projects when a target will be reached', () => {
    expect(projectTargetDay(80, 78, -0.5, '2026-01-01')).toBe('2026-01-29')
    expect(projectTargetDay(80, 82, 0.25, '2026-01-01')).toBe('2026-02-26')
    expect(projectTargetDay(80, 80, -0.5, '2026-01-01')).toBe('2026-01-01')
    // Moving the wrong way, or not moving.
    expect(projectTargetDay(80, 78, 0.5, '2026-01-01')).toBeUndefined()
    expect(projectTargetDay(80, 78, 0, '2026-01-01')).toBeUndefined()
    // More than ten years away.
    expect(projectTargetDay(80, 20, -0.01, '2026-01-01')).toBeUndefined()
  })

  it('reports the change across a series', () => {
    expect(seriesChange(series([80, 81, 78]))).toEqual({ change: -2, fraction: -0.025 })
    expect(seriesChange(series([80]))).toBeUndefined()
    expect(seriesChange([])).toBeUndefined()
  })
})

describe('body entry series', () => {
  const entries = [
    entry('2026-01-02', { weightKg: 80.4 }),
    entry('2026-01-01', { weightKg: 80, bodyFatPct: 18 }),
    entry('2026-01-02', { weightKg: 80.9 }, 21),
    entry('2026-01-03', { measurementsCm: { waist: 84, bicepLeft: 38 } }),
    entry('2026-01-04', { weightKg: 80.2, measurementsCm: { waist: 83.5 } }),
  ]

  it('takes the last reading of each day, in day order', () => {
    expect(weightSeries(entries)).toEqual([
      { day: '2026-01-01', value: 80 },
      { day: '2026-01-02', value: 80.9 },
      { day: '2026-01-04', value: 80.2 },
    ])
  })

  it('extracts body fat and tape sites', () => {
    expect(bodyFatSeries(entries)).toEqual([{ day: '2026-01-01', value: 18 }])
    expect(measurementSeries(entries, 'waist')).toEqual([
      { day: '2026-01-03', value: 84 },
      { day: '2026-01-04', value: 83.5 },
    ])
    expect(measurementSeries(entries, 'calfLeft')).toEqual([])
  })

  it('builds a weight trend summary', () => {
    const daily = Array.from({ length: 30 }, (_, i) => entry(addDays(START, i), { weightKg: 85 - i * 0.1 }))
    const trend = weightTrend(daily)
    expect(trend.points).toHaveLength(30)
    expect(trend.latestKg).toBeCloseTo(82.1, 9)
    expect(trend.trendKg!).toBeGreaterThan(82.1)
    expect(trend.ratePerWeekKg!).toBeLessThan(-0.4)
    expect(trend.ratePerWeekKg!).toBeGreaterThan(-0.75)
    expect(trend.totalChangeKg!).toBeLessThan(0)
    expect(weightTrend([])).toEqual({ points: [] })
  })
})
