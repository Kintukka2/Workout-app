/**
 * Things the logger does to the active workout that are made of several
 * store actions, or that the store has no action for.
 *
 * The store appends sets and exercises; it cannot put one back where it was
 * (undo), nor insert in front (warm-ups). Those cases go through `setState`
 * here, in one place, and are followed by a no-op `updateSet` on a completed
 * set so the store recomputes the live record flags.
 */
import { newId } from '@/data/db'
import type { WorkoutSet } from '@/data/types'
import { useActiveWorkout, type ActiveExercise, type ActiveSet } from '@/state'
import type { ColumnDef, SetValues } from './fields'
import { previousPatch, targetPatch } from './previous'
import type { SessionEntry } from './structure'

const actions = () => useActiveWorkout.getState()

/** A name for a workout started from nothing, by the time of day: `Evening workout`. */
export function emptyWorkoutName(now: Date = new Date()): string {
  const hour = now.getHours()
  if (hour >= 5 && hour < 11) return 'Morning workout'
  if (hour >= 11 && hour < 14) return 'Midday workout'
  if (hour >= 14 && hour < 18) return 'Afternoon workout'
  if (hour >= 18 && hour < 23) return 'Evening workout'
  return 'Night workout'
}

function findEntry(entryId: string): ActiveExercise | undefined {
  return actions().workout?.exercises.find((entry) => entry.id === entryId)
}

/** Ask the store to recompute record flags for an exercise, if it has a completed set to hang the request on. */
function refreshRecords(entryId: string): void {
  const done = findEntry(entryId)?.sets.find((set) => set.done)
  if (done) actions().updateSet(entryId, done.id, {})
}

/** Insert sets into an entry at a position. */
export function insertSets(entryId: string, index: number, sets: readonly ActiveSet[]): void {
  if (sets.length === 0) return
  useActiveWorkout.setState((state) => {
    const workout = state.workout
    if (!workout) return state
    const exercises = workout.exercises.map((entry) => {
      if (entry.id !== entryId) return entry
      const next = [...entry.sets]
      next.splice(Math.max(0, Math.min(next.length, index)), 0, ...sets)
      return { ...entry, sets: next }
    })
    return { workout: { ...workout, exercises } }
  })
  refreshRecords(entryId)
}

/** Remove a set and return what is needed to put it back. */
export function removeSet(entryId: string, setId: string): { set: ActiveSet; index: number } | undefined {
  const entry = findEntry(entryId)
  const index = entry?.sets.findIndex((set) => set.id === setId) ?? -1
  const set = entry?.sets[index]
  if (!set) return undefined
  actions().removeSet(entryId, setId)
  return { set, index }
}

export interface RemovedExercise {
  entry: ActiveExercise
  index: number
  /** Entries it was supersetted with. The store dissolves a superset left with one entry. */
  partners: string[]
}

/** Remove an exercise and return what is needed to put it back. */
export function removeExercise(entryId: string): RemovedExercise | undefined {
  const workout = actions().workout
  const index = workout?.exercises.findIndex((entry) => entry.id === entryId) ?? -1
  const entry = workout?.exercises[index]
  if (!workout || !entry) return undefined
  const partners =
    entry.supersetId === undefined
      ? []
      : workout.exercises.filter((e) => e.supersetId === entry.supersetId && e.id !== entry.id).map((e) => e.id)
  actions().removeExercise(entryId)
  return { entry, index, partners }
}

/** Undo `removeExercise`: the entry returns to its place and its superset is restored. */
export function restoreExercise(removed: RemovedExercise): void {
  const { entry, index, partners } = removed
  useActiveWorkout.setState((state) => {
    const workout = state.workout
    if (!workout || workout.exercises.some((e) => e.id === entry.id)) return state
    const exercises = workout.exercises.map((e) =>
      entry.supersetId !== undefined && partners.includes(e.id) ? { ...e, supersetId: entry.supersetId } : e,
    )
    exercises.splice(Math.max(0, Math.min(exercises.length, index)), 0, entry)
    return { workout: { ...workout, exercises } }
  })
  refreshRecords(entry.id)
}

/**
 * Complete a set, first writing in the placeholders it was showing. With the
 * last set of the workout done there is nothing left to rest for, so a rest
 * still running from the set before is cleared.
 */
export function tickSet(entryId: string, setId: string, accept: SetValues = {}): void {
  const { updateSet, completeSet } = actions()
  if (Object.keys(accept).length > 0) updateSet(entryId, setId, accept)
  completeSet(entryId, setId)
  const workout = actions().workout
  if (workout && workout.exercises.every((entry) => entry.sets.every((set) => set.done))) actions().skipRest()
}

