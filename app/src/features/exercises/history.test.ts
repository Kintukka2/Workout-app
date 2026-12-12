import { describe, expect, it } from 'vitest'
import type { ExerciseHistoryEntry, WorkoutSet } from '@/data/types'
import { at, makeSet } from '@/test/factories'
import { chartSeries, rangeStart, repMaxRows, setText, toChartRange } from './history'

const fmt = {
  weight: (kg: number) => `${kg} kg`,
  duration: (sec: number) => `${sec}s`,
  distance: (m: number) => `${m} m`,
}

const session = (day: number, sets: WorkoutSet[], overrides: Partial<ExerciseHistoryEntry> = {}): ExerciseHistoryEntry => {
  const working = sets.filter((set) => set.type !== 'warmup')
  return {
    workoutId: `w${day}`,
    workoutName: 'Workout',
    startedAt: at(2026, 3, day),
    day: `2026-03-${String(day).padStart(2, '0')}`,
    sets,
    topWeightKg: Math.max(0, ...working.map((set) => set.weightKg ?? 0)),
    bestE1rmKg: Math.max(0, ...working.map((set) => ((set.weightKg ?? 0) > 0 ? (set.weightKg ?? 0) * (1 + (set.reps ?? 0) / 30) : 0))),
    volumeKg: working.reduce((sum, set) => sum + (set.weightKg ?? 0) * (set.reps ?? 0), 0),
    reps: working.reduce((sum, set) => sum + (set.reps ?? 0), 0),
    ...overrides,
  }
}

describe('setText', () => {
  it('reads a set by how the exercise is tracked', () => {
    expect(setText(makeSet(80, 8), 'weight_reps', fmt)).toBe('80 kg × 8')
    expect(setText(makeSet(undefined, 12), 'bodyweight_reps', fmt)).toBe('12 reps')
    expect(setText(makeSet(undefined, 1), 'reps_only', fmt)).toBe('1 rep')
    expect(setText(makeSet(10, 6), 'weighted_bodyweight', fmt)).toBe('+10 kg × 6')
    expect(setText(makeSet(0, 9), 'weighted_bodyweight', fmt)).toBe('9 reps')
    expect(setText(makeSet(20, 8), 'assisted_bodyweight', fmt)).toBe('−20 kg × 8')
    expect(setText(makeSet(undefined, undefined, { durationSec: 45 }), 'duration', fmt)).toBe('45s')
    expect(setText(makeSet(undefined, undefined, { distanceM: 2400, durationSec: 720 }), 'distance_duration', fmt)).toBe('2400 m in 720s')
    expect(setText(makeSet(undefined, undefined, { durationSec: 720 }), 'distance_duration', fmt)).toBe('720s')
    expect(setText(makeSet(60, undefined, { distanceM: 20 }), 'weight_distance', fmt)).toBe('60 kg × 20 m')
  })
})

describe('chartSeries', () => {
  // Newest first, as the history hook returns it.
  const history = [
    session(20, [makeSet(60, 6)], { deload: true }),
    session(15, [makeSet(40, 10, { type: 'warmup' }), makeSet(82.5, 8), makeSet(82.5, 7)]),
    session(8, [makeSet(80, 8), makeSet(80, 8)]),
    session(1, [makeSet(77.5, 8)]),
  ]

  it('draws the estimated 1RM, the top set and the volume of a lift, oldest first', () => {
    const [e1rm, top, volume] = chartSeries(history, 'weight_reps')
    expect(e1rm?.title).toBe('Estimated 1RM')
    expect(top?.points.map((point) => point.value)).toEqual([77.5, 80, 82.5])
    expect(volume?.points.map((point) => point.value)).toEqual([620, 1280, 1237.5])
    expect(e1rm?.points.map((point) => point.ts)).toEqual([at(2026, 3, 1), at(2026, 3, 8), at(2026, 3, 15)])
  })

  it('leaves lighter sessions out and honours the start of the range', () => {
    const [e1rm] = chartSeries(history, 'weight_reps', at(2026, 3, 8))
    expect(e1rm?.points).toHaveLength(2)
    expect(chartSeries(history, 'weight_reps', at(2026, 4, 1))[0]?.points).toEqual([])
  })

  it('charts reps for bodyweight work and time for holds', () => {
    const pullUps = [session(2, [makeSet(undefined, 9), makeSet(undefined, 7)]), session(1, [makeSet(undefined, 8), makeSet(undefined, 8)])]
    const [best, total] = chartSeries(pullUps, 'bodyweight_reps')
    expect([best?.title, total?.title]).toEqual(['Best set', 'Total reps'])
    expect(best?.points.map((point) => point.value)).toEqual([8, 9])
    expect(total?.points.map((point) => point.value)).toEqual([16, 16])

    const planks = [session(1, [makeSet(undefined, undefined, { durationSec: 50 }), makeSet(undefined, undefined, { durationSec: 40 })])]
    const [longest, time] = chartSeries(planks, 'duration')
    expect(longest).toMatchObject({ unit: 'duration', points: [{ value: 50 }] })
    expect(time?.points[0]?.value).toBe(90)
  })

  it('drops sessions where a measure is zero', () => {
    // Sets of twenty have no estimated 1RM.
    const high = [session(1, [makeSet(40, 20)], { bestE1rmKg: 0 })]
    const [e1rm, top] = chartSeries(high, 'weight_reps')
    expect(e1rm?.points).toEqual([])
    expect(top?.points).toHaveLength(1)
  })
})

