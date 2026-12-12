// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import type { Exercise } from '@/data/types'
import { at, makeExercise, makeSet, makeWorkout, makeWorkoutExercise, resetFactoryIds } from '@/test/factories'
import { MS_PER_HOUR } from './dates'
import {
  FRESH_THRESHOLD,
  groupRecovery,
  muscleRecovery,
  overallFreshness,
  recoveryStatus,
  setEffort,
} from './recovery'

const bench = makeExercise({ id: 'bench', primary: ['chest'], secondary: ['triceps', 'front_delts'] })
const curl = makeExercise({ id: 'curl', primary: ['biceps'], secondary: ['forearms'] })
const squat = makeExercise({ id: 'squat', primary: ['quads', 'glutes'], secondary: ['hamstrings', 'lower_back'] })
const index = new Map<string, Exercise>([bench, curl, squat].map((e) => [e.id, e]))

const START = at(2026, 3, 2, 18)
const END = START + MS_PER_HOUR
const sets = (n: number): [number, number][] => Array.from({ length: n }, () => [100, 8] as [number, number])
const benchDay = (n: number) => makeWorkout([makeWorkoutExercise('bench', sets(n))], { startedAt: START })

beforeEach(() => resetFactoryIds())

describe('setEffort', () => {
  it('weights sets by type and effort', () => {
    expect(setEffort(makeSet(100, 5))).toBe(1)
    expect(setEffort(makeSet(100, 5, { type: 'warmup' }))).toBe(0)
    expect(setEffort(makeSet(100, 5, { done: false }))).toBe(0)
    expect(setEffort(makeSet(100, 5, { type: 'failure' }))).toBe(1.2)
    expect(setEffort(makeSet(100, 5, { type: 'drop' }))).toBe(0.7)
    expect(setEffort(makeSet(100, 5, { rpe: 10 }))).toBe(1.15)
    expect(setEffort(makeSet(100, 5, { rpe: 9 }))).toBe(1.1)
    expect(setEffort(makeSet(100, 5, { rpe: 8 }))).toBe(1)
    expect(setEffort(makeSet(100, 5, { rpe: 7 }))).toBe(0.85)
    expect(setEffort(makeSet(100, 5, { rpe: 6 }))).toBe(0.7)
  })
})

