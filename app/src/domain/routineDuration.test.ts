import { describe, expect, it } from 'vitest'
import type { SetTemplate } from '@/data/types'
import { at, makeRoutineExercise, makeSetTemplate, makeWorkout } from '@/test/factories'
import {
  durationEstimateParts,
  estimateRoutineDuration,
  formatDurationEstimate,
  planRoutineDurationSec,
  ROUTINE_HISTORY_DAYS,
  routineSessionDurations,
} from './routineDuration'

const prefs = { defaultRestSec: 120, warmupRestSec: 60 }
const warmup = (overrides: Partial<SetTemplate> = {}): SetTemplate =>
  makeSetTemplate({ type: 'warmup', repsMin: undefined, repsMax: undefined, ...overrides })

// One set of 8-12 reps: 10 reps at 3.5 s, plus 12 s to get into position.
const WORK = 47

describe('planRoutineDurationSec', () => {
  it('adds up the work and the rest between the sets of an exercise', () => {
    expect(planRoutineDurationSec([makeRoutineExercise('a', 3)], prefs)).toBe(3 * WORK + 2 * 120)
  })

  it('counts nothing after the last set of the routine', () => {
    expect(planRoutineDurationSec([makeRoutineExercise('a', 1)], prefs)).toBe(WORK)
  })

  it('spends the rest after an exercise changing over to the next: the longer of the two counts', () => {
    const long = [makeRoutineExercise('a', 3), makeRoutineExercise('b', 3)]
    // 120 s of rest outlasts the 75 s changeover.
    expect(planRoutineDurationSec(long, prefs)).toBe(6 * WORK + 4 * 120 + 120)
    const short = [makeRoutineExercise('a', 3, { restSec: 45 }), makeRoutineExercise('b', 3)]
    // 45 s of rest is over before the next exercise is set up.
    expect(planRoutineDurationSec(short, prefs)).toBe(6 * WORK + 2 * 45 + 75 + 2 * 120)
  })

  it('takes the rest of the set, then of the exercise, then the default, and the warm-up rest after a warm-up', () => {
    const entry = makeRoutineExercise('a', 0, {
      restSec: 180,
      sets: [warmup(), makeSetTemplate({ restSec: 30 }), makeSetTemplate(), makeSetTemplate()],
    })
    // The warm-up (10 reps assumed) rests 60, set 1 its own 30, set 2 the exercise's 180.
    expect(planRoutineDurationSec([entry], prefs)).toBe(4 * WORK + 60 + 30 + 180)
  })

  it('goes by the middle of the rep range', () => {
    const fives = makeRoutineExercise('a', 0, { sets: [makeSetTemplate({ repsMin: 5, repsMax: 5 })] })
    expect(planRoutineDurationSec([fives], prefs)).toBe(Math.round(5 * 3.5 + 12))
    const open = makeRoutineExercise('a', 0, { sets: [makeSetTemplate({ repsMin: undefined, repsMax: 20 })] })
    expect(planRoutineDurationSec([open], prefs)).toBe(20 * 3.5 + 12)
  })

  it('rests nothing before a drop set', () => {
    const drops = makeRoutineExercise('a', 0, { sets: [makeSetTemplate(), makeSetTemplate(), makeSetTemplate({ type: 'drop' })] })
    expect(planRoutineDurationSec([drops], prefs)).toBe(3 * WORK + 120)
  })

  it('counts a timed set by its planned time, and a distance without a time at a steady pace', () => {
    const plank = makeRoutineExercise('plank', 0, { sets: [makeSetTemplate({ repsMin: undefined, repsMax: undefined, durationSec: 60 })] })
    expect(planRoutineDurationSec([plank], prefs)).toBe(60 + 12)
    const run = makeRoutineExercise('run', 0, { sets: [makeSetTemplate({ repsMin: undefined, repsMax: undefined, distanceM: 3000 })] })
    expect(planRoutineDurationSec([run], prefs)).toBe(1000 + 12)
    const ride = makeRoutineExercise('ride', 0, { sets: [makeSetTemplate({ repsMin: undefined, repsMax: undefined, distanceM: 12_000, durationSec: 1800 })] })
    expect(planRoutineDurationSec([ride], prefs)).toBe(1800 + 12)
  })

  it('does a superset round by round: a walk between its exercises and one rest per round', () => {
    const paired = [makeRoutineExercise('a', 3, { supersetId: 's' }), makeRoutineExercise('b', 3, { supersetId: 's' })]
    expect(planRoutineDurationSec(paired, prefs)).toBe(6 * WORK + 3 * 15 + 2 * 120)
    const apart = [makeRoutineExercise('a', 3), makeRoutineExercise('b', 3)]
    expect(planRoutineDurationSec(paired, prefs)).toBeLessThan(planRoutineDurationSec(apart, prefs))
  })

  it('lets the longer member of an uneven superset finish its rounds alone', () => {
    const uneven = [makeRoutineExercise('a', 3, { supersetId: 's' }), makeRoutineExercise('b', 2, { supersetId: 's' })]
    // Two full rounds (a, walk, b, rest), then a's third set.
    expect(planRoutineDurationSec(uneven, prefs)).toBe(5 * WORK + 2 * 15 + 2 * 120)
  })

  it('takes a superset id that is not shared with a neighbour as an exercise on its own', () => {
    const scattered = [makeRoutineExercise('a', 2, { supersetId: 's' }), makeRoutineExercise('b', 2), makeRoutineExercise('c', 2, { supersetId: 's' })]
    const plain = [makeRoutineExercise('a', 2), makeRoutineExercise('b', 2), makeRoutineExercise('c', 2)]
    expect(planRoutineDurationSec(scattered, prefs)).toBe(planRoutineDurationSec(plain, prefs))
  })

  it('is zero without sets, and skips an exercise that has none', () => {
    expect(planRoutineDurationSec([], prefs)).toBe(0)
    expect(planRoutineDurationSec([makeRoutineExercise('a', 0)], prefs)).toBe(0)
    expect(planRoutineDurationSec([makeRoutineExercise('a', 2), makeRoutineExercise('b', 0)], prefs)).toBe(2 * WORK + 120)
  })
})

