// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { at, makeSet, makeWorkout, makeWorkoutExercise, resetFactoryIds } from '@/test/factories'
import { exerciseHistory, historyEntry, toPastSessions, toPerformancePoints } from './history'

beforeEach(() => resetFactoryIds())

const workouts = () => [
  makeWorkout([makeWorkoutExercise('bench', [[100, 5], [100, 4]]), makeWorkoutExercise('row', [[80, 8]])], { startedAt: at(2026, 1, 5), name: 'Upper A' }),
  makeWorkout([makeWorkoutExercise('squat', [[140, 5]])], { startedAt: at(2026, 1, 7) }),
  makeWorkout(
    [
      makeWorkoutExercise('bench', [makeSet(60, 8, { type: 'warmup' }), [102.5, 5], makeSet(102.5, 5, { done: false })], { note: 'Paused' }),
      makeWorkoutExercise('bench', [[90, 10]], { note: 'Back-off' }),
    ],
    { startedAt: at(2026, 1, 12), name: 'Upper B' },
  ),
  makeWorkout([makeWorkoutExercise('bench', [makeSet(100, 5, { done: false })])], { startedAt: at(2026, 1, 14) }),
]

describe('historyEntry', () => {
  it('summarises one workout', () => {
    const entry = historyEntry(workouts()[0]!, 'bench')!
    expect(entry).toMatchObject({ workoutName: 'Upper A', day: '2026-01-05', topWeightKg: 100, volumeKg: 900, reps: 9 })
    expect(entry.sets).toHaveLength(2)
    expect(entry.bestE1rmKg).toBeCloseTo(116.667, 3)
    expect(entry.note).toBeUndefined()
  })

  it('joins repeated entries, keeps warm-ups in the set list and drops unfinished sets', () => {
    const entry = historyEntry(workouts()[2]!, 'bench')!
    expect(entry.sets.map((s) => [s.type, s.weightKg, s.reps])).toEqual([
      ['warmup', 60, 8],
      ['normal', 102.5, 5],
      ['normal', 90, 10],
    ])
    // Warm-ups do not count toward the numbers.
    expect(entry.volumeKg).toBe(102.5 * 5 + 900)
    expect(entry.reps).toBe(15)
    expect(entry.topWeightKg).toBe(102.5)
    expect(entry.note).toBe('Paused\nBack-off')
  })

  it('returns nothing when the exercise was not done', () => {
    expect(historyEntry(workouts()[1]!, 'bench')).toBeUndefined()
    expect(historyEntry(workouts()[3]!, 'bench')).toBeUndefined()
  })

  it('respects the tracking type', () => {
    const w = makeWorkout([makeWorkoutExercise('pullup', [makeSet(undefined, 10)])])
    expect(historyEntry(w, 'pullup', 'bodyweight_reps')).toMatchObject({ volumeKg: 0, topWeightKg: 0, bestE1rmKg: 0, reps: 10 })
  })
})

describe('deload sessions', () => {
  const light = makeWorkout([makeWorkoutExercise('bench', [[90, 5]])], { startedAt: at(2026, 1, 19), deload: true })

  it('carries the flag into the history and the progression input', () => {
    const history = exerciseHistory([...workouts(), light], 'bench')
    expect(history.map((e) => e.deload ?? false)).toEqual([true, false, false])
    expect(toPastSessions(history).map((s) => s.deload ?? false)).toEqual([true, false, false])
    expect('deload' in history[1]!).toBe(false)
  })

  it('leaves lighter sessions out of performance series unless asked', () => {
    const history = exerciseHistory([...workouts(), light], 'bench')
    expect(toPerformancePoints(history)).toHaveLength(2)
    expect(toPerformancePoints(history, 'bestE1rmKg', { includeDeloads: true })).toHaveLength(3)
  })
})

describe('exerciseHistory', () => {
  it('lists sessions newest first', () => {
    const history = exerciseHistory(workouts(), 'bench')
    expect(history.map((e) => e.day)).toEqual(['2026-01-12', '2026-01-05'])
  })

  it('limits and cuts off by time', () => {
    expect(exerciseHistory(workouts(), 'bench', { limit: 1 }).map((e) => e.day)).toEqual(['2026-01-12'])
    expect(exerciseHistory(workouts(), 'bench', { before: at(2026, 1, 12) }).map((e) => e.day)).toEqual(['2026-01-05'])
    expect(exerciseHistory(workouts(), 'curl')).toEqual([])
  })

  it('converts for the progression engine and for charts', () => {
    const history = exerciseHistory(workouts(), 'bench')
    const sessions = toPastSessions(history)
    expect(sessions[0]!.ts).toBe(at(2026, 1, 12))
    expect(sessions[0]!.sets).toBe(history[0]!.sets)
    const points = toPerformancePoints(history)
    expect(points.map((p) => p.ts)).toEqual([at(2026, 1, 5), at(2026, 1, 12)])
    expect(points[1]!.value).toBeCloseTo(120, 6)
    expect(toPerformancePoints(history, 'volumeKg').map((p) => p.value)).toEqual([900, 1412.5])
    const bodyweight = exerciseHistory([makeWorkout([makeWorkoutExercise('pullup', [makeSet(undefined, 10)])])], 'pullup', { tracking: 'bodyweight_reps' })
    expect(toPerformancePoints(bodyweight)).toEqual([])
    expect(toPerformancePoints(bodyweight, 'reps').map((p) => p.value)).toEqual([10])
  })
})
