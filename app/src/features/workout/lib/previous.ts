/**
 * The "previous" column and the placeholders of a set row.
 *
 * - `matchPrevious` pairs each set with the set it corresponds to in the last
 *   session of the exercise.
 * - `rowHints` decides what an empty field shows, which is also what ticking
 *   the set accepts.
 * - The `*Patch` functions turn hints, a previous set or a target into the
 *   patch that writes them into a set.
 */
import type { WorkoutSet } from '@/data/types'
import type { ActiveSet, SetTarget } from '@/state'
import { kindOf, type ColumnDef, type SetKind, type SetValues, type ValueKey } from './fields'

/**
 * For each current set, the set of the previous session it lines up with:
 * same kind (warm-up, drop, working) and same position within that kind. A
 * set the previous session has no counterpart for gets `undefined`.
 */
export function matchPrevious(
  current: readonly Pick<WorkoutSet, 'type'>[],
  previous: readonly WorkoutSet[] | null | undefined,
): (WorkoutSet | undefined)[] {
  if (!previous || previous.length === 0) return current.map(() => undefined)
  const pools: Record<SetKind, WorkoutSet[]> = { warmup: [], drop: [], work: [] }
  for (const set of previous) pools[kindOf(set.type)].push(set)
  const taken: Record<SetKind, number> = { warmup: 0, drop: 0, work: 0 }
  return current.map((set) => {
    const kind = kindOf(set.type)
    const match = pools[kind][taken[kind]]
    taken[kind] += 1
    return match
  })
}

/** What the empty fields of a row show. */
export type Hints = SetValues

const sameLoad = (a: number | undefined, b: number | undefined): boolean =>
  a === undefined || b === undefined || Math.abs(a - b) < 0.005

function targetValue(target: SetTarget | undefined, key: ValueKey): number | undefined {
  if (!target) return undefined
  if (key === 'reps') return target.reps ?? target.repsMin
  return target[key]
}

/**
 * The placeholder of each field of `sets[index]`.
 *
 * In order of preference:
 * 1. For the load only: the weight entered on the nearest earlier set of the
 *    same kind, as long as the plan had both sets at the same weight. Change
 *    the first set from 80 to 82.5 and the rest follow; a pyramid, whose sets
 *    are planned at different weights, is left alone.
 * 2. The set's target (from the progression engine or the last session).
 * 3. The matching set of the previous session.
 * 4. With nothing else to go on (an exercise done for the first time): what
 *    was entered on the nearest earlier set of the same kind.
 */
export function rowHints(sets: readonly ActiveSet[], index: number, previous: WorkoutSet | undefined): Hints {
  const set = sets[index]
  if (!set) return {}
  const hints: Hints = {}
  // Effort has no placeholder here: it is reported after the set, never assumed (see `plannedRpe`).
  const keys: ValueKey[] = ['weightKg', 'reps', 'durationSec', 'distanceM']
  for (const key of keys) {
    const value = targetValue(set.target, key) ?? previous?.[key]
    if (value !== undefined) hints[key] = value
  }

  const kind = kindOf(set.type)
  const earlier: ActiveSet[] = []
  for (let i = index - 1; i >= 0; i--) {
    const candidate = sets[i]
    if (candidate && kindOf(candidate.type) === kind) earlier.push(candidate)
  }

  const loaded = earlier.find((candidate) => candidate.weightKg !== undefined)
  if (loaded && sameLoad(loaded.target?.weightKg, set.target?.weightKg)) hints.weightKg = loaded.weightKg

  const fallbacks: ValueKey[] = ['reps', 'durationSec', 'distanceM']
  for (const key of fallbacks) {
    if (hints[key] !== undefined) continue
    const value = earlier.find((candidate) => candidate[key] !== undefined)?.[key]
    if (value !== undefined) hints[key] = value
  }
  return hints
}

/**
 * The effort the plan asks for on a set, shown as the placeholder of its RPE
 * field. Only a plan counts: an exercise started from a routine carries one
 * (a target RPE on the set, or an RPE rule); an exercise added on the fly
 * merely repeats what the last session happened to log.
 */
export function plannedRpe(entry: { suggestion?: unknown }, set: { target?: SetTarget } | undefined): number | undefined {
  return entry.suggestion !== undefined ? set?.target?.rpe : undefined
}

/** Fields of the row that are empty and have a placeholder: what ticking the set fills in. */
export function acceptPatch(set: SetValues, hints: Hints, columns: readonly ColumnDef[]): SetValues {
  const patch: SetValues = {}
  for (const column of columns) {
    if (!column.accept) continue
    const hint = hints[column.key]
    if (set[column.key] === undefined && hint !== undefined) patch[column.key] = hint
  }
  return patch
}

/** The values of a previous set, for the columns this row has. Effort is not copied. */
export function previousPatch(previous: SetValues, columns: readonly ColumnDef[]): SetValues {
  const patch: SetValues = {}
  for (const column of columns) {
    if (!column.accept) continue
    const value = previous[column.key]
    if (value !== undefined) patch[column.key] = value
  }
  return patch
}

/** A set's target written out as values, for the columns this row has. */
export function targetPatch(target: SetTarget | undefined, columns: readonly ColumnDef[]): SetValues {
  const patch: SetValues = {}
  for (const column of columns) {
    if (!column.accept) continue
    const value = targetValue(target, column.key)
    if (value !== undefined) patch[column.key] = value
  }
  return patch
}

/** True when a row holds any typed value. */
export function hasValues(set: SetValues, columns: readonly ColumnDef[]): boolean {
  return columns.some((column) => set[column.key] !== undefined)
}
