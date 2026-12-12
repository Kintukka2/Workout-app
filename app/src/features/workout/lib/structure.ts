/**
 * Did the structure of a session change while it was logged?
 *
 * "Structure" is what a routine stores: which exercises, in what order, how
 * many working sets each, and which are supersetted. Values typed into sets
 * and sets left unticked are not structure: skipping the last exercise
 * because time ran out should not rewrite the routine.
 *
 * The session is therefore compared with its own shape at the moment it
 * started (after the progression engine and the program week had their say),
 * not with the routine, and only the difference is carried over to the
 * routine.
 */
import type { Routine, SetType, WorkoutExercise, WorkoutSet } from '@/data/types'

/** What `shapeOf` needs of an entry: an active exercise, a routine exercise or a logged one all fit. */
export interface ShapeSource {
  exerciseId: string
  supersetId?: string
  sets: readonly { type: SetType }[]
}

export interface EntryShape {
  exerciseId: string
  /** Sets that are not warm-ups. */
  work: number
  warmups: number
  superset?: string
}

export type Shape = EntryShape[]

export function shapeOf(entries: readonly ShapeSource[]): Shape {
  return entries.map((entry) => {
    const warmups = entry.sets.filter((set) => set.type === 'warmup').length
    const shape: EntryShape = { exerciseId: entry.exerciseId, work: entry.sets.length - warmups, warmups }
    if (entry.supersetId !== undefined) shape.superset = entry.supersetId
    return shape
  })
}

export interface SetCountChange {
  exerciseId: string
  from: number
  to: number
}

export interface StructureDiff {
  changed: boolean
  /** Exercise ids added during the session, in session order. */
  added: string[]
  /** Exercise ids taken out during the session. */
  removed: string[]
  /** Exercises whose number of working sets changed. */
  sets: SetCountChange[]
  /** The exercises that stayed are in a different order. */
  reordered: boolean
  /** Superset grouping changed among the exercises that stayed. */
  supersets: boolean
}

/** Tag each entry with which occurrence of its exercise it is, so a repeated exercise pairs up by position. */
function occurrenceKeys(shape: Shape): string[] {
  const seen = new Map<string, number>()
  return shape.map((entry) => {
    const n = seen.get(entry.exerciseId) ?? 0
    seen.set(entry.exerciseId, n + 1)
    return `${entry.exerciseId}#${n}`
  })
}

/** For each entry, the occurrence keys of the entries it is supersetted with (itself included), sorted. */
function partnerKeys(shape: Shape, keys: readonly string[], keep: ReadonlySet<string>): Map<string, string> {
  const groups = new Map<string, string[]>()
  shape.forEach((entry, i) => {
    const key = keys[i] as string
    if (entry.superset === undefined || !keep.has(key)) return
    const list = groups.get(entry.superset)
    if (list) list.push(key)
    else groups.set(entry.superset, [key])
  })
  const out = new Map<string, string>()
  shape.forEach((entry, i) => {
    const key = keys[i] as string
    if (!keep.has(key)) return
    const group = entry.superset === undefined ? undefined : groups.get(entry.superset)
    // A superset of one is no superset.
    out.set(key, group && group.length > 1 ? [...group].sort().join(',') : '')
  })
  return out
}

/** What changed between the shape a session started with and the shape it ended with. */
export function diffShape(before: Shape, after: Shape): StructureDiff {
  const beforeKeys = occurrenceKeys(before)
  const afterKeys = occurrenceKeys(after)
  const beforeIndex = new Map(beforeKeys.map((key, i) => [key, i]))
  const afterSet = new Set(afterKeys)

  const added: string[] = []
  const sets: SetCountChange[] = []
  const stayedOrder: number[] = []
  after.forEach((entry, i) => {
    const key = afterKeys[i] as string
    const index = beforeIndex.get(key)
    if (index === undefined) {
      added.push(entry.exerciseId)
      return
    }
    stayedOrder.push(index)
    const was = before[index] as EntryShape
    if (was.work !== entry.work) sets.push({ exerciseId: entry.exerciseId, from: was.work, to: entry.work })
  })
  const removed = before.filter((_, i) => !afterSet.has(beforeKeys[i] as string)).map((entry) => entry.exerciseId)
  const reordered = stayedOrder.some((index, i) => i > 0 && index < (stayedOrder[i - 1] as number))

  const stayed = new Set(afterKeys.filter((key) => beforeIndex.has(key)))
  const partnersBefore = partnerKeys(before, beforeKeys, stayed)
  const partnersAfter = partnerKeys(after, afterKeys, stayed)
  let supersets = false
  for (const key of stayed) if (partnersBefore.get(key) !== partnersAfter.get(key)) supersets = true

  return {
    changed: added.length > 0 || removed.length > 0 || sets.length > 0 || reordered || supersets,
    added,
    removed,
    sets,
    reordered,
    supersets,
  }
}

