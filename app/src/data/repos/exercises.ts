import { db } from '../db'
import { newCustomExerciseId } from '../id'
import { ensureLibrary, getLibrarySnapshot } from '../library/store'
import type { Exercise, ExerciseMeta } from '../types'
import { recountUsage } from './usage'
import { RecordNotFoundError } from './util'

/** Fields needed to create a custom exercise. Everything else has a default. */
export type CustomExerciseInput = Pick<Exercise, 'name' | 'equipment' | 'primary'> &
  Partial<Omit<Exercise, 'id' | 'isCustom' | 'name' | 'equipment' | 'primary'>>

async function patchMeta(exerciseId: string, patch: Partial<Omit<ExerciseMeta, 'exerciseId'>>): Promise<ExerciseMeta> {
  return db.transaction('rw', db.exerciseMeta, async () => {
    const next: ExerciseMeta = { ...(await db.exerciseMeta.get(exerciseId)), ...patch, exerciseId }
    await db.exerciseMeta.put(next)
    return next
  })
}

/**
 * Custom exercises and per-exercise user state (favourite, hidden, note,
 * usage). Built-in exercises are read-only data from `@/data/library`; to
 * change one, `update()` stores an edited copy under the same id, which then
 * takes its place everywhere.
 */
export const exercisesRepo = {
  /** Create a custom exercise. Its id is `custom_<id>`. */
  async createCustom(input: CustomExerciseInput): Promise<Exercise> {
    const exercise: Exercise = {
      category: 'strength',
      secondary: [],
      tracking: 'weight_reps',
      instructions: [],
      ...input,
      id: newCustomExerciseId(),
      isCustom: true,
    }
    await db.exercises.put(exercise)
    return exercise
  },

  /**
   * Edit an exercise. For a custom exercise the stored row is patched; for a
   * built-in one an edited copy is stored under the same id and replaces it
   * (undo with `restoreBuiltIn`).
   */
  async update(id: string, patch: Partial<Omit<Exercise, 'id'>>): Promise<Exercise> {
    await ensureLibrary()
    const base = (await db.exercises.get(id)) ?? getLibrarySnapshot().byId.get(id)
    if (!base) throw new RecordNotFoundError('Exercise', id)
    const next: Exercise = { ...base, ...patch, id }
    await db.exercises.put(next)
    return next
  },

  /** Drop the edited copy of a built-in exercise, bringing the original back. */
  async restoreBuiltIn(id: string): Promise<void> {
    await db.exercises.delete(id)
  },

  /**
   * Remove a custom exercise. If it appears in any workout or routine it is
   * archived instead, so history keeps its name; otherwise it is deleted.
   */
  async remove(id: string): Promise<'deleted' | 'archived' | 'missing'> {
    return db.transaction('rw', db.exercises, db.workouts, db.routines, db.exerciseMeta, async () => {
      const row = await db.exercises.get(id)
      if (!row) return 'missing'
      const inWorkouts = (await db.workouts.where('exerciseIds').equals(id).count()) > 0
      const inRoutines =
        (await db.routines.filter((r) => r.exercises.some((e) => e.exerciseId === id)).count()) > 0
      if (inWorkouts || inRoutines) {
        await db.exercises.put({ ...row, archived: true })
        return 'archived'
      }
      await db.exercises.delete(id)
      await db.exerciseMeta.delete(id)
      return 'deleted'
    })
  },

  /** Archive or unarchive a custom exercise. */
  async setArchived(id: string, archived: boolean): Promise<void> {
    await db.exercises.update(id, { archived })
  },

  /** Stored custom exercises (and edited copies of built-ins). */
  listCustom(): Promise<Exercise[]> {
    return db.exercises.toArray()
  },

  getMeta(exerciseId: string): Promise<ExerciseMeta | undefined> {
    return db.exerciseMeta.get(exerciseId)
  },

  setFavorite(exerciseId: string, favorite: boolean): Promise<ExerciseMeta> {
    return patchMeta(exerciseId, { favorite })
  },

  /** Hide an exercise from pickers and lists, or show it again. */
  setHidden(exerciseId: string, hidden: boolean): Promise<ExerciseMeta> {
    return patchMeta(exerciseId, { hidden })
  },

  /** Personal cue shown with the exercise in the logger. Pass an empty string to clear it. */
  setNote(exerciseId: string, note: string): Promise<ExerciseMeta> {
    return patchMeta(exerciseId, { note: note.trim() || undefined })
  },

  /**
   * The user's own defaults for an exercise: usual rest (seconds) and weight
   * step (kg). Only the keys present are changed; a value of `undefined`, or
   * one that is not positive, clears that default.
   */
  setDefaults(exerciseId: string, defaults: { restSec?: number; incrementKg?: number }): Promise<ExerciseMeta> {
    const positive = (value: number | undefined): number | undefined =>
      value !== undefined && Number.isFinite(value) && value > 0 ? value : undefined
    const patch: Partial<Pick<ExerciseMeta, 'restSec' | 'incrementKg'>> = {}
    if ('restSec' in defaults) patch.restSec = positive(defaults.restSec)
    if ('incrementKg' in defaults) patch.incrementKg = positive(defaults.incrementKg)
    return patchMeta(exerciseId, patch)
  },

  /** Recount `useCount` and `lastUsedAt` for every exercise from the stored workouts. */
  async rebuildUsage(): Promise<void> {
    await db.transaction('rw', db.exerciseMeta, db.workouts, recountUsage)
  },
}
