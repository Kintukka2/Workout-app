/**
 * In-memory exercise library: the built-in exercises (the generated
 * `exercises.json` when it exists, otherwise the staple list), merged with the
 * user's custom exercises and per-exercise meta from the database.
 *
 * The built-in list is loaded lazily on first use and kept for the life of the
 * page. Custom exercises and meta are kept current by Dexie live queries, so
 * the snapshot always reflects the database.
 */
import { liveQuery } from 'dexie'
import { db } from '../db'
import type { Exercise, ExerciseMeta } from '../types'
import { createNameMatcher, type NameMatcher } from './names'
import { compareByName, createExerciseSearch, type ExerciseSearch } from './search'

export interface LibrarySnapshot {
  /** False until the built-in list and the first database read have arrived. */
  ready: boolean
  /** Increases on every change; handy as a memo key. */
  version: number
  /** Built-in and custom exercises, A-Z, archived ones included. A custom row with a built-in's id replaces it. */
  all: readonly Exercise[]
  byId: ReadonlyMap<string, Exercise>
  meta: ReadonlyMap<string, ExerciseMeta>
  /** Which source the built-in list came from. */
  source: 'generated' | 'staples' | 'none'
}

const EMPTY: LibrarySnapshot = {
  ready: false,
  version: 0,
  all: [],
  byId: new Map(),
  meta: new Map(),
  source: 'none',
}

let snapshot: LibrarySnapshot = EMPTY
let builtIn: readonly Exercise[] = []
let custom: readonly Exercise[] = []
let meta: ReadonlyMap<string, ExerciseMeta> = new Map()
let source: LibrarySnapshot['source'] = 'none'
let builtInLoaded = false
let dbLoaded = false

const listeners = new Set<() => void>()

function rebuild(): void {
  const byId = new Map<string, Exercise>()
  for (const exercise of builtIn) byId.set(exercise.id, exercise)
  for (const exercise of custom) byId.set(exercise.id, { ...exercise, isCustom: exercise.isCustom ?? true })
  snapshot = {
    ready: builtInLoaded && dbLoaded,
    version: snapshot.version + 1,
    all: [...byId.values()].sort(compareByName),
    byId,
    meta,
    source,
  }
  for (const listener of listeners) listener()
}

// `import.meta.glob` keeps the build working whether or not the generated file exists.
const generated = import.meta.glob<Exercise[]>('./exercises.json', { import: 'default' })

let mediaResolver: ((path: string) => string | undefined) | undefined

/**
 * Hand the library a function that turns a stored media path into the URL to
 * load it from. The preview build uses it to serve pictures out of one packed
 * file. Call it before the library is first loaded.
 */
export function setMediaResolver(resolver: (path: string) => string | undefined): void {
  mediaResolver = resolver
}

/**
 * Media paths are stored from the site root (`/media/ex/x.webp`). A build that
 * is served from a folder (`base: './'`) needs them relative to the page
 * instead, and a resolver, when one is set, decides outright.
 */
function withBase(exercises: Exercise[]): Exercise[] {
  const base = import.meta.env.BASE_URL
  if (!mediaResolver && (!base || base === '/')) return exercises
  const fix = (path: string) => mediaResolver?.(path) ?? (path.startsWith('/') && base && base !== '/' ? base + path.slice(1) : path)
  return exercises.map((exercise) => {
    const media = exercise.media
    if (!media) return exercise
    return {
      ...exercise,
      media: {
        ...media,
        ...(media.thumb ? { thumb: fix(media.thumb) } : {}),
        ...(media.anim ? { anim: fix(media.anim) } : {}),
        ...(media.frames ? { frames: media.frames.map(fix) } : {}),
      },
    }
  })
}

