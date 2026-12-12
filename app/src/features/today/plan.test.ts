import { beforeEach, describe, expect, it } from 'vitest'
import { MUSCLE_IDS, type Exercise, type MuscleId, type Routine } from '@/data/types'
import type { MuscleRecovery } from '@/domain/recovery'
import { makeExercise, makeRoutine, makeRoutineExercise, makeSetTemplate, resetFactoryIds } from '@/test/factories'
import {
  estimateDuration,
  formatSetTarget,
  nextInRotation,
  planToday,
  plannedSets,
  previewExercises,
  roundedMinutes,
  routineMuscles,
  targetMuscles,
  weekAdjustment,
  type PlanInput,
  type ProgramContext,
} from './plan'

const bench = makeExercise({ id: 'bench', name: 'Bench Press (Barbell)', primary: ['chest'], secondary: ['triceps', 'front_delts'] })
const row = makeExercise({ id: 'row', name: 'Bent Over Row (Barbell)', primary: ['lats', 'upper_back'], secondary: ['biceps'] })
const curl = makeExercise({ id: 'curl', name: 'Bicep Curl (Dumbbell)', primary: ['biceps'], secondary: [] })
const squat = makeExercise({ id: 'squat', name: 'Squat (Barbell)', primary: ['quads', 'glutes'], secondary: ['hamstrings'] })
const index = new Map<string, Exercise>([bench, row, curl, squat].map((exercise) => [exercise.id, exercise]))

function fresh(overrides: Partial<Record<MuscleId, number>> = {}): Record<MuscleId, MuscleRecovery> {
  return Object.fromEntries(
    MUSCLE_IDS.map((muscle) => {
      const freshness = overrides[muscle] ?? 1
      return [
        muscle,
        { muscle, freshness, fatigue: (1 - freshness) * 8, hoursToFresh: freshness >= 0.8 ? 0 : (0.8 - freshness) * 60, status: 'fresh' },
      ]
    }),
  ) as Record<MuscleId, MuscleRecovery>
}

const upper = (overrides: Partial<Routine> = {}): Routine =>
  makeRoutine([makeRoutineExercise('bench', 4), makeRoutineExercise('row', 4), makeRoutineExercise('curl', 3)], { name: 'Upper', ...overrides })
const lower = (overrides: Partial<Routine> = {}): Routine => makeRoutine([makeRoutineExercise('squat', 4)], { name: 'Lower', ...overrides })

const program: ProgramContext = { programId: 'p1', programName: 'Upper / Lower', dayName: 'Upper A', week: 2, weeks: 8, deload: false }

function input(overrides: Partial<PlanInput> = {}): PlanInput {
  return { active: false, todayWorkouts: [], routines: [], week: { sessions: 1, target: 4 }, index, ...overrides }
}

beforeEach(() => resetFactoryIds())

describe('nextInRotation', () => {
  it('starts with the first routine when nothing has been performed', () => {
    const routines = [upper(), lower()]
    expect(nextInRotation(routines)?.name).toBe('Upper')
  })

  it('takes the routine after the one performed most recently', () => {
    const routines = [upper({ lastPerformedAt: 200 }), lower({ lastPerformedAt: 100 })]
    expect(nextInRotation(routines)?.name).toBe('Lower')
  })

  it('wraps round to the first routine', () => {
    const routines = [upper({ lastPerformedAt: 100 }), lower({ lastPerformedAt: 200 })]
    expect(nextInRotation(routines)?.name).toBe('Upper')
  })

  it('skips archived and empty routines', () => {
    const routines = [upper({ lastPerformedAt: 100 }), makeRoutine([], { name: 'Empty' }), lower({ archived: true }), lower({ name: 'Legs' })]
    expect(nextInRotation(routines)?.name).toBe('Legs')
    expect(nextInRotation([makeRoutine([], { name: 'Empty' })])).toBeUndefined()
    expect(nextInRotation([])).toBeUndefined()
  })
})