/** Fill a row with the values of the matching set of the previous session. */
export function fillFromPrevious(entryId: string, setId: string, previous: WorkoutSet, columns: readonly ColumnDef[]): void {
  const patch = previousPatch(previous, columns)
  if (Object.keys(patch).length > 0) actions().updateSet(entryId, setId, patch)
}

/** True when applying the suggestion would change at least one open set. */
export function canApplyTargets(entry: ActiveExercise, columns: readonly ColumnDef[]): boolean {
  return entry.sets.some((set) => {
    if (set.done) return false
    const patch = targetPatch(set.target, columns)
    return Object.entries(patch).some(([key, value]) => set[key as keyof SetValues] !== value)
  })
}

/** Write every open set's target into its fields. Returns how many sets changed. */
export function applyTargets(entryId: string, columns: readonly ColumnDef[]): number {
  const entry = findEntry(entryId)
  if (!entry) return 0
  let changed = 0
  for (const set of entry.sets) {
    if (set.done) continue
    const patch = targetPatch(set.target, columns)
    if (Object.entries(patch).every(([key, value]) => set[key as keyof SetValues] === value)) continue
    actions().updateSet(entryId, set.id, patch)
    changed += 1
  }
  return changed
}

/** Put warm-up sets in front of the working sets, after any warm-ups already there. */
export function addWarmups(entryId: string, warmups: readonly { weightKg?: number; reps?: number }[]): void {
  const entry = findEntry(entryId)
  if (!entry) return
  const firstWork = entry.sets.findIndex((set) => set.type !== 'warmup')
  const sets: ActiveSet[] = warmups.map((warmup) => {
    const set: ActiveSet = { id: newId(), type: 'warmup', done: false }
    const target: NonNullable<ActiveSet['target']> = {}
    if (warmup.weightKg !== undefined) target.weightKg = warmup.weightKg
    if (warmup.reps !== undefined) target.reps = warmup.reps
    if (Object.keys(target).length > 0) set.target = target
    return set
  })
  insertSets(entryId, firstWork === -1 ? entry.sets.length : firstWork, sets)
}

/**
 * Superset an entry with others and bring them together, so the group can be
 * drawn as one bracket: the partners move up to sit right after the first
 * member.
 */
export function pairSuperset(ids: readonly string[]): void {
  const wanted = new Set(ids)
  if (wanted.size < 2) return
  actions().createSuperset([...wanted])
  const order = actions().workout?.exercises.map((entry) => entry.id) ?? []
  const members = order.filter((id) => wanted.has(id))
  const anchor = order.indexOf(members[0] as string)
  members.slice(1).forEach((id, k) => {
    const from = actions().workout?.exercises.findIndex((entry) => entry.id === id) ?? -1
    const to = anchor + 1 + k
    if (from > to) actions().moveExercise(from, to)
  })
}

/** Rest for an exercise. Per-set rests of its open sets are cleared so the new length applies to them. */
export function setExerciseRest(entryId: string, restSec: number | undefined): void {
  const entry = findEntry(entryId)
  if (!entry) return
  for (const set of entry.sets) {
    if (!set.done && set.restSec !== undefined) actions().updateSet(entryId, set.id, { restSec: undefined })
  }
  actions().setExerciseRest(entryId, restSec)
}

/** The rest that follows a working set of an entry, seconds. */
export function restFor(entry: Pick<ActiveExercise, 'restSec'>, defaultRestSec: number): number {
  return entry.restSec ?? defaultRestSec
}

/** The session as it stands, ticked or not, in the form the routine update needs. */
export function sessionEntries(): SessionEntry[] {
  return (actions().workout?.exercises ?? []).map((entry) => {
    const out: SessionEntry = {
      id: entry.id,
      exerciseId: entry.exerciseId,
      sets: entry.sets.map((set) => {
        const copy: SessionEntry['sets'][number] = { id: set.id, type: set.type }
        if (set.weightKg !== undefined) copy.weightKg = set.weightKg
        if (set.reps !== undefined) copy.reps = set.reps
        if (set.durationSec !== undefined) copy.durationSec = set.durationSec
        if (set.distanceM !== undefined) copy.distanceM = set.distanceM
        if (set.target) copy.target = set.target
        return copy
      }),
    }
    if (entry.supersetId !== undefined) out.supersetId = entry.supersetId
    if (entry.restSec !== undefined) out.restSec = entry.restSec
    if (entry.note) out.note = entry.note
    return out
  })
}
