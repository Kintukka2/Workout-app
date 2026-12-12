import { routineExercisesFromWorkout } from '../builders'
import { db } from '../db'
import { newId } from '../id'
import type { Folder, Routine, RoutineExercise, SetTemplate, Workout } from '../types'
import { RecordNotFoundError } from './util'

export type RoutineInput = Pick<Routine, 'name'> &
  Partial<Omit<Routine, 'id' | 'name' | 'createdAt' | 'updatedAt'>>

export interface RoutineListOptions {
  /** Include archived routines. Default false. */
  includeArchived?: boolean
  /** Include routines that belong to a program. Default true. */
  includeProgram?: boolean
}

const sameFolder = (a: string | null | undefined, b: string | null | undefined): boolean => (a ?? null) === (b ?? null)

/** Fresh ids for a copy of some routine entries, keeping superset groups intact. */
function copyExercises(exercises: readonly RoutineExercise[]): RoutineExercise[] {
  const supersets = new Map<string, string>()
  return exercises.map((entry) => {
    const copy: RoutineExercise = {
      ...entry,
      id: newId(),
      sets: entry.sets.map((set) => ({ ...set, id: newId() })),
    }
    if (entry.supersetId !== undefined) {
      const mapped = supersets.get(entry.supersetId) ?? newId()
      supersets.set(entry.supersetId, mapped)
      copy.supersetId = mapped
    }
    return copy
  })
}

async function nextOrder(folderId: string | null | undefined): Promise<number> {
  const siblings = await db.routines.filter((r) => sameFolder(r.folderId, folderId)).toArray()
  return siblings.reduce((max, r) => Math.max(max, r.order), -1) + 1
}

/** Routines (workout templates). */
export const routinesRepo = {
  get(id: string): Promise<Routine | undefined> {
    return db.routines.get(id)
  },

  /** All routines, ordered by folder position (`order`). */
  async list(options: RoutineListOptions = {}): Promise<Routine[]> {
    const { includeArchived = false, includeProgram = true } = options
    const rows = await db.routines.orderBy('order').toArray()
    return rows.filter((r) => (includeArchived || !r.archived) && (includeProgram || !r.programId))
  },

  /** Create a routine. It is placed last in its folder unless `order` is given. */
  async create(input: RoutineInput): Promise<Routine> {
    return db.transaction('rw', db.routines, async () => {
      const now = Date.now()
      const routine: Routine = {
        exercises: [],
        ...input,
        id: newId(),
        order: input.order ?? (await nextOrder(input.folderId)),
        createdAt: now,
        updatedAt: now,
      }
      await db.routines.put(routine)
      return routine
    })
  },

  /** Patch a routine. Throws `RecordNotFoundError` if it does not exist. */
  async update(id: string, patch: Partial<Omit<Routine, 'id' | 'createdAt'>>): Promise<Routine> {
    return db.transaction('rw', db.routines, async () => {
      const current = await db.routines.get(id)
      if (!current) throw new RecordNotFoundError('Routine', id)
      const next: Routine = { ...current, ...patch, id, updatedAt: Date.now() }
      await db.routines.put(next)
      return next
    })
  },

  /** Store a complete routine as is (used by imports and restore). */
  async put(routine: Routine): Promise<void> {
    await db.routines.put(routine)
  },

  async remove(id: string): Promise<void> {
    await db.routines.delete(id)
  },

  /** Copy a routine into the same folder, named `<name> copy`. */
  async duplicate(id: string): Promise<Routine> {
    const source = await db.routines.get(id)
    if (!source) throw new RecordNotFoundError('Routine', id)
    const input: RoutineInput = {
      name: `${source.name} copy`,
      exercises: copyExercises(source.exercises),
    }
    if (source.folderId != null) input.folderId = source.folderId
    if (source.note !== undefined) input.note = source.note
    return routinesRepo.create(input)
  },

  /** Move a routine to a folder (`null` for the top level), placing it last. */
  async move(id: string, folderId: string | null): Promise<Routine> {
    return db.transaction('rw', db.routines, async () => {
      const order = await nextOrder(folderId)
      return routinesRepo.update(id, { folderId, order })
    })
  },

  /** Set the order of routines from a list of ids; positions follow the list. Ids not listed keep their order. */
  async reorder(orderedIds: readonly string[]): Promise<void> {
    await db.transaction('rw', db.routines, async () => {
      await Promise.all(orderedIds.map((id, index) => db.routines.update(id, { order: index })))
    })
  },

  async setArchived(id: string, archived: boolean): Promise<void> {
    await db.routines.update(id, { archived, updatedAt: Date.now() })
  },

  /**
   * Save a finished workout as a new routine: same exercises, order and sets,
   * performed values as targets. When the workout's end time is given, the
   * routine counts as last performed then, rather than as never done.
   */
  async createFromWorkout(workout: Pick<Workout, 'name' | 'exercises'> & Partial<Pick<Workout, 'endedAt'>>, name?: string): Promise<Routine> {
    return routinesRepo.create({
      name: name ?? workout.name,
      exercises: routineExercisesFromWorkout(workout.exercises),
      ...(workout.endedAt !== undefined ? { lastPerformedAt: workout.endedAt } : {}),
    })
  },

  /**
   * Bring a routine in line with how a workout based on it actually went:
   * exercises added or removed in the session, their order and their set
   * counts. Rep ranges, rest, notes and progression rules of exercises that
   * stay are kept; only the number of sets follows the workout.
   */
  async updateFromWorkout(routineId: string, workout: Pick<Workout, 'exercises'>): Promise<Routine> {
    return db.transaction('rw', db.routines, async () => {
      const routine = await db.routines.get(routineId)
      if (!routine) throw new RecordNotFoundError('Routine', routineId)
      const remaining = [...routine.exercises]
      const performed = routineExercisesFromWorkout(workout.exercises)
      const exercises = performed.map((entry) => {
        const index = remaining.findIndex((r) => r.exerciseId === entry.exerciseId)
        if (index < 0) return entry
        const [existing] = remaining.splice(index, 1) as [RoutineExercise]
        const working = existing.sets.filter((s) => s.type !== 'warmup')
        const warmups = existing.sets.filter((s) => s.type === 'warmup')
        const performedWorking = entry.sets.filter((s) => s.type !== 'warmup')
        const template = working[working.length - 1]
        const sets = working.slice(0, performedWorking.length)
        for (let i = sets.length; i < performedWorking.length; i++) {
          // Extra sets copy the routine's last planned set; with none planned, what was performed.
          sets.push(template ? { ...template, id: newId() } : (performedWorking[i] as SetTemplate))
        }
        const merged: RoutineExercise = { ...existing, sets: [...warmups, ...sets] }
        if (entry.supersetId !== undefined) merged.supersetId = entry.supersetId
        else delete merged.supersetId
        return merged
      })
      const next: Routine = { ...routine, exercises, updatedAt: Date.now() }
      await db.routines.put(next)
      return next
    })
  },
}

