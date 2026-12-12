/**
 * Superset grouping for the routine editor. Entries that share a `supersetId`
 * are performed back to back; the helpers here keep groups tidy: at least two
 * members, standing next to each other, lettered in order. Pure.
 */
import type { RoutineExercise } from '@/data/types'

type Entry = Pick<RoutineExercise, 'id' | 'supersetId'>

/**
 * Letters (A, B, C, ...) for the supersets of a routine, by entry id, in order
 * of first appearance. An entry alone in its group gets none.
 */
export function supersetLetters(exercises: readonly Entry[]): Map<string, string> {
  const sizes = new Map<string, number>()
  for (const entry of exercises) {
    if (entry.supersetId !== undefined) sizes.set(entry.supersetId, (sizes.get(entry.supersetId) ?? 0) + 1)
  }
  const letterOf = new Map<string, string>()
  const out = new Map<string, string>()
  for (const entry of exercises) {
    const group = entry.supersetId
    if (group === undefined || (sizes.get(group) ?? 0) < 2) continue
    let letter = letterOf.get(group)
    if (!letter) {
      letter = String.fromCharCode(65 + (letterOf.size % 26))
      letterOf.set(group, letter)
    }
    out.set(entry.id, letter)
  }
  return out
}

/** Entries sharing a superset with `id`, the entry itself included. Empty when it is in none. */
export function supersetMembers<T extends Entry>(exercises: readonly T[], id: string): T[] {
  const group = exercises.find((entry) => entry.id === id)?.supersetId
  if (group === undefined) return []
  const members = exercises.filter((entry) => entry.supersetId === group)
  return members.length >= 2 ? members : []
}

/** Drop the `supersetId` of any entry left alone in its group. */
export function tidySupersets<T extends Entry>(exercises: readonly T[]): T[] {
  const sizes = new Map<string, number>()
  for (const entry of exercises) {
    if (entry.supersetId !== undefined) sizes.set(entry.supersetId, (sizes.get(entry.supersetId) ?? 0) + 1)
  }
  return exercises.map((entry) => {
    if (entry.supersetId === undefined || (sizes.get(entry.supersetId) ?? 0) >= 2) return entry
    const { supersetId: _supersetId, ...rest } = entry
    return rest as T
  })
}

/**
 * Make `partnerIds` the superset partners of the entry `id`: together they
 * form one group (new, or the entry's existing one), and anyone else is
 * released from it. The members are moved to stand right after the first of
 * them, in their existing order. With no partners its superset is dissolved.
 *
 * @param makeId supplies the id of a new group
 */
export function setSupersetPartners<T extends Entry>(
  exercises: readonly T[],
  id: string,
  partnerIds: readonly string[],
  makeId: () => string,
): T[] {
  const self = exercises.find((entry) => entry.id === id)
  if (!self) return [...exercises]
  const members = new Set([id, ...partnerIds.filter((partner) => exercises.some((entry) => entry.id === partner))])
  const previous = self.supersetId
  const group = members.size >= 2 ? (previous ?? makeId()) : undefined

  const updated = exercises.map((entry) => {
    if (members.has(entry.id) && group !== undefined) return { ...entry, supersetId: group }
    // Released: it was in this entry's group, or it is the entry itself leaving.
    if (entry.id === id || (previous !== undefined && entry.supersetId === previous)) {
      const { supersetId: _supersetId, ...rest } = entry
      return rest as T
    }
    return entry
  })

  if (group === undefined) return tidySupersets(updated)

  // Gather the members after the first of them.
  const inGroup = updated.filter((entry) => entry.supersetId === group)
  const firstIndex = updated.findIndex((entry) => entry.supersetId === group)
  const before = updated.slice(0, firstIndex).filter((entry) => entry.supersetId !== group)
  const after = updated.slice(firstIndex).filter((entry) => entry.supersetId !== group)
  return tidySupersets([...before, ...inGroup, ...after])
}
