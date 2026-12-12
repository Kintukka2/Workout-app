import { describe, expect, it } from 'vitest'
import type { Exercise } from '@/data/types'
import { at, makeExercise, makeSet, makeWorkout, makeWorkoutExercise } from '@/test/factories'
import {
  compareSessions,
  effortLabel,
  exerciseRecap,
  muscleWork,
  previousSession,
  workoutLength,
  workoutLengthChange,
  workoutRecap,
  workoutRecords,
} from './summary'

const bench = makeExercise({ id: 'bench', name: 'Bench Press', primary: ['chest'], secondary: ['triceps', 'front_delts'] })
const row = makeExercise({ id: 'row', name: 'Row', primary: ['lats', 'upper_back'], secondary: ['biceps'] })
const plank = makeExercise({ id: 'plank', name: 'Plank', primary: ['abs'], secondary: [], tracking: 'duration' })
const pullUp = makeExercise({ id: 'pull-up', name: 'Pull Up', primary: ['lats'], secondary: ['biceps'], tracking: 'weighted_bodyweight' })
const library: ReadonlyMap<string, Exercise> = new Map([bench, row, plank, pullUp].map((e) => [e.id, e]))

describe('workoutRecords', () => {
  it('reads the record flags off the sets, with their values', () => {
    const workout = makeWorkout(
      [
        makeWorkoutExercise('bench', [makeSet(100, 5, { prs: ['weight', 'e1rm'] }), makeSet(90, 8, { prs: ['volume'] })], {
          sessionVolumePR: true,
        }),
        makeWorkoutExercise('plank', [makeSet(undefined, undefined, { durationSec: 95, prs: ['duration'] })]),
      ],
      {},
      library,
    )
    const records = workoutRecords(workout, library)
    expect(records.map((r) => [r.exerciseId, r.type])).toEqual([
      ['bench', 'weight'],
      ['bench', 'e1rm'],
      ['bench', 'volume'],
      ['bench', 'session_volume'],
      ['plank', 'duration'],
    ])
    expect(records[0]).toMatchObject({ value: 100, weightKg: 100, reps: 5 })
    expect(records[1]?.value).toBeCloseTo(116.67, 1)
    expect(records[2]?.value).toBe(720)
    expect(records[3]?.value).toBe(1220)
    expect(records[4]?.value).toBe(95)
  })

  it('adds what each record replaced when the finish result is at hand', () => {
    const workout = makeWorkout([makeWorkoutExercise('bench', [makeSet(100, 5, { prs: ['weight'] })])], {}, library)
    const [record] = workoutRecords(workout, library, {
      events: [{ exerciseId: 'bench', type: 'weight', value: 100, previous: 97.5 }],
    })
    expect(record?.previous).toBe(97.5)
  })

  it('is empty for a workout without records', () => {
    expect(workoutRecords(makeWorkout([makeWorkoutExercise('bench', [[80, 8]])], {}, library), library)).toEqual([])
  })
})

describe('muscleWork', () => {
  it('scales every muscle against the one worked most', () => {
    const workout = makeWorkout(
      [
        makeWorkoutExercise('bench', [
          [80, 8],
          [80, 8],
          [80, 8],
          [80, 8],
        ]),
        makeWorkoutExercise('row', [
          [60, 10],
          [60, 10],
        ]),
      ],
      {},
      library,
    )
    const work = muscleWork(workout, library)
    expect(work.ranked[0]).toEqual({ muscle: 'chest', sets: 4 })
    expect(work.intensity.chest).toBe(1)
    expect(work.intensity.triceps).toBe(0.5)
    expect(work.intensity.lats).toBe(0.5)
    expect(work.intensity.biceps).toBe(0.25)
    expect(work.intensity.quads).toBeUndefined()
    expect(work.ranked.every((entry) => entry.sets > 0)).toBe(true)
  })

  it('does not count warm-ups', () => {
    const workout = makeWorkout([makeWorkoutExercise('bench', [makeSet(40, 10, { type: 'warmup' }), makeSet(80, 8)])], {}, library)
    expect(muscleWork(workout, library).ranked[0]).toEqual({ muscle: 'chest', sets: 1 })
  })

  it('is empty when nothing counted', () => {
    const work = muscleWork(makeWorkout([], {}, library), library)
    expect(work.ranked).toEqual([])
    expect(work.intensity).toEqual({})
  })
})

describe('comparison with the session before', () => {
  const older = makeWorkout([makeWorkoutExercise('bench', [[80, 8]])], { id: 'older', routineId: 'r', startedAt: at(2026, 12, 1), durationSec: 3000 }, library)
  const last = makeWorkout([makeWorkoutExercise('bench', [[80, 8], [80, 8]])], { id: 'last', routineId: 'r', startedAt: at(2026, 12, 5), durationSec: 3600 }, library)
  const current = makeWorkout([makeWorkoutExercise('bench', [[82.5, 8], [82.5, 8], [82.5, 6]])], { id: 'current', routineId: 'r', startedAt: at(2026, 12, 9), durationSec: 3300 }, library)
  const later = makeWorkout([makeWorkoutExercise('bench', [[85, 8]])], { id: 'later', routineId: 'r', startedAt: at(2026, 12, 12) }, library)

  it('picks the latest earlier session and never the workout itself', () => {
    expect(previousSession(current, [later, current, last, older])?.id).toBe('last')
    expect(previousSession(older, [later, current, last, older])).toBeUndefined()
    expect(previousSession(current, [])).toBeUndefined()
  })

  it('reports changes in absolute terms and as a share', () => {
    const comparison = compareSessions(current, last)
    expect(comparison.previous.id).toBe('last')
    expect(comparison.durationSec).toMatchObject({ now: 3300, before: 3600, delta: -300 })
    expect(comparison.volumeKg.delta).toBe(82.5 * 22 - 80 * 16)
    expect(comparison.volumeKg.pct).toBeCloseTo(41.8, 1)
    expect(comparison.sets).toMatchObject({ now: 3, before: 2, delta: 1, pct: 50 })
    expect(comparison.reps.delta).toBe(6)
  })

  it('leaves the share out when there was nothing before', () => {
    const empty = makeWorkout([makeWorkoutExercise('plank', [makeSet(undefined, undefined, { durationSec: 60 })])], { startedAt: at(2026, 12, 2) }, library)
    expect(compareSessions(current, empty).volumeKg.pct).toBeUndefined()
  })
})