describe('muscleRecovery', () => {
  it('reads fully fresh with no training', () => {
    const recovery = muscleRecovery([], index, { now: END })
    expect(recovery.chest).toEqual({ muscle: 'chest', freshness: 1, fatigue: 0, hoursToFresh: 0, status: 'fresh' })
    expect(overallFreshness(recovery)).toBe(1)
  })

  it('reads empty straight after a full session and recovers with time', () => {
    const workout = benchDay(8)
    const after = muscleRecovery([workout], index, { now: END })
    expect(after.chest.freshness).toBe(0)
    expect(after.chest.fatigue).toBeCloseTo(8, 6)
    expect(after.chest.status).toBe('fatigued')
    expect(after.chest.lastTrainedAt).toBe(END)
    expect(after.chest.hoursSinceTrained).toBe(0)
    // Secondary muscles take half the dose.
    expect(after.triceps.freshness).toBeCloseTo(0.5, 6)
    expect(after.quads.freshness).toBe(1)

    // The chest half-life is 28 hours.
    const day = muscleRecovery([workout], index, { now: END + 28 * MS_PER_HOUR })
    expect(day.chest.freshness).toBeCloseTo(0.5, 6)
    expect(day.chest.status).toBe('recovering')
    const twoHalfLives = muscleRecovery([workout], index, { now: END + 56 * MS_PER_HOUR })
    expect(twoHalfLives.chest.freshness).toBeCloseTo(0.75, 6)
    const week = muscleRecovery([workout], index, { now: END + 7 * 24 * MS_PER_HOUR })
    expect(week.chest.freshness).toBeGreaterThan(0.98)
    expect(week.chest.status).toBe('fresh')
  })

  it('predicts when the muscle will be fresh again', () => {
    const workout = benchDay(8)
    const after = muscleRecovery([workout], index, { now: END })
    // 8 set-equivalents must fall to 1.6: log2(5) half-lives.
    expect(after.chest.hoursToFresh).toBeCloseTo(28 * Math.log2(5), 6)
    const later = muscleRecovery([workout], index, { now: END + after.chest.hoursToFresh * MS_PER_HOUR })
    expect(later.chest.freshness).toBeCloseTo(FRESH_THRESHOLD, 6)
    expect(later.chest.hoursToFresh).toBeCloseTo(0, 6)
  })

  it('takes longer to clear more volume', () => {
    const light = muscleRecovery([benchDay(4)], index, { now: END + 24 * MS_PER_HOUR })
    const heavy = muscleRecovery([benchDay(16)], index, { now: END + 24 * MS_PER_HOUR })
    expect(heavy.chest.freshness).toBeLessThan(light.chest.freshness)
    expect(heavy.chest.hoursToFresh).toBeGreaterThan(light.chest.hoursToFresh)
    expect(heavy.chest.freshness).toBe(0)
  })

  it('clears small muscles faster than large ones', () => {
    const workout = makeWorkout(
      [makeWorkoutExercise('curl', sets(8)), makeWorkoutExercise('squat', sets(8))],
      { startedAt: START },
    )
    const recovery = muscleRecovery([workout], index, { now: END + 36 * MS_PER_HOUR })
    expect(recovery.biceps.freshness).toBeGreaterThan(recovery.quads.freshness)
  })

  it('uses each set\'s own completion time when known', () => {
    const early = makeSet(100, 8, { completedAt: START })
    const late = makeSet(100, 8, { completedAt: END })
    const workout = makeWorkout([makeWorkoutExercise('bench', [early, late])], { startedAt: START })
    const recovery = muscleRecovery([workout], index, { now: END })
    expect(recovery.chest.fatigue).toBeCloseTo(1 + 0.5 ** (1 / 28), 6)
    expect(recovery.chest.lastTrainedAt).toBe(END)
  })

  it('adds up sessions and ignores old, future and unknown ones', () => {
    const recent = benchDay(4)
    const old = makeWorkout([makeWorkoutExercise('bench', sets(8))], { startedAt: START - 30 * 24 * MS_PER_HOUR })
    const future = makeWorkout([makeWorkoutExercise('bench', sets(8))], { startedAt: END + 5 * MS_PER_HOUR })
    const unknown = makeWorkout([makeWorkoutExercise('mystery', sets(8))], { startedAt: START })
    const recovery = muscleRecovery([recent, old, future, unknown], index, { now: END })
    expect(recovery.chest.fatigue).toBeCloseTo(4, 6)
    expect(recovery.chest.freshness).toBeCloseTo(0.5, 6)
  })

  it('counts warm-ups for nothing and hard sets for more', () => {
    const workout = makeWorkout(
      [
        makeWorkoutExercise('bench', [
          makeSet(40, 10, { type: 'warmup' }),
          makeSet(100, 8, { rpe: 10 }),
          makeSet(100, 6, { type: 'failure' }),
        ]),
      ],
      { startedAt: START },
    )
    const recovery = muscleRecovery([workout], index, { now: END })
    expect(recovery.chest.fatigue).toBeCloseTo(1.15 + 1.2, 6)
  })

  it('accepts a larger capacity', () => {
    const recovery = muscleRecovery([benchDay(8)], index, { now: END, capacity: 16 })
    expect(recovery.chest.freshness).toBeCloseTo(0.5, 6)
  })
})

describe('summaries', () => {
  it('grades freshness', () => {
    expect(recoveryStatus(1)).toBe('fresh')
    expect(recoveryStatus(0.8)).toBe('fresh')
    expect(recoveryStatus(0.79)).toBe('recovering')
    expect(recoveryStatus(0.5)).toBe('recovering')
    expect(recoveryStatus(0.49)).toBe('fatigued')
  })

  it('rolls muscles up into groups', () => {
    const recovery = muscleRecovery([benchDay(8)], index, { now: END })
    const groups = groupRecovery(recovery)
    expect(groups.map((g) => g.group)).toEqual(['chest', 'back', 'shoulders', 'arms', 'core', 'legs'])
    const chest = groups.find((g) => g.group === 'chest')
    expect(chest).toMatchObject({ freshness: 0, limiting: 'chest', status: 'fatigued' })
    const arms = groups.find((g) => g.group === 'arms')
    // Biceps and forearms fresh, triceps at 0.5.
    expect(arms?.freshness).toBeCloseTo((1 + 0.5 + 1) / 3, 6)
    expect(arms?.limiting).toBe('triceps')
    expect(groups.find((g) => g.group === 'legs')?.freshness).toBe(1)
    expect(overallFreshness(recovery)).toBeLessThan(1)
  })
})