async function loadBuiltIn(): Promise<{ exercises: Exercise[]; source: LibrarySnapshot['source'] }> {
  const load = generated['./exercises.json']
  if (load) {
    try {
      const exercises = await load()
      if (Array.isArray(exercises) && exercises.length > 0) return { exercises: withBase(exercises), source: 'generated' }
    } catch {
      // Fall through to the staple list.
    }
  }
  const staples = await import('./staples')
  return { exercises: staples.STAPLE_EXERCISES, source: 'staples' }
}

let loading: Promise<void> | undefined
let unsubscribe: (() => void) | undefined

/**
 * Load the library if it is not loaded yet. Safe to call any number of times;
 * resolves once exercises can be looked up synchronously.
 */
export function ensureLibrary(): Promise<void> {
  loading ??= (async () => {
    const builtInPromise = builtInLoaded ? undefined : loadBuiltIn()
    try {
      const [customRows, metaRows] = await Promise.all([db.exercises.toArray(), db.exerciseMeta.toArray()])
      custom = customRows
      meta = new Map(metaRows.map((m) => [m.exerciseId, m]))
    } catch {
      // IndexedDB unavailable: the built-in list still works.
    }
    dbLoaded = true
    if (builtInPromise) {
      const loaded = await builtInPromise
      builtIn = loaded.exercises
      source = loaded.source
      builtInLoaded = true
    }
    rebuild()

    const customSub = liveQuery(() => db.exercises.toArray()).subscribe({
      next: (rows) => {
        custom = rows
        rebuild()
      },
      error: () => undefined,
    })
    const metaSub = liveQuery(() => db.exerciseMeta.toArray()).subscribe({
      next: (rows) => {
        meta = new Map(rows.map((m) => [m.exerciseId, m]))
        rebuild()
      },
      error: () => undefined,
    })
    unsubscribe = () => {
      customSub.unsubscribe()
      metaSub.unsubscribe()
    }
  })()
  return loading
}

/** The current state. Stable between changes, so it works with `useSyncExternalStore`. */
export function getLibrarySnapshot(): LibrarySnapshot {
  return snapshot
}

/** Subscribe to changes; starts loading on first subscription. Returns the unsubscribe function. */
export function subscribeLibrary(listener: () => void): () => void {
  listeners.add(listener)
  void ensureLibrary()
  return () => {
    listeners.delete(listener)
  }
}

const engines = new WeakMap<LibrarySnapshot, ExerciseSearch>()
const matchers = new WeakMap<LibrarySnapshot, NameMatcher>()

/** The search engine for a snapshot, built on first use and kept for as long as the snapshot lives. */
export function searchEngineFor(state: LibrarySnapshot): ExerciseSearch {
  let engine = engines.get(state)
  if (!engine) {
    engine = createExerciseSearch(state.all, state.meta)
    engines.set(state, engine)
  }
  return engine
}

/** The name matcher for a snapshot, built on first use. Archived exercises are not matched. */
export function nameMatcherFor(state: LibrarySnapshot): NameMatcher {
  let matcher = matchers.get(state)
  if (!matcher) {
    matcher = createNameMatcher(state.all.filter((e) => !e.archived))
    matchers.set(state, matcher)
  }
  return matcher
}

/** The search engine for the current snapshot. */
export function getSearchEngine(): ExerciseSearch {
  return searchEngineFor(snapshot)
}

/** The name matcher for the current snapshot. */
export function getNameMatcher(): NameMatcher {
  return nameMatcherFor(snapshot)
}

/**
 * Test hook: replace the built-in list (skipping the generated file) and
 * reset everything else. Pass nothing to return to the unloaded state.
 */
export function __setBuiltInForTests(exercises?: readonly Exercise[]): void {
  unsubscribe?.()
  unsubscribe = undefined
  loading = undefined
  custom = []
  meta = new Map()
  dbLoaded = false
  if (exercises) {
    builtIn = exercises
    source = 'staples'
    builtInLoaded = true
  } else {
    builtIn = []
    source = 'none'
    builtInLoaded = false
  }
  snapshot = { ...EMPTY, version: snapshot.version + 1 }
}
