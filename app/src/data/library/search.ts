/**
 * Exercise search and filtering. `createExerciseSearch()` builds a MiniSearch
 * index over a list of exercises; the returned `search()` is synchronous and
 * fast enough to call on every keystroke.
 */
import MiniSearch from 'minisearch'
import {
  EQUIPMENT,
  MUSCLE_GROUPS,
  MUSCLES,
  type EquipmentId,
  type Exercise,
  type ExerciseCategory,
  type ExerciseMeta,
  type MuscleGroupId,
  type MuscleId,
  type TrackingType,
} from '../types'
import { nameTokens, normalizeToken } from './names'

export interface ExerciseFilters {
  /** Keep exercises whose primary muscles include any of these. */
  muscles?: readonly MuscleId[]
  /** Keep exercises whose primary muscles belong to any of these groups. */
  groups?: readonly MuscleGroupId[]
  /** Also match `muscles` and `groups` against secondary muscles. Default false. */
  includeSecondary?: boolean
  equipment?: readonly EquipmentId[]
  categories?: readonly ExerciseCategory[]
  tracking?: readonly TrackingType[]
  /** Only exercises the user created. */
  customOnly?: boolean
  /** Only favourites (needs the usage map; the hooks supply it). */
  favoritesOnly?: boolean
  /** Restrict to these ids. */
  ids?: ReadonlySet<string> | readonly string[]
  /** Include archived exercises. Default false. */
  includeArchived?: boolean
  /** Include exercises the user has hidden. Default false. */
  includeHidden?: boolean
  /** Maximum number of results. */
  limit?: number
}

/** Per-exercise usage, as stored in `ExerciseMeta`. Used for ranking, favourites and hiding. */
export type ExerciseUsage = ReadonlyMap<string, Pick<ExerciseMeta, 'lastUsedAt' | 'useCount' | 'favorite' | 'hidden'>>

function matchesMuscles(exercise: Exercise, filters: ExerciseFilters): boolean {
  const pool = filters.includeSecondary ? [...exercise.primary, ...exercise.secondary] : exercise.primary
  if (filters.muscles && filters.muscles.length > 0 && !pool.some((m) => filters.muscles?.includes(m))) return false
  if (filters.groups && filters.groups.length > 0 && !pool.some((m) => filters.groups?.includes(MUSCLES[m].group))) {
    return false
  }
  return true
}

/** True when an exercise passes every filter that is set. */
export function matchesFilters(exercise: Exercise, filters: ExerciseFilters = {}, usage?: ExerciseUsage): boolean {
  if (!filters.includeArchived && exercise.archived) return false
  if (!filters.includeHidden && usage?.get(exercise.id)?.hidden) return false
  if (filters.customOnly && !exercise.isCustom) return false
  if (filters.favoritesOnly && !usage?.get(exercise.id)?.favorite) return false
  if (filters.ids) {
    const ids = filters.ids
    const has = Array.isArray(ids) ? ids.includes(exercise.id) : (ids as ReadonlySet<string>).has(exercise.id)
    if (!has) return false
  }
  if (filters.equipment && filters.equipment.length > 0 && !filters.equipment.includes(exercise.equipment)) return false
  if (filters.categories && filters.categories.length > 0 && !filters.categories.includes(exercise.category)) return false
  if (filters.tracking && filters.tracking.length > 0 && !filters.tracking.includes(exercise.tracking)) return false
  return matchesMuscles(exercise, filters)
}

/** Order for a list with no search text: most used first, then most popular, then A-Z. */
export function compareByUsage(usage?: ExerciseUsage): (a: Exercise, b: Exercise) => number {
  return (a, b) => {
    const useA = usage?.get(a.id)?.useCount ?? 0
    const useB = usage?.get(b.id)?.useCount ?? 0
    if (useA !== useB) return useB - useA
    const popA = a.popularity ?? 0
    const popB = b.popularity ?? 0
    if (popA !== popB) return popB - popA
    return a.name.localeCompare(b.name)
  }
}

export const compareByName = (a: Exercise, b: Exercise): number => a.name.localeCompare(b.name)

/** Filter a list and order it for display without a search query. */
export function filterExercises(
  exercises: readonly Exercise[],
  filters: ExerciseFilters = {},
  usage?: ExerciseUsage,
): Exercise[] {
  const out = exercises.filter((e) => matchesFilters(e, filters, usage)).sort(compareByUsage(usage))
  return filters.limit !== undefined ? out.slice(0, filters.limit) : out
}

export interface ExerciseSearch {
  /**
   * Exercises matching the text and filters, best first. Empty text returns
   * every exercise that passes the filters, most used and most popular first.
   */
  search(query: string, filters?: ExerciseFilters): Exercise[]
  readonly size: number
}

interface Doc {
  id: string
  name: string
  aliases: string
  muscles: string
  equipment: string
}

const tokenize = (text: string): string[] => nameTokens(text)

/**
 * Build a search index. Matching is forgiving: prefixes match as you type,
 * small typos are tolerated, plurals and word order do not matter, and
 * muscle or equipment words narrow the results ("cable chest").
 */
export function createExerciseSearch(exercises: readonly Exercise[], usage?: ExerciseUsage): ExerciseSearch {
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const index = new MiniSearch<Doc>({
    idField: 'id',
    fields: ['name', 'aliases', 'muscles', 'equipment'],
    tokenize,
    processTerm: (term) => normalizeToken(term),
    searchOptions: {
      prefix: true,
      fuzzy: (term) => (term.length > 4 ? 0.2 : false),
      combineWith: 'AND',
      boost: { name: 4, aliases: 2.5, muscles: 1, equipment: 1 },
      tokenize,
      processTerm: (term) => normalizeToken(term),
    },
  })
  index.addAll(
    exercises.map((e) => ({
      id: e.id,
      name: e.name,
      aliases: (e.aliases ?? []).join(' | '),
      muscles: [
        ...e.primary.map((m) => `${MUSCLES[m].name} ${MUSCLE_GROUPS[MUSCLES[m].group].name}`),
        ...e.secondary.map((m) => MUSCLES[m].name),
      ].join(' '),
      equipment: EQUIPMENT[e.equipment].name,
    })),
  )

  return {
    size: exercises.length,
    search(query: string, filters: ExerciseFilters = {}): Exercise[] {
      const text = query.trim()
      if (nameTokens(text).length === 0) return filterExercises(exercises, filters, usage)

      const hits = index.search(text, {
        boostDocument: (id) => {
          const exercise = byId.get(id as string)
          const used = usage?.get(id as string)?.useCount ?? 0
          // Popularity breaks ties between equally good text matches. Anything the
          // user has actually logged counts for much more: it is what they mean.
          return 1 + (exercise?.popularity ?? 0) / 250 + (used > 0 ? 1 + Math.min(used, 20) / 20 : 0)
        },
      })
      const out: Exercise[] = []
      for (const hit of hits) {
        const exercise = byId.get(hit.id as string)
        if (exercise && matchesFilters(exercise, filters, usage)) out.push(exercise)
        if (filters.limit !== undefined && out.length >= filters.limit) break
      }
      return out
    },
  }
}
