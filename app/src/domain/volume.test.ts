// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import type { Exercise } from '@/data/types'
import { at, makeExercise, makeSet, makeWorkout, makeWorkoutExercise, resetFactoryIds } from '@/test/factories'
import {
  addMuscleSets,
  averageWeeklyMuscleSets,
  dailyLoad,
  effectiveLoadKg,
  emptyMuscleSets,
  exerciseVolume,
  groupBalance,
  groupSets,
  isWorkingSet,
  lookupExercise,
  muscleSets,
  setVolumeKg,
  splitBalance,
  summarizeWorkout,
  tonnageKg,
  volumeStatus,
  weeklyVolume,
} from './volume'

const bench = makeExercise({ id: 'bench', primary: ['chest'], secondary: ['triceps', 'front_delts'] })
const row = makeExercise({ id: 'row', primary: ['lats', 'upper_back'], secondary: ['biceps', 'rear_delts'] })
const squat = makeExercise({ id: 'squat', primary: ['quads', 'glutes'], secondary: ['hamstrings', 'lower_back'] })
const pullup = makeExercise({ id: 'pullup', primary: ['lats'], secondary: ['biceps'], tracking: 'bodyweight_reps' })
const dip = makeExercise({ id: 'dip', primary: ['chest'], secondary: ['triceps'], tracking: 'assisted_bodyweight' })
const plank = makeExercise({ id: 'plank', primary: ['abs'], secondary: [], tracking: 'duration' })
const index = new Map<string, Exercise>([bench, row, squat, pullup, dip, plank].map((e) => [e.id, e]))

beforeEach(() => resetFactoryIds())

describe('set volume', () => {
  it('counts only finished working sets', () => {
    expect(isWorkingSet(makeSet(100, 5))).toBe(true)
    expect(isWorkingSet(makeSet(100, 5, { type: 'warmup' }))).toBe(false)
    expect(isWorkingSet(makeSet(100, 5, { done: false }))).toBe(false)
    expect(isWorkingSet(makeSet(100, 5, { type: 'drop' }))).toBe(true)
    expect(isWorkingSet(makeSet(100, 5, { type: 'failure' }))).toBe(true)
  })

  it('multiplies weight by reps for loaded exercises only', () => {
    expect(setVolumeKg(makeSet(100, 5))).toBe(500)
    expect(setVolumeKg(makeSet(100, 5, { type: 'warmup' }))).toBe(0)
    expect(setVolumeKg(makeSet(100, 5, { done: false }))).toBe(0)
    expect(setVolumeKg(makeSet(undefined, 12), 'bodyweight_reps')).toBe(0)
    expect(setVolumeKg(makeSet(20, 8), 'weighted_bodyweight')).toBe(160)
    // Assistance is not load.
    expect(setVolumeKg(makeSet(30, 8), 'assisted_bodyweight')).toBe(0)
    expect(setVolumeKg(makeSet(undefined, undefined, { durationSec: 60 }), 'duration')).toBe(0)
    expect(setVolumeKg(makeSet(100, undefined))).toBe(0)
  })

  it('computes the load including body weight', () => {
    expect(effectiveLoadKg({ weightKg: 100 }, 'weight_reps', 80)).toBe(100)
    expect(effectiveLoadKg({}, 'bodyweight_reps', 80)).toBe(80)
    expect(effectiveLoadKg({ weightKg: 20 }, 'weighted_bodyweight', 80)).toBe(100)
    expect(effectiveLoadKg({ weightKg: 30 }, 'assisted_bodyweight', 80)).toBe(50)
    expect(effectiveLoadKg({ weightKg: 100 }, 'assisted_bodyweight', 80)).toBe(0)
    expect(effectiveLoadKg({ weightKg: 40 }, 'weight_distance')).toBe(40)
    expect(effectiveLoadKg({}, 'duration', 80)).toBe(0)
    expect(effectiveLoadKg({}, 'bodyweight_reps')).toBe(0)
  })
})