describe('estimateRoutineDuration', () => {
  const exercises = [makeRoutineExercise('a', 3)]

  it('goes by the plan without past sessions, or with only one', () => {
    const plan = planRoutineDurationSec(exercises, prefs)
    expect(estimateRoutineDuration(exercises, prefs)).toEqual({ seconds: plan, basis: 'plan' })
    expect(estimateRoutineDuration(exercises, prefs, [3000])).toEqual({ seconds: plan, basis: 'plan' })
  })

  it('goes by the median of the latest five sessions once there are two', () => {
    expect(estimateRoutineDuration(exercises, prefs, [3000, 3600])).toEqual({ seconds: 3300, basis: 'history' })
    // Newest first: the sixth is too old to count.
    expect(estimateRoutineDuration(exercises, prefs, [3900, 4200, 3300, 3600, 3000, 9000])).toEqual({ seconds: 3600, basis: 'history' })
  })

  it('ignores sessions without a duration', () => {
    expect(estimateRoutineDuration(exercises, prefs, [0, 3000]).basis).toBe('plan')
    expect(estimateRoutineDuration(exercises, prefs, [0, 3000, 3600])).toEqual({ seconds: 3300, basis: 'history' })
  })

  it('still knows what an emptied routine used to take', () => {
    expect(estimateRoutineDuration([], prefs, [3000, 3600])).toEqual({ seconds: 3300, basis: 'history' })
    expect(estimateRoutineDuration([], prefs)).toEqual({ seconds: 0, basis: 'plan' })
  })
})

describe('routineSessionDurations', () => {
  const now = at(2026, 6, 30)
  const session = (routineId: string, month: number, day: number, durationSec: number, deload = false) =>
    makeWorkout([], { routineId, startedAt: at(2026, month, day), durationSec, ...(deload ? { deload: true } : {}) })

  it('picks the sessions of the routine, newest first, without the lighter ones', () => {
    const workouts = [
      session('r', 6, 2, 3000),
      session('r', 6, 23, 3900),
      session('other', 6, 24, 600),
      session('r', 6, 16, 1800, true),
      session('r', 6, 9, 3600),
    ]
    expect(routineSessionDurations(workouts, 'r', now)).toEqual([3900, 3600, 3000])
  })

  it('leaves out sessions older than 26 weeks and those without a duration', () => {
    const old = makeWorkout([], { routineId: 'r', startedAt: now - (ROUTINE_HISTORY_DAYS + 1) * 86_400_000, durationSec: 3000 })
    const edge = makeWorkout([], { routineId: 'r', startedAt: now - (ROUTINE_HISTORY_DAYS - 1) * 86_400_000, durationSec: 3300 })
    expect(routineSessionDurations([old, edge, session('r', 6, 1, 0)], 'r', now)).toEqual([3300])
  })

  it('is empty for a routine that has not been done', () => {
    expect(routineSessionDurations([session('other', 6, 1, 3000)], 'r', now)).toEqual([])
  })
})

describe('writing an estimate', () => {
  it('writes whole minutes up to 90', () => {
    expect(formatDurationEstimate(58 * 60)).toBe('≈ 58 min')
    expect(formatDurationEstimate(58 * 60 + 29)).toBe('≈ 58 min')
    expect(formatDurationEstimate(58 * 60 + 30)).toBe('≈ 59 min')
    expect(formatDurationEstimate(90 * 60)).toBe('≈ 90 min')
  })

  it('writes hours and minutes beyond 90 minutes', () => {
    expect(formatDurationEstimate(95 * 60)).toBe('≈ 1 h 35 min')
    expect(formatDurationEstimate(91 * 60)).toBe('≈ 1 h 31 min')
    expect(formatDurationEstimate(120 * 60)).toBe('≈ 2 h')
    expect(formatDurationEstimate(150 * 60 + 20)).toBe('≈ 2 h 30 min')
  })

  it('never reads under a minute', () => {
    expect(formatDurationEstimate(20)).toBe('≈ 1 min')
    expect(formatDurationEstimate(0)).toBe('≈ 1 min')
    expect(formatDurationEstimate(Number.NaN)).toBe('≈ 1 min')
  })

  it('gives the same numbers as parts', () => {
    expect(durationEstimateParts(58 * 60)).toEqual({ hours: 0, minutes: 58 })
    expect(durationEstimateParts(90 * 60)).toEqual({ hours: 0, minutes: 90 })
    expect(durationEstimateParts(95 * 60)).toEqual({ hours: 1, minutes: 35 })
    expect(durationEstimateParts(120 * 60)).toEqual({ hours: 2, minutes: 0 })
  })
})