describe('routine contents', () => {
  it('formats the target the working sets share', () => {
    expect(formatSetTarget([makeSetTemplate({ repsMin: 6, repsMax: 8 }), makeSetTemplate({ repsMin: 6, repsMax: 8 })])).toBe('6–8')
    expect(formatSetTarget([makeSetTemplate({ repsMin: 5, repsMax: 5 })])).toBe('5')
    expect(formatSetTarget([makeSetTemplate({ repsMin: undefined, repsMax: undefined, durationSec: 45 })])).toBe('45 s')
    expect(formatSetTarget([makeSetTemplate({ repsMin: undefined, repsMax: undefined, durationSec: 120 })])).toBe('2 min')
    expect(formatSetTarget([makeSetTemplate({ repsMin: undefined, repsMax: undefined, distanceM: 400 })])).toBe('400 m')
  })

  it('ignores warm-ups and says nothing when the sets differ', () => {
    const warmup = makeSetTemplate({ type: 'warmup', repsMin: undefined, repsMax: undefined })
    expect(formatSetTarget([warmup, makeSetTemplate({ repsMin: 8, repsMax: 10 })])).toBe('8–10')
    expect(formatSetTarget([makeSetTemplate({ repsMin: 5, repsMax: 5 }), makeSetTemplate({ repsMin: 8, repsMax: 10 })])).toBe('')
    expect(formatSetTarget([warmup])).toBe('')
  })

  it('previews exercises with their working sets', () => {
    const routine = makeRoutine([
      makeRoutineExercise('bench', 4, { sets: [makeSetTemplate({ type: 'warmup' }), ...Array.from({ length: 4 }, () => makeSetTemplate({ repsMin: 6, repsMax: 8 }))] }),
      makeRoutineExercise('missing', 2),
    ])
    const preview = previewExercises(routine, index)
    expect(preview.map((p) => [p.name, p.sets, p.target])).toEqual([
      ['Bench Press (Barbell)', 4, '6–8'],
      ['Unknown exercise', 2, '8–12'],
    ])
    expect(plannedSets(routine)).toBe(6)
  })

  it('applies a program week\'s set change the way the engine does', () => {
    const routine = makeRoutine([makeRoutineExercise('bench', 4), makeRoutineExercise('curl', 1), makeRoutineExercise('row', 0)])
    expect(previewExercises(routine, index, -1).map((p) => p.sets)).toEqual([3, 1, 0])
    expect(plannedSets(routine, -1)).toBe(4)
    expect(plannedSets(routine, 2)).toBe(9)
    expect(plannedSets(routine)).toBe(5)
  })

  it('puts a lighter week into words', () => {
    expect(weekAdjustment({ intensity: 0.9, setDelta: -1 })).toBe('weights at 90%, one set fewer per exercise')
    expect(weekAdjustment({ setDelta: -2 })).toBe('2 sets fewer per exercise')
    expect(weekAdjustment({ intensity: 1.05, setDelta: 1 })).toBe('weights at 105%, one set more per exercise')
    expect(weekAdjustment({ intensity: 1 })).toBe('')
    expect(weekAdjustment({})).toBe('')
  })

  it('counts planned sets per muscle: primary 1, secondary 0.5', () => {
    const muscles = routineMuscles(upper(), index)
    const bySets = Object.fromEntries(muscles.map((m) => [m.muscle, m.sets]))
    expect(bySets).toMatchObject({ chest: 4, lats: 4, upper_back: 4, biceps: 5, triceps: 2, front_delts: 2 })
    const direct = Object.fromEntries(muscles.map((m) => [m.muscle, m.direct]))
    expect(direct).toMatchObject({ chest: 4, lats: 4, upper_back: 4, biceps: 3, triceps: 0, front_delts: 0 })
  })

  it('leads with the muscles trained directly, assisting work only settling ties', () => {
    // Biceps get the most set-equivalents (3 direct + 2 assisting the row), but fewer direct sets than chest and back.
    expect(routineMuscles(upper(), index).map((m) => m.muscle)).toEqual(['chest', 'lats', 'upper_back', 'biceps', 'triceps', 'front_delts'])
    expect(targetMuscles(upper(), index).map((m) => m.muscle)).toEqual(['chest', 'lats', 'upper_back'])
    expect(targetMuscles(upper(), index, 4).map((m) => m.muscle)).toContain('biceps')
    // Muscles that only assist are not what the session is about.
    expect(targetMuscles(upper(), index, 9).map((m) => m.muscle)).not.toContain('triceps')
  })

  it('falls back to what is trained directly when nothing reaches three sets', () => {
    const light = makeRoutine([makeRoutineExercise('curl', 2)])
    expect(targetMuscles(light, index).map((m) => m.muscle)).toEqual(['biceps'])
  })
})

describe('estimateDuration', () => {
  const prefs = { defaultRestSec: 120, warmupRestSec: 60 }

  it('adds up sets, rests and changeovers when there is no history', () => {
    const routine = makeRoutine([makeRoutineExercise('bench', 3), makeRoutineExercise('row', 3, { restSec: 90 })])
    // bench: 75 + 3 x (45 + 120); row: 75 + 3 x (45 + 90), less the rest after the last set.
    expect(estimateDuration(routine, prefs)).toEqual({ seconds: 75 + 495 + 75 + 405 - 90, basis: 'plan' })
  })

  it('uses timed sets, warm-up rests and no rest before a drop set', () => {
    const routine = makeRoutine([
      makeRoutineExercise('bench', 0, {
        sets: [makeSetTemplate({ type: 'warmup' }), makeSetTemplate({ durationSec: 60, restSec: 30 }), makeSetTemplate({ type: 'drop' })],
      }),
    ])
    // 75 + (30 + 60) + (60 + 30) + (45 + 0)
    expect(estimateDuration(routine, prefs).seconds).toBe(300)
  })

  it('prefers the median of recent sessions of the routine', () => {
    const routine = makeRoutine([makeRoutineExercise('bench', 3)])
    expect(estimateDuration(routine, prefs, [3600, 4200, 3000])).toEqual({ seconds: 3600, basis: 'history' })
    expect(estimateDuration(routine, prefs, [3600, 4000])).toEqual({ seconds: 3800, basis: 'history' })
    // Only the latest five count, and one session is not a pattern.
    expect(estimateDuration(routine, prefs, [3000, 3000, 3000, 3000, 3000, 9000, 9000]).seconds).toBe(3000)
    expect(estimateDuration(routine, prefs, [3600]).basis).toBe('plan')
  })

  it('is zero for an empty routine and rounds to five minutes for display', () => {
    expect(estimateDuration(makeRoutine([]), prefs)).toEqual({ seconds: 0, basis: 'plan' })
    expect(roundedMinutes(3720)).toBe(60)
    expect(roundedMinutes(3800)).toBe(65)
    expect(roundedMinutes(40)).toBe(5)
  })
})

