import type { E1rmFormula } from '@/domain/e1rm'
import {
  bestsToRecords,
  detectSessionRecords,
  emptyBests,
  recordsToBests,
  type ExerciseBests,
  type RecordEvent,
  type SessionRecords,
} from '@/domain/records'
import { summarizeWorkout } from '@/domain/volume'
import { db } from '../db'
import { ensureLibrary, getLibrarySnapshot } from '../library/store'
import type { Exercise, PersonalRecord, SetRecordType, TrackingType, Workout, WorkoutSet } from '../types'
import { settingsRepo } from './settings'

/** A record broken in a workout, with the exercise it belongs to. */
export type WorkoutRecordEvent = RecordEvent & { exerciseId: string }

const sameFlags = (a: readonly SetRecordType[] | undefined, b: readonly SetRecordType[] | undefined): boolean => {
  const x = a ?? []
  const y = b ?? []
  return x.length === y.length && x.every((flag, i) => flag === y[i])
}

/** All sets of one exercise in a workout, across repeated entries. */
function setsOf(workout: Pick<Workout, 'exercises'>, exerciseId: string): WorkoutSet[] {
  return workout.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets)
}

/**
 * Write a session's record flags onto the workout's sets (in place).
 * Returns true if anything changed.
 */
export function stampRecords(workout: Pick<Workout, 'exercises'>, exerciseId: string, result: SessionRecords): boolean {
  let changed = false
  let first = true
  for (const entry of workout.exercises) {
    if (entry.exerciseId !== exerciseId) continue
    const wantVolume = first && result.sessionVolumeRecord
    first = false
    if ((entry.sessionVolumePR ?? false) !== wantVolume) {
      if (wantVolume) entry.sessionVolumePR = true
      else delete entry.sessionVolumePR
      changed = true
    }
    for (const set of entry.sets) {
      const want = result.setRecords.get(set.id)
      if (sameFlags(set.prs, want)) continue
      if (want && want.length > 0) set.prs = [...want]
      else delete set.prs
      changed = true
    }
  }
  return changed
}

/** Compare one workout's exercise with its bests so far, stamp the flags and return the outcome. */
export function detectAndStamp(
  workout: Pick<Workout, 'id' | 'startedAt' | 'exercises'>,
  exerciseId: string,
  prior: ExerciseBests,
  tracking: TrackingType,
  formula: E1rmFormula,
): { result: SessionRecords; changed: boolean } {
  const result = detectSessionRecords(
    prior,
    { workoutId: workout.id, ts: workout.startedAt, tracking, sets: setsOf(workout, exerciseId) },
    { formula },
  )
  return { result, changed: stampRecords(workout, exerciseId, result) }
}

/**
 * Recompute records from stored workouts. Must run inside a transaction that
 * covers `workouts` and `records`. With `exerciseIds` only those exercises are
 * recomputed; otherwise everything is.
 */
export async function rebuildRecordsInTransaction(
  exerciseIds: readonly string[] | undefined,
  formula: E1rmFormula,
  library: ReadonlyMap<string, Exercise>,
  collectEventsFor?: string,
): Promise<{ exercises: number; workoutsUpdated: number; events: WorkoutRecordEvent[] }> {
  const workouts = exerciseIds
    ? await db.workouts.where('exerciseIds').anyOf([...exerciseIds]).distinct().toArray()
    : await db.workouts.toArray()
  workouts.sort((a, b) => a.startedAt - b.startedAt)

  const wanted = exerciseIds ? new Set(exerciseIds) : undefined
  const bests = new Map<string, ExerciseBests>()
  const dirty = new Set<Workout>()
  const events: WorkoutRecordEvent[] = []
  for (const workout of workouts) {
    let changed = false
    for (const exerciseId of workout.exerciseIds) {
      if (wanted && !wanted.has(exerciseId)) continue
      const tracking = library.get(exerciseId)?.tracking ?? 'weight_reps'
      const outcome = detectAndStamp(workout, exerciseId, bests.get(exerciseId) ?? emptyBests(), tracking, formula)
      bests.set(exerciseId, outcome.result.bests)
      if (outcome.changed) changed = true
      if (workout.id === collectEventsFor) {
        for (const event of outcome.result.events) events.push({ ...event, exerciseId })
      }
    }
    if (changed) {
      workout.totals = summarizeWorkout(workout.exercises, library)
      dirty.add(workout)
    }
  }
  if (dirty.size > 0) await db.workouts.bulkPut([...dirty])

  if (wanted) await db.records.where('exerciseId').anyOf([...wanted]).delete()
  else await db.records.clear()
  const rows: PersonalRecord[] = []
  for (const [exerciseId, value] of bests) rows.push(...bestsToRecords(exerciseId, value))
  if (rows.length > 0) await db.records.bulkPut(rows)

  return { exercises: bests.size, workoutsUpdated: dirty.size, events }
}

/**
 * The personal-record cache. It is derived from workouts and maintained by
 * `workoutsRepo`; screens only read it. `rebuild()` recomputes it from
 * scratch and is needed only after changing the e1RM formula.
 */
export const recordsRepo = {
  /** Current records of one exercise. */
  forExercise(exerciseId: string): Promise<PersonalRecord[]> {
    return db.records.where('exerciseId').equals(exerciseId).toArray()
  },

  /** Current bests of one exercise in the shape the domain functions use. */
  async bests(exerciseId: string): Promise<ExerciseBests> {
    return recordsToBests(await recordsRepo.forExercise(exerciseId))
  },

  /** Every cached record. */
  all(): Promise<PersonalRecord[]> {
    return db.records.toArray()
  },

  /** The most recently set records, newest first. */
  recent(limit = 20): Promise<PersonalRecord[]> {
    return db.records.orderBy('ts').reverse().limit(limit).toArray()
  },

  /**
   * Recompute the cache and the record flags on workouts, for all exercises
   * or just the given ones.
   */
  async rebuild(exerciseIds?: readonly string[]): Promise<{ exercises: number; workoutsUpdated: number }> {
    await ensureLibrary()
    const { e1rmFormula } = await settingsRepo.get()
    const library = getLibrarySnapshot().byId
    return db.transaction('rw', db.workouts, db.records, async () => {
      const { exercises, workoutsUpdated } = await rebuildRecordsInTransaction(exerciseIds, e1rmFormula, library)
      return { exercises, workoutsUpdated }
    })
  },
}