/** Folders that group routines. */
export const foldersRepo = {
  get(id: string): Promise<Folder | undefined> {
    return db.folders.get(id)
  },

  /** All folders in display order. */
  list(): Promise<Folder[]> {
    return db.folders.orderBy('order').toArray()
  },

  /** Create a folder at the end of the list. */
  async create(name: string): Promise<Folder> {
    return db.transaction('rw', db.folders, async () => {
      const last = await db.folders.orderBy('order').last()
      const now = Date.now()
      const folder: Folder = { id: newId(), name, order: (last?.order ?? -1) + 1, createdAt: now, updatedAt: now }
      await db.folders.put(folder)
      return folder
    })
  },

  async rename(id: string, name: string): Promise<void> {
    await db.folders.update(id, { name, updatedAt: Date.now() })
  },

  async setCollapsed(id: string, collapsed: boolean): Promise<void> {
    await db.folders.update(id, { collapsed })
  },

  /** Set the order of folders from a list of ids. */
  async reorder(orderedIds: readonly string[]): Promise<void> {
    await db.transaction('rw', db.folders, async () => {
      await Promise.all(orderedIds.map((id, index) => db.folders.update(id, { order: index })))
    })
  },

  /**
   * Delete a folder. Its routines move to the top level, or are deleted with
   * it when `deleteRoutines` is set.
   */
  async remove(id: string, options: { deleteRoutines?: boolean } = {}): Promise<void> {
    await db.transaction('rw', db.folders, db.routines, async () => {
      const routines = await db.routines.where('folderId').equals(id).toArray()
      if (options.deleteRoutines) {
        await db.routines.bulkDelete(routines.map((r) => r.id))
      } else {
        const now = Date.now()
        await db.routines.bulkPut(routines.map((r) => ({ ...r, folderId: null, updatedAt: now })))
      }
      await db.folders.delete(id)
    })
  },
}