describe('exercise and workout totals', () => {
  it('totals one exercise', () => {
    const sets = [makeSet(60, 5, { type: 'warmup' }), makeSet(100, 5), makeSet(100, 4), makeSet(90, 8, { done: false })]
    const volume = exerciseVolume(sets)
    expect(volume.sets).toBe(2)
    expect(volume.reps).toBe(9)
    expect(volume.volumeKg).toBe(900)
    expect(volume.topWeightKg).toBe(100)
    expect(volume.bestE1rmKg).toBeCloseTo(116.667, 3)
  })

  it('gives no e1RM or top weight to unloaded tracking types', () => {
    const volume = exerciseVolume([makeSet(30, 8)], 'assisted_bodyweight')
    expect(volume).toMatchObject({ sets: 1, reps: 8, volumeKg: 0, topWeightKg: 0, bestE1rmKg: 0 })
  })

  it('summarises a workout', () => {
    const exercises = [
      makeWorkoutExercise('bench', [
        [100, 5],
        [100, 5],
      ]),
      makeWorkoutExercise('pullup', [makeSet(undefined, 10), makeSet(undefined, 8)]),
      makeWorkoutExercise('dip', [[30, 8]]),
      makeWorkoutExercise('row', [makeSet(80, 8, { done: false })]),
    ]
    exercises[0]!.sets[0]!.prs = ['weight', 'e1rm']
    exercises[0]!.sessionVolumePR = true
    const totals = summarizeWorkout(exercises, index)
    expect(totals).toEqual({ exercises: 3, sets: 5, reps: 36, volumeKg: 1000, prs: 3 })
    // Without the index everything is treated as weight x reps.
    expect(summarizeWorkout(exercises).volumeKg).toBe(1000 + 240)
  })

  it('sums tonnage from stored totals', () => {
    const a = makeWorkout([makeWorkoutExercise('bench', [[100, 5]])])
    const b = makeWorkout([makeWorkoutExercise('squat', [[140, 5]])])
    expect(tonnageKg([a, b])).toBe(1200)
    expect(tonnageKg([])).toBe(0)
  })
})

describe('muscle sets', () => {
  it('counts primaries as 1 and secondaries as 0.5', () => {
    const tally = emptyMuscleSets()
    addMuscleSets(tally, bench, 3)
    expect(tally.chest).toBe(3)
    expect(tally.triceps).toBe(1.5)
    expect(tally.front_delts).toBe(1.5)
    expect(tally.lats).toBe(0)
  })

  it('never counts a muscle twice for one exercise', () => {
    const odd = makeExercise({ primary: ['chest', 'chest'], secondary: ['chest', 'triceps', 'triceps'] })
    const tally = emptyMuscleSets()
    addMuscleSets(tally, odd, 2)
    expect(tally.chest).toBe(2)
    expect(tally.triceps).toBe(1)
  })

  it('aggregates over workouts, skipping warm-ups and unknown exercises', () => {
    const workouts = [
      makeWorkout([
        makeWorkoutExercise('bench', [makeSet(60, 5, { type: 'warmup' }), [100, 5], [100, 5], [100, 5]]),
        makeWorkoutExercise('row', [
          [80, 8],
          [80, 8],
        ]),
        makeWorkoutExercise('mystery', [[10, 10]]),
      ]),
      makeWorkout([makeWorkoutExercise('squat', [[140, 5]]), makeWorkoutExercise('plank', [makeSet(undefined, undefined, { durationSec: 60 })])]),
    ]
    const sets = muscleSets(workouts, index)
    expect(sets.chest).toBe(3)
    expect(sets.triceps).toBe(1.5)
    expect(sets.lats).toBe(2)
    expect(sets.upper_back).toBe(2)
    expect(sets.biceps).toBe(1)
    expect(sets.quads).toBe(1)
    expect(sets.hamstrings).toBe(0.5)
    expect(sets.abs).toBe(1)
    expect(sets.calves).toBe(0)
  })

  it('accepts a function as the exercise index', () => {
    expect(lookupExercise((id) => index.get(id), 'bench')?.id).toBe('bench')
    expect(lookupExercise(undefined, 'bench')).toBeUndefined()
    const sets = muscleSets([makeWorkout([makeWorkoutExercise('bench', [[100, 5]])])], (id) => index.get(id))
    expect(sets.chest).toBe(1)
  })

  it('rolls muscles up into groups and shares', () => {
    const sets = emptyMuscleSets()
    sets.chest = 10
    sets.lats = 6
    sets.upper_back = 4
    sets.quads = 12
    sets.biceps = 4
    sets.abs = 4
    const groups = groupSets(sets)
    expect(groups).toEqual({ chest: 10, back: 10, shoulders: 0, arms: 4, core: 4, legs: 12 })
    const balance = groupBalance(sets)
    expect(balance.map((b) => b.group)).toEqual(['chest', 'back', 'shoulders', 'arms', 'core', 'legs'])
    expect(balance.reduce((sum, b) => sum + b.share, 0)).toBeCloseTo(1, 9)
    expect(balance.find((b) => b.group === 'legs')?.share).toBeCloseTo(0.3, 9)
    expect(groupBalance(emptyMuscleSets()).every((b) => b.share === 0)).toBe(true)
  })

  it('splits into push, pull, legs and core', () => {
    const sets = emptyMuscleSets()
    sets.chest = 8
    sets.triceps = 4
    sets.lats = 6
    sets.quads = 9
    sets.abs = 3
    const split = splitBalance(sets)
    expect(split).toMatchObject({ push: 12, pull: 6, legs: 9, core: 3 })
    expect(split.pushPullRatio).toBe(2)
    expect(splitBalance(emptyMuscleSets()).pushPullRatio).toBeUndefined()
  })

  it('grades weekly volume against the target band', () => {
    expect(volumeStatus(0)).toBe('none')
    expect(volumeStatus(6)).toBe('low')
    expect(volumeStatus(10)).toBe('in_range')
    expect(volumeStatus(20)).toBe('in_range')
    expect(volumeStatus(24)).toBe('high')
  })
})