describe('planToday', () => {
  it('resumes a session in progress before anything else', () => {
    const plan = planToday(input({ active: true, todayWorkouts: [{ id: 'w', name: 'Upper', durationSec: 1, totals: { exercises: 1, sets: 1, reps: 1, volumeKg: 1, prs: 0 }, endedAt: 1 }] }))
    expect(plan).toEqual({ kind: 'resume' })
  })

  it('reports the latest workout finished today, with what comes next', () => {
    const totals = { exercises: 3, sets: 11, reps: 90, volumeKg: 5000, prs: 1 }
    const plan = planToday(
      input({
        todayWorkouts: [
          { id: 'early', name: 'Upper', durationSec: 3000, totals, endedAt: 100 },
          { id: 'late', name: 'Cardio add-on', durationSec: 600, totals, endedAt: 200 },
        ],
        routines: [upper({ lastPerformedAt: 100 }), lower()],
      }),
    )
    expect(plan.kind).toBe('done')
    if (plan.kind !== 'done') return
    expect(plan.workout.id).toBe('late')
    expect(plan.next?.routine.name).toBe('Lower')
  })

  it('is empty without a program or routines', () => {
    expect(planToday(input())).toEqual({ kind: 'empty' })
  })

  it('prefers the running program over the rotation', () => {
    const plan = planToday(input({ programSession: { routine: lower(), program }, routines: [upper()] }))
    expect(plan.kind).toBe('train')
    if (plan.kind !== 'train') return
    expect(plan.next.source).toBe('program')
    expect(plan.next.routine.name).toBe('Lower')
    expect(plan.next.program?.dayName).toBe('Upper A')
  })

  it('trains from the rotation when no program is running', () => {
    const plan = planToday(input({ routines: [upper(), lower()], recovery: fresh() }))
    expect(plan).toMatchObject({ kind: 'train', next: { source: 'rotation' } })
  })

  it('rests once the weekly goal is met', () => {
    const plan = planToday(input({ routines: [upper()], week: { sessions: 4, target: 4 }, recovery: fresh() }))
    expect(plan).toMatchObject({ kind: 'rest', reason: { kind: 'goal_met', sessions: 4, target: 4 } })
    if (plan.kind === 'rest') expect(plan.next.routine.name).toBe('Upper')
  })

  it('rests on low readiness, but not on a merely moderate score', () => {
    const base = { routines: [upper()], recovery: fresh() }
    expect(planToday(input({ ...base, readiness: { score: 34, level: 'low' } }))).toMatchObject({
      kind: 'rest',
      reason: { kind: 'low_readiness', score: 34 },
    })
    expect(planToday(input({ ...base, readiness: { score: 55, level: 'moderate' } })).kind).toBe('train')
  })

  it('rests when the muscles the session leans on are not recovered', () => {
    const plan = planToday(input({ routines: [lower()], recovery: fresh({ quads: 0.2, glutes: 0.5 }) }))
    expect(plan.kind).toBe('rest')
    if (plan.kind !== 'rest' || plan.reason.kind !== 'not_recovered') throw new Error('expected a recovery rest')
    expect(plan.reason.muscles).toEqual(['quads', 'glutes'])
    expect(plan.reason.freshness).toBeCloseTo(0.35)
    expect(plan.reason.hoursToFresh).toBeCloseTo(36)
  })

  it('trains when only assisting muscles are tired', () => {
    // Hamstrings assist the squat; they do not decide the day.
    expect(planToday(input({ routines: [lower()], recovery: fresh({ hamstrings: 0.1 }) })).kind).toBe('train')
    // Half fresh on average is the line: at it, train.
    expect(planToday(input({ routines: [lower()], recovery: fresh({ quads: 0.5, glutes: 0.5 }) })).kind).toBe('train')
  })

  it('checks the rest rules in order: goal, readiness, recovery', () => {
    const plan = planToday(
      input({
        routines: [lower()],
        week: { sessions: 3, target: 3 },
        readiness: { score: 20, level: 'low' },
        recovery: fresh({ quads: 0, glutes: 0 }),
      }),
    )
    expect(plan).toMatchObject({ kind: 'rest', reason: { kind: 'goal_met' } })
  })
})
