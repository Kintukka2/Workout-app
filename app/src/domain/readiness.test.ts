// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { DailyCheckin, Day } from '@/data/types'
import { addDays } from './dates'
import { computeReadiness, loadRatioScore, READINESS_WEIGHTS, sleepDurationScore } from './readiness'

const DAY: Day = '2026-06-15'

function checkin(overrides: Partial<DailyCheckin> = {}, day: Day = DAY): DailyCheckin {
  return { day, createdAt: 0, updatedAt: 0, ...overrides }
}

/** `n` earlier check-ins with a steady HRV and resting heart rate. */
function baselineHistory(n: number, hrvMs = 60, restingHr = 55): DailyCheckin[] {
  return Array.from({ length: n }, (_, i) => checkin({ hrvMs, restingHr }, addDays(DAY, -(i + 1))))
}

/** Daily load: `sets` on every `every`-th day for 28 days before DAY. */
function steadyLoad(sets = 20, every = 2): Map<Day, number> {
  const load = new Map<Day, number>()
  for (let i = 1; i <= 28; i++) if (i % every === 0) load.set(addDays(DAY, -i), sets)
  return load
}

describe('component scores', () => {
  it('scores sleep duration', () => {
    expect(sleepDurationScore(9)).toBe(100)
    expect(sleepDurationScore(8)).toBe(100)
    expect(sleepDurationScore(7)).toBe(85)
    expect(sleepDurationScore(6.5)).toBeCloseTo(72.5, 6)
    expect(sleepDurationScore(6)).toBe(60)
    expect(sleepDurationScore(5)).toBe(35)
    expect(sleepDurationScore(3)).toBe(10)
  })

  it('scores the load ratio', () => {
    expect(loadRatioScore(0)).toBe(100)
    expect(loadRatioScore(0.8)).toBe(100)
    expect(loadRatioScore(1.05)).toBeCloseTo(87.5, 6)
    expect(loadRatioScore(1.3)).toBe(75)
    expect(loadRatioScore(2)).toBe(20)
    expect(loadRatioScore(3)).toBe(20)
  })

  it('has weights that add up to one', () => {
    expect(Object.values(READINESS_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9)
  })
})

describe('computeReadiness', () => {
  it('returns nothing without any data', () => {
    expect(computeReadiness({ day: DAY })).toBeUndefined()
    expect(computeReadiness({ day: DAY, checkin: checkin({ note: 'hello' }) })).toBeUndefined()
    expect(computeReadiness({ day: DAY, load: new Map() })).toBeUndefined()
  })

  it('scores a single contributor on its own', () => {
    const result = computeReadiness({ day: DAY, checkin: checkin({ sleepHours: 7 }) })
    expect(result).toMatchObject({ day: DAY, score: 85, level: 'high', coverage: 0.3 })
    expect(result?.contributors).toHaveLength(1)
    expect(result?.contributors[0]).toMatchObject({ id: 'sleep', name: 'Sleep', score: 85, weight: 1, detail: '7 h' })
    expect(result?.contributors[0]?.impact).toBeCloseTo(0, 9)
    expect(result?.summary).toBe('Based on sleep alone.')
  })

  it('blends sleep duration and quality', () => {
    const result = computeReadiness({ day: DAY, checkin: checkin({ sleepHours: 6, sleepQuality: 3 }) })
    // 60 * 0.6 + 50 * 0.4
    expect(result?.contributors[0]?.score).toBeCloseTo(56, 6)
    expect(result?.contributors[0]?.detail).toBe('6 h, quality 3/5')
    const qualityOnly = computeReadiness({ day: DAY, checkin: checkin({ sleepQuality: 5 }) })
    expect(qualityOnly?.score).toBe(100)
    expect(qualityOnly?.contributors[0]?.detail).toBe('quality 5/5')
  })

  it('inverts soreness and stress', () => {
    const sore = computeReadiness({ day: DAY, checkin: checkin({ soreness: 5 }) })
    expect(sore?.score).toBe(0)
    const fresh = computeReadiness({ day: DAY, checkin: checkin({ soreness: 1 }) })
    expect(fresh?.score).toBe(100)
    const stressed = computeReadiness({ day: DAY, checkin: checkin({ stress: 4 }) })
    expect(stressed?.score).toBe(25)
    const upbeat = computeReadiness({ day: DAY, checkin: checkin({ mood: 4, energy: 4 }) })
    expect(upbeat?.score).toBe(75)
  })

  it('weights contributors and re-normalises over those present', () => {
    const result = computeReadiness({ day: DAY, checkin: checkin({ sleepHours: 8, soreness: 5 }) })!
    // Sleep 100 at 0.30, soreness 0 at 0.15.
    expect(result.score).toBe(67)
    expect(result.coverage).toBeCloseTo(0.45, 9)
    const sleep = result.contributors.find((c) => c.id === 'sleep')!
    const soreness = result.contributors.find((c) => c.id === 'soreness')!
    expect(sleep.weight).toBeCloseTo(2 / 3, 9)
    expect(soreness.weight).toBeCloseTo(1 / 3, 9)
    expect(sleep.impact).toBeGreaterThan(0)
    expect(soreness.impact).toBeLessThan(0)
    expect(sleep.impact + soreness.impact).toBeCloseTo(0, 9)
    expect(result.contributors[0]?.id).toBe('sleep')
    expect(result.summary).toBe('Held back mostly by soreness.')
  })

  it('judges HRV and resting heart rate against the personal baseline', () => {
    const history = baselineHistory(10)
    const onBaseline = computeReadiness({ day: DAY, checkin: checkin({ hrvMs: 60, restingHr: 55 }), history })!
    expect(onBaseline.contributors.find((c) => c.id === 'hrv')?.score).toBeCloseTo(70, 6)
    expect(onBaseline.contributors.find((c) => c.id === 'resting_hr')?.score).toBeCloseTo(70, 6)
    expect(onBaseline.contributors.find((c) => c.id === 'hrv')?.detail).toBe('60 ms, baseline 60 ms')

    const good = computeReadiness({ day: DAY, checkin: checkin({ hrvMs: 72, restingHr: 50 }), history })!
    expect(good.contributors.find((c) => c.id === 'hrv')?.score).toBeCloseTo(100, 6)
    expect(good.contributors.find((c) => c.id === 'resting_hr')?.score).toBeCloseTo(100, 6)

    const bad = computeReadiness({ day: DAY, checkin: checkin({ hrvMs: 48, restingHr: 60 }), history })!
    expect(bad.contributors.find((c) => c.id === 'hrv')?.score).toBeCloseTo(40, 6)
    expect(bad.contributors.find((c) => c.id === 'resting_hr')?.score).toBeCloseTo(40, 6)
  })

  it('skips HRV and resting heart rate without a baseline', () => {
    const result = computeReadiness({ day: DAY, checkin: checkin({ hrvMs: 60, restingHr: 55, energy: 3 }), history: baselineHistory(4) })!
    expect(result.contributors.map((c) => c.id)).toEqual(['energy'])
    // Check-ins from today onward or older than 30 days do not count toward the baseline.
    const stale = [
      ...Array.from({ length: 10 }, (_, i) => checkin({ hrvMs: 60 }, addDays(DAY, -(40 + i)))),
      checkin({ hrvMs: 60 }, DAY),
      checkin({ hrvMs: 60 }, addDays(DAY, 1)),
    ]
    expect(computeReadiness({ day: DAY, checkin: checkin({ hrvMs: 60 }), history: stale })).toBeUndefined()
  })

  it('scores training load from the last week against the usual week', () => {
    const steady = computeReadiness({ day: DAY, load: steadyLoad() })!
    const load = steady.contributors[0]!
    expect(load.id).toBe('training_load')
    // 60 sets in the last 7 days against a usual 70; rested yesterday.
    expect(load.detail).toBe('60 sets in 7 days, usually 70')
    expect(load.score).toBeCloseTo(loadRatioScore(60 / 70), 6)
    expect(steady.level).toBe('high')
  })

  it('penalises a spike and a big session yesterday', () => {
    const spike = steadyLoad()
    for (let i = 1; i <= 7; i++) spike.set(addDays(DAY, -i), 30)
    const spiked = computeReadiness({ day: DAY, load: spike })!
    const steady = computeReadiness({ day: DAY, load: steadyLoad() })!
    expect(spiked.contributors[0]!.score).toBeLessThan(steady.contributors[0]!.score - 30)

    const yesterday = steadyLoad()
    yesterday.set(addDays(DAY, -1), 20)
    const tired = computeReadiness({ day: DAY, load: yesterday })!
    expect(tired.contributors[0]!.score).toBeLessThan(steady.contributors[0]!.score)
  })

  it('ignores load when there has been no training in four weeks', () => {
    const old = new Map<Day, number>([[addDays(DAY, -40), 20]])
    expect(computeReadiness({ day: DAY, load: old })).toBeUndefined()
  })

  it('combines everything into a full-coverage score', () => {
    const result = computeReadiness({
      day: DAY,
      checkin: checkin({
        sleepHours: 7.5,
        sleepQuality: 4,
        energy: 4,
        soreness: 2,
        stress: 2,
        mood: 4,
        hrvMs: 63,
        restingHr: 54,
      }),
      history: baselineHistory(14),
      load: steadyLoad(),
    })!
    expect(result.coverage).toBeCloseTo(1, 9)
    expect(result.contributors).toHaveLength(8)
    expect(result.contributors.reduce((sum, c) => sum + c.weight, 0)).toBeCloseTo(1, 9)
    expect(result.contributors.reduce((sum, c) => sum + c.impact, 0)).toBeCloseTo(0, 9)
    expect(result.score).toBeGreaterThanOrEqual(75)
    expect(result.score).toBeLessThanOrEqual(90)
    expect(['good', 'high']).toContain(result.level)
  })

  it('grades the score into levels', () => {
    const level = (soreness: 1 | 2 | 3 | 4 | 5) => computeReadiness({ day: DAY, checkin: checkin({ soreness }) })?.level
    expect(level(5)).toBe('low')
    expect(level(4)).toBe('low')
    expect(level(3)).toBe('moderate')
    expect(level(2)).toBe('good')
    expect(level(1)).toBe('high')
  })

  it('summarises what stands out', () => {
    const helped = computeReadiness({ day: DAY, checkin: checkin({ sleepHours: 8, energy: 3 }) })
    expect(helped?.summary).toBe('Helped most by sleep.')
    const flat = computeReadiness({ day: DAY, checkin: checkin({ energy: 3, mood: 3 }) })
    expect(flat?.summary).toBe('Nothing stands out today.')
  })
})
