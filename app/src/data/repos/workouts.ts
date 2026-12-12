import { toDay } from '@/domain/dates'
import { exerciseHistory } from '@/domain/history'
import { bestsToRecords, recordsToBests } from '@/domain/records'
import { summarizeWorkout } from '@/domain/volume'
import { db } from '../db'
import { newId } from '../id'
import { ensureLibrary, getLibrarySnapshot } from '../library/store'
import type {
  Day,
  DayRange,
  ExerciseHistoryEntry,
  Ts,
  Workout,
  WorkoutExercise,
  WorkoutSource,
} from '../types'
import { programsRepo } from './programs'
import { detectAndStamp, rebuildRecordsInTransaction, type WorkoutRecordEvent } from './records'
import { settingsRepo } from './settings'
import { recountUsage, touchUsage } from './usage'
import { inDayRange, RecordNotFoundError } from './util'

/** What is needed to store a finished workout; the rest is derived. */
export interface FinishedWorkoutInput {
  /** Default: a new id. */
  id?: string
  name: string
  startedAt: Ts
  endedAt: Ts
  exercises: WorkoutExercise[]
  note?: string
  routineId?: string
  program?: Workout['program']
  /** Mark the session as a deload (see `Workout.deload`). */
  deload?: boolean
  /** Default `soma`. */
  source?: WorkoutSource
  /** Default: the latest logged body weight on or before the workout day. */
  bodyweightKg?: number
}

export interface SavedWorkout {
  workout: Workout
  /** Records the workout broke, for the summary screen. */
  records: WorkoutRecordEvent[]
}

export interface WorkoutListOptions extends DayRange {
  /** Maximum number to return (after `offset`). */
  limit?: number
  offset?: number
  routineId?: string
  /** Only workouts containing this exercise. */
  exerciseId?: string
}

export type WorkoutPatch = Partial<
  Pick<Workout, 'name' | 'note' | 'effort' | 'startedAt' | 'endedAt' | 'exercises' | 'routineId' | 'bodyweightKg' | 'deload'>
>

const WORKOUT_TABLES = [db.workouts, db.records, db.exerciseMeta, db.routines, db.programs, db.activeProgram]

/** Deep copy of entries with record flags cleared: they are always recomputed on save. */
function cleanExercises(exercises: readonly WorkoutExercise[]): WorkoutExercise[] {
  return exercises.map((entry) => {
    const { sessionVolumePR: _sessionVolumePR, ...rest } = entry
    return {
      ...rest,
      sets: entry.sets.map((set) => {
        const { prs: _prs, ...setRest } = set
        return setRest
      }),
    }
  })
}

function derive(base: Omit<Workout, 'day' | 'durationSec' | 'exerciseIds' | 'totals'>): Workout {
  const library = getLibrarySnapshot().byId
  return {
    ...base,
    day: toDay(base.startedAt),
    durationSec: Math.max(0, Math.round((base.endedAt - base.startedAt) / 1000)),
    exerciseIds: [...new Set(base.exercises.map((e) => e.exerciseId))],
    totals: summarizeWorkout(base.exercises, library),
  }
}

async function weightOnDay(day: Day): Promise<number | undefined> {
  const entries = await db.bodyEntries.where('day').belowOrEqual(day).reverse().sortBy('ts')
  return entries.find((e) => e.weightKg !== undefined)?.weightKg
}

/**
 * Finished workouts. Writing through this repository keeps everything derived
 * from workouts in step: the record flags on sets, the records cache, exercise
 * usage, the routine's last-performed time and the running program.
 */