describe('the length of a workout', () => {
  it('is written in whole minutes', () => {
    expect(workoutLength(3720)).toEqual({ value: 62, unit: 'min' })
    expect(workoutLength(3749)).toEqual({ value: 62, unit: 'min' })
    expect(workoutLength(3750)).toEqual({ value: 63, unit: 'min' })
    expect(workoutLength(90)).toEqual({ value: 2, unit: 'min' })
  })

  it('is written in seconds under a minute and a half', () => {
    expect(workoutLength(72)).toEqual({ value: 72, unit: 'sec' })
    expect(workoutLength(89)).toEqual({ value: 89, unit: 'sec' })
    expect(workoutLength(0)).toEqual({ value: 0, unit: 'sec' })
    expect(workoutLength(-5)).toEqual({ value: 0, unit: 'sec' })
  })

  it('changes by the difference of the numbers shown when both are in the same unit', () => {
    // 62 min against 61 min, though only 31 seconds apart.
    expect(workoutLengthChange(3720, 3689)).toEqual({ value: 1, unit: 'min' })
    expect(workoutLengthChange(3600, 4500)).toEqual({ value: -15, unit: 'min' })
    expect(workoutLengthChange(72, 65)).toEqual({ value: 7, unit: 'sec' })
    expect(workoutLengthChange(3600, 3600)).toEqual({ value: 0, unit: 'min' })
  })

  it('writes the gap between a workout of seconds and one of minutes as a length of its own', () => {
    expect(workoutLengthChange(72, 3720)).toEqual({ value: -61, unit: 'min' })
    expect(workoutLengthChange(3720, 72)).toEqual({ value: 61, unit: 'min' })
    expect(workoutLengthChange(60, 120)).toEqual({ value: -60, unit: 'sec' })
  })
})

describe('recap', () => {
  it('sums the working sets and names the best one', () => {
    const entry = makeWorkoutExercise('bench', [
      makeSet(40, 10, { type: 'warmup' }),
      makeSet(80, 8),
      makeSet(85, 5, { prs: ['weight'] }),
      makeSet(85, 4),
      makeSet(70, 10, { done: false }),
    ])
    const recap = exerciseRecap(entry, 'weight_reps')
    expect(recap.sets).toHaveLength(4)
    expect(recap.workingSets).toBe(3)
    expect(recap.reps).toBe(17)
    expect(recap.volumeKg).toBe(80 * 8 + 85 * 5 + 85 * 4)
    expect(recap.best).toMatchObject({ weightKg: 85, reps: 5 })
    expect(recap.records).toBe(1)
  })

  it('picks the best set by what the exercise measures', () => {
    const hold = exerciseRecap(
      makeWorkoutExercise('plank', [makeSet(undefined, undefined, { durationSec: 60 }), makeSet(undefined, undefined, { durationSec: 75 })]),
      'duration',
    )
    expect(hold.best?.durationSec).toBe(75)
    const assisted = exerciseRecap(makeWorkoutExercise('dip', [makeSet(30, 8), makeSet(20, 6)]), 'assisted_bodyweight')
    expect(assisted.best?.weightKg).toBe(20)
    const reps = exerciseRecap(makeWorkoutExercise('push-up', [makeSet(undefined, 20), makeSet(undefined, 24)]), 'bodyweight_reps')
    expect(reps.best?.reps).toBe(24)
  })

  it('counts the session-volume record and drops exercises with nothing done', () => {
    const workout = makeWorkout(
      [
        makeWorkoutExercise('bench', [[80, 8]], { sessionVolumePR: true }),
        makeWorkoutExercise('row', [makeSet(60, 10, { done: false })]),
      ],
      {},
      library,
    )
    const recap = workoutRecap(workout, library)
    expect(recap.map((r) => r.exerciseId)).toEqual(['bench'])
    expect(recap[0]?.records).toBe(1)
  })

  it('adds no volume for work without an external load', () => {
    const recap = exerciseRecap(makeWorkoutExercise('plank', [makeSet(undefined, undefined, { durationSec: 60 })]), 'duration')
    expect(recap.volumeKg).toBe(0)
  })
})

describe('effortLabel', () => {
  it('names every step of the scale', () => {
    expect([1, 3, 5, 7, 9, 10].map(effortLabel)).toEqual(['Very easy', 'Easy', 'Moderate', 'Hard', 'Very hard', 'All out'])
  })
})
