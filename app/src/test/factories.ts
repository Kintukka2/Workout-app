/**
 * Small builders for test data. Every builder takes a partial override and
 * fills the rest with sensible defaults, so tests only state what they care
 * about. Ids are sequential per test file (`resetFactoryIds()` restarts them).
 */
import type {
  Exercise,
  Routine,
  RoutineExercise,
  SetTemplate,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '@/data/types'
import { toDay } from '@/domain/dates'
import { summarizeWorkout } from '@/domain/volume'

let counter = 0

export function resetFactoryIds(): void {
  counter = 0
}

function nextId(prefix: string): string {
  counter += 1
  return `${prefix}${counter}`
}

/** A completed working set: `makeSet(100, 5)`. */
export function makeSet(weightKg?: number, reps?: number, overrides: Partial<WorkoutSet> = {}): WorkoutSet {
  return { id: nextId('set'), type: 'normal', weightKg, reps, done: true, ...overrides }
}

/** `[100, 5]`, `[100, 5, 8]` (RPE) or a full set. */
export type SetSpec = [weightKg: number, reps: number, rpe?: number] | WorkoutSet

export function makeSets(specs: readonly SetSpec[]): WorkoutSet[] {
  return specs.map((spec) =>
    Array.isArray(spec) ? makeSet(spec[0], spec[1], spec[2] === undefined ? {} : { rpe: spec[2] }) : spec,
  )
}

export function makeWorkoutExercise(
  exerciseId: string,
  sets: readonly SetSpec[],
  overrides: Partial<WorkoutExercise> = {},
): WorkoutExercise {
  return { id: nextId('we'), exerciseId, sets: makeSets(sets), ...overrides }
}

export function makeExercise(overrides: Partial<Exercise> = {}): Exercise {
  const id = overrides.id ?? nextId('ex')
  return {
    id,
    name: overrides.name ?? id,
    category: 'strength',
    equipment: 'barbell',
    primary: ['chest'],
    secondary: ['triceps', 'front_delts'],
    tracking: 'weight_reps',
    instructions: [],
    ...overrides,
  }
}

/**
 * A finished workout. `startedAt` may be given as a `Ts`; `day`, `endedAt`,
 * `exerciseIds` and `totals` are derived unless overridden.
 */
export function makeWorkout(
  exercises: WorkoutExercise[],
  overrides: Partial<Workout> = {},
  index?: ReadonlyMap<string, Exercise>,
): Workout {
  const startedAt = overrides.startedAt ?? new Date(2026, 0, 5, 18, 0).getTime()
  const durationSec = overrides.durationSec ?? 3600
  return {
    id: nextId('w'),
    name: 'Workout',
    startedAt,
    endedAt: startedAt + durationSec * 1000,
    day: toDay(startedAt),
    durationSec,
    exercises,
    exerciseIds: [...new Set(exercises.map((e) => e.exerciseId))],
    totals: summarizeWorkout(exercises, index),
    source: 'soma',
    createdAt: startedAt,
    updatedAt: startedAt,
    ...overrides,
  }
}

export function makeSetTemplate(overrides: Partial<SetTemplate> = {}): SetTemplate {
  return { id: nextId('st'), type: 'normal', repsMin: 8, repsMax: 12, ...overrides }
}

export function makeRoutineExercise(
  exerciseId: string,
  sets = 3,
  overrides: Partial<RoutineExercise> = {},
): RoutineExercise {
  return {
    id: nextId('re'),
    exerciseId,
    sets: Array.from({ length: sets }, () => makeSetTemplate()),
    ...overrides,
  }
}

export function makeRoutine(exercises: RoutineExercise[], overrides: Partial<Routine> = {}): Routine {
  return {
    id: nextId('r'),
    name: 'Routine',
    exercises,
    order: 0,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  }
}

/** Epoch ms for a local date and time; months are 1-based here. */
export function at(year: number, month: number, day: number, hours = 12, minutes = 0): number {
  return new Date(year, month - 1, day, hours, minutes).getTime()
}