/** The changes as short lines for the summary screen: `Added Face Pull`, `Bench Press: 4 sets, was 3`. */
export function describeDiff(diff: StructureDiff, nameOf: (exerciseId: string) => string): string[] {
  const lines: string[] = []
  for (const id of diff.added) lines.push(`Added ${nameOf(id)}`)
  for (const id of diff.removed) lines.push(`Removed ${nameOf(id)}`)
  for (const change of diff.sets) {
    lines.push(`${nameOf(change.exerciseId)}: ${change.to} ${change.to === 1 ? 'set' : 'sets'}, was ${change.from}`)
  }
  if (diff.reordered) lines.push('Order of exercises changed')
  if (diff.supersets) lines.push('Supersets changed')
  return lines
}

/** An entry of the session as it stood when it was finished, ticked or not. */
export interface SessionEntry {
  /** Entry id. */
  id: string
  exerciseId: string
  supersetId?: string
  restSec?: number
  note?: string
  sets: readonly (Pick<WorkoutSet, 'id' | 'type' | 'weightKg' | 'reps' | 'durationSec' | 'distanceM'> & {
    target?: { weightKg?: number; reps?: number; repsMin?: number; durationSec?: number; distanceM?: number }
  })[]
}

/**
 * The exercises to hand to `routinesRepo.updateFromWorkout()` so that the
 * routine takes over what was changed in the session and nothing else.
 *
 * - An exercise the routine already has keeps its planned sets; its number of
 *   working sets moves by as much as the session's did (a deload week that
 *   started with one set fewer does not shrink the routine).
 * - An exercise added in the session goes in with the sets it had, typed
 *   values first and targets otherwise.
 * - Exercises removed in the session are left out; exercises merely skipped
 *   stay.
 */
export function routineUpdateExercises(
  routine: Pick<Routine, 'exercises'>,
  baseline: Shape,
  session: readonly SessionEntry[],
): WorkoutExercise[] {
  const baselineKeys = occurrenceKeys(baseline)
  const baselineIndex = new Map(baselineKeys.map((key, i) => [key, i]))
  const routineShape = shapeOf(routine.exercises)
  const routineKeys = occurrenceKeys(routineShape)
  const routineIndex = new Map(routineKeys.map((key, i) => [key, i]))
  const sessionShape = shapeOf(session)
  const sessionKeys = occurrenceKeys(sessionShape)

  return session.map((entry, i) => {
    const key = sessionKeys[i] as string
    const now = sessionShape[i] as EntryShape
    const startedWith = baselineIndex.get(key)
    const planned = routineIndex.get(key)
    let sets: WorkoutSet[]
    if (startedWith !== undefined && planned !== undefined) {
      const delta = now.work - (baseline[startedWith] as EntryShape).work
      const count = Math.max(1, (routineShape[planned] as EntryShape).work + delta)
      sets = Array.from({ length: count }, (_, n) => ({ id: `${entry.id}-${n}`, type: 'normal' as const, done: true }))
    } else {
      sets = entry.sets.map((set) => {
        const out: WorkoutSet = { id: set.id, type: set.type, done: true }
        const weightKg = set.weightKg ?? set.target?.weightKg
        const reps = set.reps ?? set.target?.reps ?? set.target?.repsMin
        const durationSec = set.durationSec ?? set.target?.durationSec
        const distanceM = set.distanceM ?? set.target?.distanceM
        if (weightKg !== undefined) out.weightKg = weightKg
        if (reps !== undefined) out.reps = reps
        if (durationSec !== undefined) out.durationSec = durationSec
        if (distanceM !== undefined) out.distanceM = distanceM
        return out
      })
    }
    const out: WorkoutExercise = { id: entry.id, exerciseId: entry.exerciseId, sets }
    if (entry.supersetId !== undefined) out.supersetId = entry.supersetId
    if (entry.restSec !== undefined) out.restSec = entry.restSec
    if (entry.note) out.note = entry.note
    return out
  })
}
