/**
 * Builders for the small nested records that screens create all the time: a
 * planned set, a routine exercise with sensible default sets, a logged set.
 * They assign ids with `newId()` and fill defaults, so feature code never
 * assembles these by hand.
 */
import { newId } from './id'
import type {
  Exercise,
  Routine,
  RoutineExercise,
  SetTemplate,
  SetType,
  TrackingType,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from './types'

/** A planned set. Defaults to a working set with no targets. */
export function buildSetTemplate(overrides: Partial<Omit<SetTemplate, 'id'>> = {}): SetTemplate {
  return { id: newId(), type: 'normal', ...overrides }
}

/** Default targets for a new planned set of an exercise, by how it is tracked. */
export function defaultSetTargets(
  exercise: Pick<Exercise, 'tracking' | 'mechanics'>,
): Pick<SetTemplate, 'repsMin' | 'repsMax' | 'durationSec' | 'distanceM'> {
  const tracking: TrackingType = exercise.tracking
  switch (tracking) {
    case 'duration':
      return { durationSec: 45 }
    case 'distance_duration':
      return { durationSec: 1200 }
    case 'weight_distance':
      return { distanceM: 20 }
    case 'bodyweight_reps':
    case 'reps_only':
    case 'assisted_bodyweight':
    case 'weighted_bodyweight':
      return { repsMin: 8, repsMax: 12 }
    case 'weight_reps':
      return exercise.mechanics === 'compound'
        ? { repsMin: 6, repsMax: 10 }
        : exercise.mechanics === 'isolation'
          ? { repsMin: 10, repsMax: 15 }
          : { repsMin: 8, repsMax: 12 }
  }
}

/** How many sets a new routine exercise starts with, by how it is tracked. */
function defaultSetCount(tracking: TrackingType): number {
  return tracking === 'distance_duration' ? 1 : 3
}

export interface BuildRoutineExerciseOptions {
  /** Number of working sets. Default 3 (1 for cardio). */
  sets?: number
  repsMin?: number
  repsMax?: number
  /** Number of warm-up sets placed first. Their weights are scaled to the working weight at start time. Default 0. */
  warmups?: number
  restSec?: number
  supersetId?: string
  note?: string
}

/**
 * A routine entry for an exercise with default working sets (3 x 6-10 for a
 * compound lift, 3 x 10-15 for an isolation lift, 3 x 45 s for a hold, ...).
 */
export function buildRoutineExercise(
  exercise: Pick<Exercise, 'id' | 'tracking' | 'mechanics'>,
  options: BuildRoutineExerciseOptions = {},
): RoutineExercise {
  const targets = defaultSetTargets(exercise)
  if (options.repsMin !== undefined) targets.repsMin = options.repsMin
  if (options.repsMax !== undefined) targets.repsMax = options.repsMax
  const count = Math.max(1, options.sets ?? defaultSetCount(exercise.tracking))
  const sets: SetTemplate[] = []
  for (let i = 0; i < (options.warmups ?? 0); i++) sets.push(buildSetTemplate({ type: 'warmup' }))
  for (let i = 0; i < count; i++) sets.push(buildSetTemplate(targets))
  const entry: RoutineExercise = { id: newId(), exerciseId: exercise.id, sets }
  if (options.restSec !== undefined) entry.restSec = options.restSec
  if (options.supersetId !== undefined) entry.supersetId = options.supersetId
  if (options.note !== undefined) entry.note = options.note
  return entry
}

/** A logged set, not yet done. */
export function buildWorkoutSet(overrides: Partial<Omit<WorkoutSet, 'id'>> = {}): WorkoutSet {
  return { id: newId(), type: 'normal' as SetType, done: false, ...overrides }
}

/**
 * The planned sets that would reproduce a finished workout's exercise: one
 * template per completed set, with the performed reps as a fixed target and
 * the performed weight as the target weight.
 */
export function templatesFromSets(sets: readonly WorkoutSet[]): SetTemplate[] {
  return sets
    .filter((set) => set.done)
    .map((set) => {
      const template = buildSetTemplate({ type: set.type })
      if (set.reps !== undefined) {
        template.repsMin = set.reps
        template.repsMax = set.reps
      }
      if (set.weightKg !== undefined) template.targetWeightKg = set.weightKg
      if (set.durationSec !== undefined) template.durationSec = set.durationSec
      if (set.distanceM !== undefined) template.distanceM = set.distanceM
      return template
    })
}

/** Routine entries that reproduce a workout: same exercises, order, supersets and set counts. */
export function routineExercisesFromWorkout(
  exercises: readonly WorkoutExercise[],
): RoutineExercise[] {
  const out: RoutineExercise[] = []
  for (const entry of exercises) {
    const sets = templatesFromSets(entry.sets)
    if (sets.length === 0) continue
    const item: RoutineExercise = { id: newId(), exerciseId: entry.exerciseId, sets }
    if (entry.restSec !== undefined) item.restSec = entry.restSec
    if (entry.supersetId !== undefined) item.supersetId = entry.supersetId
    if (entry.note !== undefined) item.note = entry.note
    out.push(item)
  }
  return out
}

/** A new routine object (not yet stored) from a finished workout. */
export function routineFromWorkout(
  workout: Pick<Workout, 'name' | 'exercises'>,
  overrides: Partial<Routine> = {},
  now = Date.now(),
): Routine {
  return {
    id: newId(),
    name: workout.name,
    exercises: routineExercisesFromWorkout(workout.exercises),
    order: 0,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}
