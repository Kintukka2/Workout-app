/**
 * Filter and sort state for exercise lists (the picker and the library tab),
 * and the flat item lists their virtualised views render. Pure.
 */
import type { ExerciseFilters } from '@/data/library'
import type { EquipmentId, Exercise, ExerciseMeta, MuscleGroupId } from '@/data/types'

export interface LibraryFilters {
  groups: MuscleGroupId[]
  equipment: EquipmentId[]
  favorites: boolean
  custom: boolean
}

export const NO_FILTERS: LibraryFilters = { groups: [], equipment: [], favorites: false, custom: false }

export function hasFilters(filters: LibraryFilters): boolean {
  return filters.groups.length > 0 || filters.equipment.length > 0 || filters.favorites || filters.custom
}

/** The same choices in the shape the library search takes. */
export function toExerciseFilters(filters: LibraryFilters): ExerciseFilters {
  const out: ExerciseFilters = {}
  if (filters.groups.length > 0) out.groups = filters.groups
  if (filters.equipment.length > 0) out.equipment = filters.equipment
  if (filters.favorites) out.favoritesOnly = true
  if (filters.custom) out.customOnly = true
  return out
}

export function toggleIn<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

export type LibrarySort = 'popular' | 'az' | 'recent'

export const SORT_LABELS: Record<LibrarySort, string> = { popular: 'Popular', az: 'A–Z', recent: 'Recent' }

type Usage = ReadonlyMap<string, Pick<ExerciseMeta, 'lastUsedAt' | 'useCount'>>

/** One row of a flat, virtualised exercise list. */
export type ExerciseListItem =
  | { kind: 'header'; key: string; label: string; count?: number }
  | { kind: 'exercise'; key: string; exercise: Exercise }

const header = (key: string, label: string, count?: number): ExerciseListItem =>
  count === undefined ? { kind: 'header', key, label } : { kind: 'header', key, label, count }

const rows = (section: string, exercises: readonly Exercise[]): ExerciseListItem[] =>
  exercises.map((exercise) => ({ kind: 'exercise', key: `${section}:${exercise.id}`, exercise }))

/** Most recently used first. Exercises never used are left out. */
export function recentlyUsed(exercises: readonly Exercise[], usage: Usage, limit?: number): Exercise[] {
  const used = exercises
    .filter((exercise) => (usage.get(exercise.id)?.lastUsedAt ?? 0) > 0)
    .sort((a, b) => (usage.get(b.id)?.lastUsedAt ?? 0) - (usage.get(a.id)?.lastUsedAt ?? 0))
  return limit === undefined ? used : used.slice(0, limit)
}

/** Most often used first; an exercise needs at least two sessions to count as frequent. */
export function frequentlyUsed(exercises: readonly Exercise[], usage: Usage, limit?: number): Exercise[] {
  const used = exercises
    .filter((exercise) => (usage.get(exercise.id)?.useCount ?? 0) >= 2)
    .sort((a, b) => (usage.get(b.id)?.useCount ?? 0) - (usage.get(a.id)?.useCount ?? 0))
  return limit === undefined ? used : used.slice(0, limit)
}

const SECTION_SIZE = 5

/**
 * Items for the picker. With nothing typed and no filter set, the list opens
 * with what the user reaches for most (recent, then frequent, without
 * repeats) before the whole library; otherwise it is the results alone.
 *
 * @param results what the search returned, best first
 */
export function pickerItems(results: readonly Exercise[], usage: Usage, options: { browsing: boolean }): ExerciseListItem[] {
  if (!options.browsing) {
    return [header('results', results.length === 1 ? 'Result' : 'Results', results.length), ...rows('r', results)]
  }
  const items: ExerciseListItem[] = []
  const recent = recentlyUsed(results, usage, SECTION_SIZE)
  if (recent.length > 0) items.push(header('recent', 'Recent'), ...rows('recent', recent))
  const shown = new Set(recent.map((exercise) => exercise.id))
  const frequent = frequentlyUsed(results, usage)
    .filter((exercise) => !shown.has(exercise.id))
    .slice(0, SECTION_SIZE)
  if (frequent.length > 0) items.push(header('frequent', 'Frequent'), ...rows('frequent', frequent))
  items.push(header('all', 'All exercises', results.length), ...rows('all', results))
  return items
}

const firstLetter = (name: string): string => {
  const letter = name.trim().charAt(0).toUpperCase()
  return letter >= 'A' && letter <= 'Z' ? letter : '#'
}

/**
 * Items for the library tab in the chosen order.
 * - `popular` keeps the search order: relevance when searching, otherwise most
 *   used and most popular first.
 * - `az` is alphabetical under letter headers.
 * - `recent` lists what has been used, newest first, then the rest.
 */
export function libraryItems(results: readonly Exercise[], usage: Usage, sort: LibrarySort): ExerciseListItem[] {
  if (sort === 'az') {
    const sorted = [...results].sort((a, b) => a.name.localeCompare(b.name))
    const items: ExerciseListItem[] = []
    let current = ''
    for (const exercise of sorted) {
      const letter = firstLetter(exercise.name)
      if (letter !== current) {
        current = letter
        items.push(header(`letter:${letter}`, letter))
      }
      items.push({ kind: 'exercise', key: `az:${exercise.id}`, exercise })
    }
    return items
  }
  if (sort === 'recent') {
    const used = recentlyUsed(results, usage)
    const usedIds = new Set(used.map((exercise) => exercise.id))
    const rest = results.filter((exercise) => !usedIds.has(exercise.id))
    const items: ExerciseListItem[] = []
    if (used.length > 0) items.push(header('used', 'Recently used', used.length), ...rows('used', used))
    if (rest.length > 0) items.push(header('unused', used.length > 0 ? 'Not used yet' : 'Exercises', rest.length), ...rows('unused', rest))
    return items
  }
  return rows('p', results)
}