describe('rangeStart', () => {
  it('goes back whole days, today included, or not at all', () => {
    const now = at(2026, 6, 30, 18, 45)
    expect(rangeStart('all', now)).toBeUndefined()
    // 12 weeks: today and the 83 days before it, from midnight.
    expect(rangeStart('12w', now)).toBe(at(2026, 4, 8, 0))
    expect(rangeStart('6m', now)).toBe(at(2025, 12, 31, 0))
    expect(rangeStart('1y', now)).toBe(at(2025, 7, 2, 0))
  })

  it('takes in a workout from the first morning of the range, and not one from the evening before', () => {
    const now = at(2026, 6, 30, 7)
    const start = rangeStart('12w', now) as number
    expect(at(2026, 4, 8, 6)).toBeGreaterThanOrEqual(start)
    expect(at(2026, 4, 7, 22)).toBeLessThan(start)
  })
})

describe('toChartRange', () => {
  it('keeps a range that is offered', () => {
    expect(toChartRange('12w')).toBe('12w')
    expect(toChartRange('all')).toBe('all')
  })

  it('reads the three months this screen used to offer as twelve weeks', () => {
    expect(toChartRange('3m')).toBe('12w')
  })

  it('falls back for anything else', () => {
    expect(toChartRange('2y')).toBe('6m')
    expect(toChartRange(undefined)).toBe('6m')
    expect(toChartRange(null, 'all')).toBe('all')
  })
})

describe('repMaxRows', () => {
  const history = [
    session(15, [makeSet(100, 3), makeSet(90, 6), makeSet(60, 10, { type: 'warmup' }), makeSet(70, 12, { type: 'drop' })]),
    session(8, [makeSet(100, 3), makeSet(85, 8)]),
    session(1, [makeSet(95, 5)]),
  ]
  const rows = repMaxRows(history, 110)

  it('has a row for one to twelve reps', () => {
    expect(rows.map((row) => row.reps)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  })

  it('keeps the heaviest weight lifted for at least that many reps', () => {
    expect(rows[0]?.best).toMatchObject({ weightKg: 100, reps: 3 })
    expect(rows[2]?.best).toMatchObject({ weightKg: 100, reps: 3 })
    expect(rows[3]?.best).toMatchObject({ weightKg: 95, reps: 5 })
    expect(rows[5]?.best).toMatchObject({ weightKg: 90, reps: 6 })
    expect(rows[7]?.best).toMatchObject({ weightKg: 85, reps: 8 })
    // Warm-ups and drop sets hold no record, so nothing reaches nine reps.
    expect(rows[8]?.best).toBeUndefined()
  })

  it('dates a tie to the first time it was done', () => {
    expect(rows[0]?.best?.ts).toBe(at(2026, 3, 8))
  })

  it('predicts each row from the best estimated 1RM, or not at all without one', () => {
    expect(rows[0]?.estimatedKg).toBe(110)
    expect(rows[4]?.estimatedKg).toBeCloseTo(110 / (1 + 5 / 30), 6)
    expect(repMaxRows(history, undefined).every((row) => row.estimatedKg === undefined)).toBe(true)
    expect(repMaxRows([], 100).every((row) => row.best === undefined && row.estimatedKg !== undefined)).toBe(true)
  })
})
