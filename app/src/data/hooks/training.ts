import { toDay } from '@/domain/dates'
import { exerciseHistory } from '@/domain/history'
import { recordsToBests, type ExerciseBests } from '@/domain/records'
import { db } from '../db'
import { useExercise } from '../library'
import { programsRepo, type ProgramSession } from '../repos/programs'
import { routinesRepo, type RoutineListOptions } from '../repos/routines'
import { workoutsRepo, type WorkoutListOptions } from '../repos/workouts'
import type {
  ActiveProgram,
  Day,
  DayRange,
  ExerciseHistoryEntry,
  Folder,
  PersonalRecord,
  Program,
  Routine,
  Workout,
} from '../types'
import { useLive, useLiveOne } from './live'

// --- routines and folders ----------------------------------------------------

/** Routines in display order. `undefined` while loading. */
export function useRoutines(options: RoutineListOptions = {}): Routine[] | undefined {
  return useLive(() => routinesRepo.list(options), ['routines', options])
}

/** One routine. `undefined` while loading, `null` if it does not exist. */
export function useRoutine(id: string | undefined): Routine | null | undefined {
  return useLiveOne(() => (id ? db.routines.get(id) : undefined), ['routine', id])
}

/** Folders in display order. */
export function useFolders(): Folder[] | undefined {
  return useLive(() => db.folders.orderBy('order').toArray(), ['folders'])
}

// --- programs ----------------------------------------------------------------

/** Programs, newest first. */
export function usePrograms(options: { includeArchived?: boolean } = {}): Program[] | undefined {
  return useLive(() => programsRepo.list(options), ['programs', options])
}

/** One program. `undefined` while loading, `null` if it does not exist. */
export function useProgram(id: string | undefined): Program | null | undefined {
  return useLiveOne(() => (id ? db.programs.get(id) : undefined), ['program', id])
}

/** The running program's state. `undefined` while loading, `null` when none is running. */
export function useActiveProgram(): ActiveProgram | null | undefined {
  return useLiveOne(() => db.activeProgram.get('active'), ['activeProgram'])
}

/** The next session of the running program, resolved to its week, day and routine. `null` when none is running. */
export function useNextProgramSession(): ProgramSession | null | undefined {
  return useLiveOne(() => programsRepo.next(), ['nextProgramSession'])
}

// --- workouts ----------------------------------------------------------------

/** Finished workouts, newest first, optionally limited to a day range, routine or exercise. */
export function useWorkouts(options: WorkoutListOptions = {}): Workout[] | undefined {
  return useLive(() => workoutsRepo.list(options), ['workouts', options])
}

/** One workout. `undefined` while loading, `null` if it does not exist. */
export function useWorkout(id: string | undefined): Workout | null | undefined {
  return useLiveOne(() => (id ? db.workouts.get(id) : undefined), ['workout', id])
}

/** Number of finished workouts. */
export function useWorkoutCount(): number | undefined {
  return useLive(() => db.workouts.count(), ['workoutCount'])
}

/** The most recent workout. `null` when there are none. */
export function useLatestWorkout(): Workout | null | undefined {
  return useLiveOne(() => db.workouts.orderBy('startedAt').last(), ['latestWorkout'])
}

/**
 * The day of every workout in a range, oldest first (one entry per workout).
 * Cheap: reads the index only. Feed it to `weekStreak()`, `consistency()` or
 * `countByDay()`.
 */
export function useWorkoutDays(range: DayRange = {}): Day[] | undefined {
  return useLive(() => workoutsRepo.days(range), ['workoutDays', range])
}

/**
 * Past sessions of an exercise, newest first, each with its sets and summary
 * numbers (top weight, best e1RM, volume, reps).
 */
export function useExerciseHistory(
  exerciseId: string | undefined,
  options: { limit?: number } = {},
): ExerciseHistoryEntry[] | undefined {
  // The tracking type comes from the in-memory library so that the live query
  // itself only talks to Dexie (anything else would break change tracking).
  const tracking = useExercise(exerciseId)?.tracking
  return useLive(async () => {
    if (!exerciseId) return []
    const workouts = await db.workouts.where('exerciseIds').equals(exerciseId).toArray()
    return exerciseHistory(workouts, exerciseId, { ...options, ...(tracking ? { tracking } : {}) })
  }, ['exerciseHistory', exerciseId, options, tracking])
}

/** The most recent session of an exercise: the logger's "previous" column. `null` when it has never been done. */
export function useLastPerformance(exerciseId: string | undefined): ExerciseHistoryEntry | null | undefined {
  const tracking = useExercise(exerciseId)?.tracking
  return useLiveOne(async () => {
    if (!exerciseId) return undefined
    const workouts = await db.workouts.where('exerciseIds').equals(exerciseId).toArray()
    return exerciseHistory(workouts, exerciseId, { limit: 1, ...(tracking ? { tracking } : {}) })[0]
  }, ['lastPerformance', exerciseId, tracking])
}

// --- records -----------------------------------------------------------------

/** Cached personal records: of one exercise, or of every exercise when no id is given. */
export function useRecords(exerciseId?: string): PersonalRecord[] | undefined {
  return useLive(
    () => (exerciseId ? db.records.where('exerciseId').equals(exerciseId).toArray() : db.records.toArray()),
    ['records', exerciseId],
  )
}

/** The bests of one exercise in the shape `detectSessionRecords()` and `liveSetRecords()` take. */
export function useExerciseBests(exerciseId: string | undefined): ExerciseBests | undefined {
  return useLive(
    async () => recordsToBests(exerciseId ? await db.records.where('exerciseId').equals(exerciseId).toArray() : []),
    ['exerciseBests', exerciseId],
  )
}

/** The most recently set records across all exercises, newest first. */
export function useRecentRecords(limit = 20): PersonalRecord[] | undefined {
  return useLive(() => db.records.orderBy('ts').reverse().limit(limit).toArray(), ['recentRecords', limit])
}

/** Workouts of one day (default today), earliest first. */
export function useWorkoutsOnDay(day: Day = toDay()): Workout[] | undefined {
  return useLive(() => db.workouts.where('day').equals(day).sortBy('startedAt'), ['workoutsOnDay', day])
}