describe('weekly volume', () => {
  // 2026-01-05 is a Monday.
  const workouts = [
    makeWorkout([makeWorkoutExercise('bench', [[100, 5], [100, 5]])], { startedAt: at(2026, 1, 5) }, index),
    makeWorkout([makeWorkoutExercise('squat', [[140, 5]])], { startedAt: at(2026, 1, 7), durationSec: 1800 }, index),
    makeWorkout([makeWorkoutExercise('row', [[80, 8]])], { startedAt: at(2026, 1, 20) }, index),
  ]

  it('returns one row per week without gaps', () => {
    const weeks = weeklyVolume(workouts, index, { end: '2026-01-25' })
    expect(weeks.map((w) => w.weekStart)).toEqual(['2026-01-05', '2026-01-12', '2026-01-19'])
    expect(weeks[0]).toMatchObject({ workouts: 2, sets: 3, reps: 15, tonnageKg: 1700, durationSec: 5400 })
    expect(weeks[0]!.muscleSets.chest).toBe(2)
    expect(weeks[0]!.groupSets.legs).toBe(2.5)
    expect(weeks[1]).toMatchObject({ workouts: 0, sets: 0, tonnageKg: 0 })
    expect(weeks[2]!.muscleSets.lats).toBe(1)
  })

  it('limits to the last n weeks', () => {
    const weeks = weeklyVolume(workouts, index, { end: '2026-01-25', weeks: 2 })
    expect(weeks.map((w) => w.weekStart)).toEqual(['2026-01-12', '2026-01-19'])
    expect(weeks[1]!.workouts).toBe(1)
  })

  it('respects the first day of the week', () => {
    // With Sunday weeks, Monday 5 Jan belongs to the week of Sunday 4 Jan.
    const weeks = weeklyVolume(workouts, index, { end: '2026-01-10', weekStartsOn: 0 })
    expect(weeks.map((w) => w.weekStart)).toEqual(['2026-01-04'])
    expect(weeks[0]!.workouts).toBe(2)
  })

  it('returns the current week for an empty history', () => {
    const weeks = weeklyVolume([], index, { end: '2026-01-25' })
    expect(weeks).toHaveLength(1)
    expect(weeks[0]).toMatchObject({ weekStart: '2026-01-19', workouts: 0 })
  })

  it('averages weekly muscle sets', () => {
    const weeks = weeklyVolume(workouts, index, { end: '2026-01-25' })
    const average = averageWeeklyMuscleSets(weeks)
    expect(average.chest).toBeCloseTo(2 / 3, 9)
    expect(average.lats).toBeCloseTo(1 / 3, 9)
    expect(averageWeeklyMuscleSets([]).chest).toBe(0)
  })

  it('totals working sets per day as training load', () => {
    const extra = makeWorkout([makeWorkoutExercise('bench', [[60, 10]])], { startedAt: at(2026, 1, 5, 7) }, index)
    const load = dailyLoad([...workouts, extra])
    expect(load.get('2026-01-05')).toBe(3)
    expect(load.get('2026-01-07')).toBe(1)
    expect(load.get('2026-01-06')).toBeUndefined()
  })
})
