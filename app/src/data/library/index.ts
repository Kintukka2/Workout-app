/**
 * Exercise library access.
 *
 * The library is the built-in list (about 600 exercises from the generated
 * `exercises.json`; about 40 staples when that file is absent) merged with the
 * user's custom exercises. It loads lazily: hooks return `undefined` until it
 * is ready, and the plain functions come in an async form (`getExercise`) and
 * a sync form that needs the library to be loaded already (`peekExercise`,
 * `searchExercises`, `matchExerciseByName`).
 *
 * ```ts
 * const exercises = useExercises()                    // Exercise[] | undefined
 * const exercise = useExercise(id)                    // Exercise | undefined
 * const results = useExerciseSearch('bench', { equipment: ['barbell'] })
 * const byId = useExerciseMap()                       // for domain functions
 * ```
 */
import { useMemo, useSyncExternalStore } from 'react'
import type { Exercise, ExerciseMeta } from '../types'
import { filterExercises, type ExerciseFilters } from './search'
import {
  ensureLibrary,
  getLibrarySnapshot,
  getNameMatcher,
  getSearchEngine,
  searchEngineFor,
  subscribeLibrary,
  type LibrarySnapshot,
} from './store'

export { createNameMatcher, nameTokens, sortedNameKey, squashedNameKey, type NameMatcher } from './names'
export {
  compareByName,
  compareByUsage,
  createExerciseSearch,
  filterExercises,
  matchesFilters,
  type ExerciseFilters,
  type ExerciseSearch,
  type ExerciseUsage,
} from './search'
export { ensureLibrary, getLibrarySnapshot, setMediaResolver, subscribeLibrary, type LibrarySnapshot } from './store'

/** Shown wherever an exercise id no longer resolves (a deleted custom exercise, for example). */
export const UNKNOWN_EXERCISE_NAME = 'Unknown exercise'

// --- plain functions ---------------------------------------------------------

/** Every exercise, built-in and custom, once the library has loaded. */
export async function loadExercises(): Promise<readonly Exercise[]> {
  await ensureLibrary()
  return getLibrarySnapshot().all
}

/** One exercise by id, loading the library first if needed. */
export async function getExercise(id: string): Promise<Exercise | undefined> {
  await ensureLibrary()
  return getLibrarySnapshot().byId.get(id)
}

/** One exercise by id from what is already in memory. `undefined` before the library has loaded. */
export function peekExercise(id: string): Exercise | undefined {
  return getLibrarySnapshot().byId.get(id)
}

/** All exercises by id from what is already in memory. Empty before the library has loaded. */
export function peekExerciseMap(): ReadonlyMap<string, Exercise> {
  return getLibrarySnapshot().byId
}

/** The exercise's name, or `Unknown exercise` when the id does not resolve. */
export function exerciseName(id: string): string {
  return peekExercise(id)?.name ?? UNKNOWN_EXERCISE_NAME
}

/**
 * Search the loaded library. Synchronous; returns `[]` before the library has
 * loaded (await `ensureLibrary()` first outside React, or use
 * `useExerciseSearch` inside it). Empty text returns everything that passes
 * the filters, most used first.
 */
export function searchExercises(query: string, filters?: ExerciseFilters): Exercise[] {
  return getSearchEngine().search(query, filters)
}

/**
 * The exercise a name from another app refers to (`Bench Press (Barbell)`,
 * `Barbell Bench Press`, `BB Bench Press`), or `undefined`. Synchronous; the
 * library must be loaded.
 */
export function matchExerciseByName(name: string): Exercise | undefined {
  return getNameMatcher().match(name)
}

// --- hooks -------------------------------------------------------------------

/** The whole library state. Most screens want one of the narrower hooks below. */
export function useLibrary(): LibrarySnapshot {
  return useSyncExternalStore(subscribeLibrary, getLibrarySnapshot, getLibrarySnapshot)
}

/** True once exercises can be looked up. */
export function useLibraryReady(): boolean {
  return useLibrary().ready
}

/**
 * A copy of the filters that keeps its identity for as long as their content
 * is the same, so callers can pass a fresh object literal on every render.
 */
function useStableFilters(filters: ExerciseFilters | undefined): ExerciseFilters | undefined {
  const key = filters
    ? JSON.stringify(filters, (_key, value: unknown) => (value instanceof Set ? [...value].sort() : value))
    : ''
  return useMemo(() => (key ? (JSON.parse(key) as ExerciseFilters) : undefined), [key])
}

/**
 * Exercises passing the filters, most used first, then most popular, then A-Z.
 * `undefined` while the library loads. Archived and hidden exercises are left
 * out unless the filters ask for them.
 */
export function useExercises(filters?: ExerciseFilters): Exercise[] | undefined {
  const library = useLibrary()
  const stable = useStableFilters(filters)
  return useMemo(
    () => (library.ready ? filterExercises(library.all, stable, library.meta) : undefined),
    [library, stable],
  )
}

/** One exercise by id. `undefined` while loading and when the id is unknown. */
export function useExercise(id: string | undefined): Exercise | undefined {
  const library = useLibrary()
  return id === undefined ? undefined : library.byId.get(id)
}

/**
 * All exercises by id, archived included, for resolving ids in workouts and
 * for domain functions that take an exercise index. Empty while loading.
 */
export function useExerciseMap(): ReadonlyMap<string, Exercise> {
  return useLibrary().byId
}

/**
 * Search results for the text and filters. `undefined` while the library
 * loads. Results are memoised, so it is cheap to call on every render.
 */
export function useExerciseSearch(query: string, filters?: ExerciseFilters): Exercise[] | undefined {
  const library = useLibrary()
  const stable = useStableFilters(filters)
  return useMemo(
    () => (library.ready ? searchEngineFor(library).search(query, stable) : undefined),
    [library, query, stable],
  )
}

/** Favourite flag, hidden flag, personal note and usage for one exercise. */
export function useExerciseMeta(id: string | undefined): ExerciseMeta | undefined {
  const library = useLibrary()
  return id === undefined ? undefined : library.meta.get(id)
}

/** Meta for every exercise that has any, by exercise id. */
export function useExerciseMetaMap(): ReadonlyMap<string, ExerciseMeta> {
  return useLibrary().meta
}