export const workoutsRepo = {
  get(id: string): Promise<Workout | undefined> {
    return db.workouts.get(id)
  },

  /** Workouts, newest first. */
  async list(options: WorkoutListOptions = {}): Promise<Workout[]> {
    const { limit, offset = 0, routineId, exerciseId } = options
    let rows: Workout[]
    if (exerciseId !== undefined) {
      rows = await db.workouts.where('exerciseIds').equals(exerciseId).toArray()
      rows = rows.filter((w) => (options.from === undefined || w.day >= options.from) && (options.to === undefined || w.day <= options.to))
    } else {
      rows = await inDayRange(db.workouts, options).toArray()
    }
    if (routineId !== undefined) rows = rows.filter((w) => w.routineId === routineId)
    rows.sort((a, b) => b.startedAt - a.startedAt)
    return limit === undefined ? rows.slice(offset) : rows.slice(offset, offset + limit)
  },

  count(): Promise<number> {
    return db.workouts.count()
  },

  /** The most recent workout. */
  latest(): Promise<Workout | undefined> {
    return db.workouts.orderBy('startedAt').last()
  },

  /** The day of every workout (one entry per workout), oldest first. For streaks and calendars. */
  async days(range: DayRange = {}): Promise<Day[]> {
    return (await inDayRange(db.workouts, range).keys()) as Day[]
  },

  /**
   * Store a finished workout. Detects records against the exercise's bests so
   * far, stamps the flags on the sets, updates the records cache and exercise
   * usage, marks the routine as performed and moves the running program on
   * when the workout was its next session.
   *
   * This is what `useActiveWorkout.getState().finish()` calls; use it directly
   * only to log a past workout by hand.
   */
  async saveFinished(input: FinishedWorkoutInput): Promise<SavedWorkout> {
    await ensureLibrary()
    const { e1rmFormula } = await settingsRepo.get()
    const library = getLibrarySnapshot().byId
    const now = Date.now()
    const bodyweightKg = input.bodyweightKg ?? (await weightOnDay(toDay(input.startedAt)))

    const workout = derive({
      id: input.id ?? newId(),
      name: input.name.trim() || 'Workout',
      startedAt: input.startedAt,
      endedAt: Math.max(input.endedAt, input.startedAt),
      exercises: cleanExercises(input.exercises),
      source: input.source ?? 'soma',
      createdAt: now,
      updatedAt: now,
      ...(input.note ? { note: input.note } : {}),
      ...(input.routineId ? { routineId: input.routineId } : {}),
      ...(input.program ? { program: input.program } : {}),
      ...(input.deload ? { deload: true } : {}),
      ...(bodyweightKg !== undefined ? { bodyweightKg } : {}),
    })

    const records: WorkoutRecordEvent[] = []
    await db.transaction('rw', WORKOUT_TABLES, async () => {
      const existing = await db.workouts.get(workout.id)
      const newer = await db.workouts.where('startedAt').above(workout.startedAt).count()
      if (!existing && newer === 0) {
        // The usual case: this is the latest workout, so the cache holds the bests to beat.
        for (const exerciseId of workout.exerciseIds) {
          const rows = await db.records.where('exerciseId').equals(exerciseId).toArray()
          const tracking = library.get(exerciseId)?.tracking ?? 'weight_reps'
          const { result } = detectAndStamp(workout, exerciseId, recordsToBests(rows), tracking, e1rmFormula)
          for (const event of result.events) records.push({ ...event, exerciseId })
          await db.records.bulkPut(bestsToRecords(exerciseId, result.bests))
        }
        workout.totals = summarizeWorkout(workout.exercises, library)
        await db.workouts.put(workout)
        await touchUsage(workout.exerciseIds, workout.startedAt)
      } else {
        // Logged out of order (or re-saved): replay the affected exercises.
        const affected = new Set([...workout.exerciseIds, ...(existing?.exerciseIds ?? [])])
        await db.workouts.put(workout)
        const rebuilt = await rebuildRecordsInTransaction([...affected], e1rmFormula, library, workout.id)
        records.push(...rebuilt.events)
        const stored = await db.workouts.get(workout.id)
        if (stored) Object.assign(workout, stored)
        await recountUsage()
      }

      if (workout.routineId) {
        const routine = await db.routines.get(workout.routineId)
        if (routine && (routine.lastPerformedAt ?? 0) < workout.startedAt) {
          await db.routines.update(routine.id, { lastPerformedAt: workout.startedAt })
        }
      }

      if (workout.program) {
        const active = await db.activeProgram.get('active')
        if (
          active &&
          active.programId === workout.program.programId &&
          active.weekIndex === workout.program.weekIndex &&
          active.dayIndex === workout.program.dayIndex
        ) {
          await programsRepo.advance(workout.id, workout.endedAt)
        }
      }
    })
    return { workout, records }
  },

  /**
   * Edit a stored workout. Derived fields and the records of every affected
   * exercise are recomputed. Throws `RecordNotFoundError` if it does not exist.
   */
  async update(id: string, patch: WorkoutPatch): Promise<Workout> {
    await ensureLibrary()
    const { e1rmFormula } = await settingsRepo.get()
    const library = getLibrarySnapshot().byId
    return db.transaction('rw', WORKOUT_TABLES, async () => {
      const current = await db.workouts.get(id)
      if (!current) throw new RecordNotFoundError('Workout', id)
      const { day: _day, durationSec: _durationSec, exerciseIds: _exerciseIds, totals: _totals, ...base } = current
      const next = derive({
        ...base,
        ...patch,
        exercises: patch.exercises ? cleanExercises(patch.exercises) : current.exercises,
        updatedAt: Date.now(),
      })
      if (next.endedAt < next.startedAt) next.endedAt = next.startedAt
      await db.workouts.put(next)
      const affected = new Set([...current.exerciseIds, ...next.exerciseIds])
      await rebuildRecordsInTransaction([...affected], e1rmFormula, library)
      await recountUsage()
      return (await db.workouts.get(id)) ?? next
    })
  },

  /** Delete a workout and recompute what depended on it. */
  async remove(id: string): Promise<void> {
    await ensureLibrary()
    const { e1rmFormula } = await settingsRepo.get()
    const library = getLibrarySnapshot().byId
    await db.transaction('rw', WORKOUT_TABLES, async () => {
      const current = await db.workouts.get(id)
      if (!current) return
      await db.workouts.delete(id)
      await rebuildRecordsInTransaction(current.exerciseIds, e1rmFormula, library)
      await recountUsage()
      const active = await db.activeProgram.get('active')
      if (active?.completed.some((c) => c.workoutId === id)) {
        await db.activeProgram.put({ ...active, completed: active.completed.filter((c) => c.workoutId !== id) })
      }
    })
  },

  /**
   * Store many complete workouts at once (imports, restore, demo data), then
   * rebuild records and usage. Existing workouts with the same id are replaced.
   * Returns how many were written.
   */
  async bulkImport(workouts: readonly Workout[]): Promise<number> {
    await ensureLibrary()
    const { e1rmFormula } = await settingsRepo.get()
    const library = getLibrarySnapshot().byId
    await db.transaction('rw', WORKOUT_TABLES, async () => {
      await db.workouts.bulkPut(
        workouts.map((w) => {
          const { day: _day, durationSec: _durationSec, exerciseIds: _exerciseIds, totals: _totals, ...base } = w
          return derive({ ...base, exercises: cleanExercises(w.exercises) })
        }),
      )
      await rebuildRecordsInTransaction(undefined, e1rmFormula, library)
      await recountUsage()
    })
    return workouts.length
  },

  /** Past sessions of an exercise, newest first. */
  async exerciseHistory(
    exerciseId: string,
    options: { limit?: number; before?: Ts } = {},
  ): Promise<ExerciseHistoryEntry[]> {
    await ensureLibrary()
    const tracking = getLibrarySnapshot().byId.get(exerciseId)?.tracking ?? 'weight_reps'
    const workouts = await db.workouts.where('exerciseIds').equals(exerciseId).toArray()
    return exerciseHistory(workouts, exerciseId, { ...options, tracking })
  },

  /** The most recent session of an exercise, optionally before an instant. */
  async lastPerformance(exerciseId: string, before?: Ts): Promise<ExerciseHistoryEntry | undefined> {
    const [entry] = await workoutsRepo.exerciseHistory(exerciseId, {
      limit: 1,
      ...(before !== undefined ? { before } : {}),
    })
    return entry
  },
}
