import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/data/db'
import {
  EQUIPMENT_IDS,
  EXERCISE_CATEGORIES,
  MUSCLE_IDS,
  TRACKING_TYPES,
  type Exercise,
} from '@/data/types'
import { resetDb, waitUntil } from '@/test/db'
import { makeExercise } from '@/test/factories'
import {
  createExerciseSearch,
  createNameMatcher,
  ensureLibrary,
  exerciseName,
  filterExercises,
  getExercise,
  getLibrarySnapshot,
  loadExercises,
  matchExerciseByName,
  matchesFilters,
  nameTokens,
  peekExercise,
  searchExercises,
  sortedNameKey,
  squashedNameKey,
  useExercise,
  useExerciseMap,
  useExercises,
  useExerciseSearch,
  useLibraryReady,
} from './index'
import { singular } from './names'
import { STAPLE_EXERCISES } from './staples'
import { __setBuiltInForTests } from './store'

const fixtures: Exercise[] = [
  makeExercise({ id: 'barbell-bench-press', name: 'Bench Press (Barbell)', aliases: ['Barbell Bench Press', 'Flat Bench Press', 'Bench Press'], equipment: 'barbell', primary: ['chest'], secondary: ['triceps', 'front_delts'], popularity: 100 }),
  makeExercise({ id: 'dumbbell-bench-press', name: 'Bench Press (Dumbbell)', aliases: ['Dumbbell Bench Press', 'Dumbbell Press'], equipment: 'dumbbell', primary: ['chest'], secondary: ['triceps'], popularity: 92 }),
  makeExercise({ id: 'barbell-incline-bench-press', name: 'Incline Bench Press (Barbell)', aliases: ['Incline Bench'], equipment: 'barbell', primary: ['chest'], secondary: ['front_delts'], popularity: 88 }),
  makeExercise({ id: 'barbell-squat', name: 'Squat (Barbell)', aliases: ['Back Squat', 'Barbell Squat', 'Squat'], equipment: 'barbell', primary: ['quads', 'glutes'], secondary: ['hamstrings'], popularity: 100 }),
  makeExercise({ id: 'pull-up', name: 'Pull Up', aliases: ['Pullup', 'Pull Up (Weighted)', 'Weighted Pull Up'], equipment: 'bodyweight', tracking: 'weighted_bodyweight', primary: ['lats'], secondary: ['biceps'], popularity: 96 }),
  makeExercise({ id: 'barbell-hip-thrust', name: 'Hip Thrust (Barbell)', aliases: ['Barbell Hip Thrust'], equipment: 'barbell', primary: ['glutes'], secondary: ['hamstrings'], popularity: 90 }),
  makeExercise({ id: 'machine-hip-thrust', name: 'Hip Thrust (Machine)', aliases: [], equipment: 'machine', primary: ['glutes'], secondary: [], popularity: 50 }),
  makeExercise({ id: 'plank', name: 'Plank', aliases: ['Front Plank'], equipment: 'bodyweight', tracking: 'duration', category: 'core', primary: ['abs'], secondary: ['obliques'], popularity: 90 }),
  makeExercise({ id: 'dumbbell-bicep-curl', name: 'Bicep Curl (Dumbbell)', aliases: ['Dumbbell Curl', 'Biceps Curl (Dumbbell)'], equipment: 'dumbbell', primary: ['biceps'], secondary: ['forearms'], popularity: 92 }),
  makeExercise({ id: 'ez-bar-skullcrusher', name: 'Skullcrusher (EZ Bar)', aliases: ['Skull Crusher', 'Lying Triceps Extension'], equipment: 'ez_bar', primary: ['triceps'], secondary: [], popularity: 82 }),
  makeExercise({ id: 'cable-lat-pulldown', name: 'Lat Pulldown (Cable)', aliases: ['Lat Pulldown', 'Lat Pull Down'], equipment: 'cable', primary: ['lats'], secondary: ['biceps'], popularity: 96 }),
  makeExercise({ id: 'old-move', name: 'Old Move', aliases: [], equipment: 'other', primary: ['neck'], secondary: [], popularity: 1, archived: true }),
]

describe('name normalisation', () => {
  it('makes words singular', () => {
    expect(singular('curls')).toBe('curl')
    expect(singular('presses')).toBe('press')
    expect(singular('crunches')).toBe('crunch')
    expect(singular('press')).toBe('press')
    expect(singular('dips')).toBe('dip')
    expect(singular('ups')).toBe('ups')
    expect(singular('triceps')).toBe('tricep')
    expect(singular('gluteus')).toBe('gluteus')
  })

  it('tokenises names', () => {
    expect(nameTokens('Bench Press (Barbell)')).toEqual(['bench', 'press', 'barbell'])
    expect(nameTokens('DB Flyes')).toEqual(['dumbbell', 'fly'])
    expect(nameTokens('Pull-Ups')).toEqual(['pull', 'ups'])
    expect(nameTokens('  The  Élan & Calves ')).toEqual(['elan', 'and', 'calf'])
    expect(nameTokens('!!!')).toEqual([])
  })

  it('builds order- and spacing-independent keys', () => {
    expect(sortedNameKey('Bench Press (Barbell)')).toBe(sortedNameKey('barbell bench press'))
    expect(squashedNameKey('Push Up')).toBe(squashedNameKey('Pushup'))
    expect(squashedNameKey('Skull Crusher')).toBe(squashedNameKey('Skullcrusher'))
  })
})

describe('createNameMatcher', () => {
  const matcher = createNameMatcher(fixtures.filter((e) => !e.archived))
  const id = (name: string): string | undefined => matcher.match(name)?.id

  it('matches names and aliases exactly', () => {
    expect(id('Bench Press (Barbell)')).toBe('barbell-bench-press')
    expect(id('Flat Bench Press')).toBe('barbell-bench-press')
    expect(id('Back Squat')).toBe('barbell-squat')
    expect(id('Lat Pull Down')).toBe('cable-lat-pulldown')
  })

  it('ignores case, punctuation, word order, plurals and spacing', () => {
    expect(id('barbell bench press')).toBe('barbell-bench-press')
    expect(id('BENCH PRESS - BARBELL')).toBe('barbell-bench-press')
    expect(id('Press, Bench (barbell)')).toBe('barbell-bench-press')
    expect(id('Bicep Curls (Dumbbell)')).toBe('dumbbell-bicep-curl')
    expect(id('Dumbbell Biceps Curl')).toBe('dumbbell-bicep-curl')
    expect(id('Pullup')).toBe('pull-up')
    expect(id('Pull-Up')).toBe('pull-up')
    expect(id('Skullcrusher')).toBe('ez-bar-skullcrusher')
    expect(id('Lat Pulldowns')).toBe('cable-lat-pulldown')
  })

  it('expands common abbreviations', () => {
    expect(id('BB Bench Press')).toBe('barbell-bench-press')
    expect(id('DB Bench Press')).toBe('dumbbell-bench-press')
    expect(id('DB Curl')).toBe('dumbbell-bicep-curl')
  })

  it('prefers a real name over another exercise\'s alias, then popularity', () => {
    const clash = createNameMatcher([
      makeExercise({ id: 'a', name: 'Row', aliases: [], popularity: 10 }),
      makeExercise({ id: 'b', name: 'Seated Row', aliases: ['Row'], popularity: 99 }),
    ])
    expect(clash.match('Row')?.id).toBe('a')
    const tie = createNameMatcher([
      makeExercise({ id: 'low', name: 'Curl A', aliases: ['Curl'], popularity: 10 }),
      makeExercise({ id: 'high', name: 'Curl B', aliases: ['Curl'], popularity: 80 }),
    ])
    expect(tie.match('Curl')?.id).toBe('high')
  })

  it('falls back to the movement when no equipment is named', () => {
    // Both hip thrusts share the movement words; the more popular one wins.
    expect(id('Hip Thrust')).toBe('barbell-hip-thrust')
    expect(id('Hip Thrusts')).toBe('barbell-hip-thrust')
    expect(id('Incline Bench Press')).toBe('barbell-incline-bench-press')
  })

  it('requires named equipment to agree', () => {
    expect(id('Hip Thrust (Machine)')).toBe('machine-hip-thrust')
    expect(id('Plank (Bodyweight)')).toBe('plank')
    expect(id('Pull Up (Bodyweight)')).toBe('pull-up')
    expect(id('Hip Thrust (Cable)')).toBeUndefined()
    expect(id('Squat (Dumbbell)')).toBeUndefined()
    expect(id('Plank (Barbell)')).toBeUndefined()
  })

  it('returns nothing for unknown or empty names', () => {
    expect(id('Zercher Carry')).toBeUndefined()
    expect(id('')).toBeUndefined()
    expect(id('(Barbell)')).toBeUndefined()
    expect(id('Old Move')).toBeUndefined()
  })
})

describe('filters', () => {
  it('hides archived exercises unless asked', () => {
    expect(filterExercises(fixtures).some((e) => e.id === 'old-move')).toBe(false)
    expect(filterExercises(fixtures, { includeArchived: true }).some((e) => e.id === 'old-move')).toBe(true)
  })

  it('filters by muscle, group, equipment, category and tracking', () => {
    const ids = (f: Parameters<typeof filterExercises>[1]): string[] => filterExercises(fixtures, f).map((e) => e.id).sort()
    expect(ids({ muscles: ['glutes'] })).toEqual(['barbell-hip-thrust', 'barbell-squat', 'machine-hip-thrust'])
    expect(ids({ muscles: ['hamstrings'] })).toEqual([])
    expect(ids({ muscles: ['hamstrings'], includeSecondary: true })).toEqual(['barbell-hip-thrust', 'barbell-squat'])
    expect(ids({ groups: ['arms'] })).toEqual(['dumbbell-bicep-curl', 'ez-bar-skullcrusher'])
    expect(ids({ groups: ['arms'], includeSecondary: true })).toContain('pull-up')
    expect(ids({ equipment: ['dumbbell'] })).toEqual(['dumbbell-bench-press', 'dumbbell-bicep-curl'])
    expect(ids({ equipment: ['barbell'], muscles: ['chest'] })).toEqual(['barbell-bench-press', 'barbell-incline-bench-press'])
    expect(ids({ categories: ['core'] })).toEqual(['plank'])
    expect(ids({ tracking: ['duration', 'weighted_bodyweight'] })).toEqual(['plank', 'pull-up'])
    expect(ids({ ids: ['plank', 'pull-up'] })).toEqual(['plank', 'pull-up'])
    expect(ids({ ids: new Set(['plank']) })).toEqual(['plank'])
    expect(ids({ customOnly: true })).toEqual([])
    expect(filterExercises(fixtures, { limit: 3 })).toHaveLength(3)
  })

  it('uses meta for favourites, hidden exercises and ordering', () => {
    const usage = new Map([
      ['plank', { favorite: true, useCount: 3 }],
      ['pull-up', { hidden: true }],
      ['dumbbell-bicep-curl', { useCount: 9 }],
    ])
    expect(filterExercises(fixtures, { favoritesOnly: true }, usage).map((e) => e.id)).toEqual(['plank'])
    expect(filterExercises(fixtures, {}, usage).some((e) => e.id === 'pull-up')).toBe(false)
    expect(filterExercises(fixtures, { includeHidden: true }, usage).some((e) => e.id === 'pull-up')).toBe(true)
    // Most used first, then most popular, then A-Z.
    expect(filterExercises(fixtures, {}, usage).slice(0, 4).map((e) => e.id)).toEqual([
      'dumbbell-bicep-curl',
      'plank',
      'barbell-bench-press',
      'barbell-squat',
    ])
    expect(matchesFilters(fixtures[0]!, { favoritesOnly: true })).toBe(false)
  })
})

describe('createExerciseSearch', () => {
  const engine = createExerciseSearch(fixtures)
  const ids = (q: string, f?: Parameters<typeof engine.search>[1]): string[] => engine.search(q, f).map((e) => e.id)

  it('returns everything, most popular first, for empty text', () => {
    const all = ids('')
    expect(all).toHaveLength(fixtures.length - 1)
    expect(all.slice(0, 2).sort()).toEqual(['barbell-bench-press', 'barbell-squat'])
    expect(ids('   ')).toEqual(all)
    expect(engine.size).toBe(fixtures.length)
  })

  it('finds by name, with the best match first', () => {
    expect(ids('bench')[0]).toBe('barbell-bench-press')
    expect(ids('bench').sort()).toEqual(['barbell-bench-press', 'barbell-incline-bench-press', 'dumbbell-bench-press'])
    expect(ids('squat')).toEqual(['barbell-squat'])
  })

  it('matches as you type', () => {
    expect(ids('ben')).toContain('barbell-bench-press')
    expect(ids('skull')).toEqual(['ez-bar-skullcrusher'])
    expect(ids('pulld')[0]).toBe('cable-lat-pulldown')
  })

  it('finds by alias, plural and abbreviation', () => {
    expect(ids('back squat')).toEqual(['barbell-squat'])
    expect(ids('curls')).toEqual(['dumbbell-bicep-curl'])
    expect(ids('db press')).toEqual(['dumbbell-bench-press'])
  })

  it('needs every word to match, across fields', () => {
    expect(ids('incline bench')).toEqual(['barbell-incline-bench-press'])
    expect(ids('dumbbell chest')).toEqual(['dumbbell-bench-press'])
    expect(ids('bench squat')).toEqual([])
  })

  it('finds by muscle and equipment words', () => {
    expect(ids('glutes').sort()).toEqual(['barbell-hip-thrust', 'barbell-squat', 'machine-hip-thrust'])
    expect(ids('cable')).toEqual(['cable-lat-pulldown'])
    expect(ids('legs').sort()).toEqual(['barbell-hip-thrust', 'barbell-squat', 'machine-hip-thrust'])
  })

  it('tolerates a small typo in longer words', () => {
    expect(ids('bemch')).toContain('barbell-bench-press')
    expect(ids('thrist').sort()).toEqual(['barbell-hip-thrust', 'machine-hip-thrust'])
    expect(ids('plonk')).toEqual(['plank'])
    // Words of four letters or fewer must match exactly or as a prefix.
    expect(ids('plnk')).toEqual([])
    expect(ids('plan')).toEqual(['plank'])
  })

  it('applies filters and limits to search results', () => {
    expect(ids('bench', { equipment: ['dumbbell'] })).toEqual(['dumbbell-bench-press'])
    expect(ids('bench', { limit: 1 })).toEqual(['barbell-bench-press'])
    expect(ids('old')).toEqual([])
    expect(ids('old', { includeArchived: true })).toEqual(['old-move'])
  })

  it('lifts frequently used exercises', () => {
    const used = createExerciseSearch(fixtures, new Map([['machine-hip-thrust', { useCount: 20 }]]))
    expect(used.search('hip thrust')[0]?.id).toBe('machine-hip-thrust')
    expect(engine.search('hip thrust')[0]?.id).toBe('barbell-hip-thrust')
  })
})

describe('staple list', () => {
  it('has about forty valid, unique exercises', () => {
    expect(STAPLE_EXERCISES.length).toBeGreaterThanOrEqual(38)
    expect(STAPLE_EXERCISES.length).toBeLessThanOrEqual(50)
    expect(new Set(STAPLE_EXERCISES.map((e) => e.id)).size).toBe(STAPLE_EXERCISES.length)
    expect(new Set(STAPLE_EXERCISES.map((e) => e.name)).size).toBe(STAPLE_EXERCISES.length)
    for (const e of STAPLE_EXERCISES) {
      expect(e.id, e.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      expect(EQUIPMENT_IDS, e.id).toContain(e.equipment)
      expect(EXERCISE_CATEGORIES, e.id).toContain(e.category)
      expect(TRACKING_TYPES, e.id).toContain(e.tracking)
      expect(e.primary.length, e.id).toBeGreaterThanOrEqual(1)
      expect(e.primary.length, e.id).toBeLessThanOrEqual(2)
      for (const m of [...e.primary, ...e.secondary]) expect(MUSCLE_IDS, e.id).toContain(m)
      expect(e.primary.some((m) => e.secondary.includes(m)), e.id).toBe(false)
      expect(e.instructions.length, e.id).toBeGreaterThanOrEqual(3)
    }
  })

  it('resolves the names other apps use', () => {
    const matcher = createNameMatcher(STAPLE_EXERCISES)
    const cases: [string, string][] = [
      ['Bench Press (Barbell)', 'barbell-bench-press'],
      ['Squat (Barbell)', 'barbell-squat'],
      ['Deadlift (Barbell)', 'barbell-deadlift'],
      ['Overhead Press (Barbell)', 'barbell-overhead-press'],
      ['Lat Pulldown (Cable)', 'cable-lat-pulldown'],
      ['Pull Up', 'pull-up'],
      ['Pull Up (Weighted)', 'pull-up'],
      ['Incline Bench Press (Dumbbell)', 'dumbbell-incline-bench-press'],
      ['Romanian Deadlift (Barbell)', 'barbell-romanian-deadlift'],
      ['Leg Press', 'machine-leg-press'],
      ['Triceps Pushdown', 'cable-triceps-pushdown'],
      ['Lateral Raise (Dumbbell)', 'dumbbell-lateral-raise'],
      ['Plank', 'plank'],
    ]
    for (const [name, id] of cases) expect(matcher.match(name)?.id, name).toBe(id)
  })
})

describe('library store and hooks', () => {
  beforeEach(async () => {
    await resetDb()
    __setBuiltInForTests(fixtures)
  })
  afterEach(() => __setBuiltInForTests())

  it('is empty until loaded', () => {
    expect(getLibrarySnapshot().ready).toBe(false)
    expect(peekExercise('plank')).toBeUndefined()
    expect(searchExercises('plank')).toEqual([])
    expect(exerciseName('plank')).toBe('Unknown exercise')
  })

  it('loads built-in exercises and answers look-ups', async () => {
    await ensureLibrary()
    expect(getLibrarySnapshot().ready).toBe(true)
    expect(peekExercise('plank')?.name).toBe('Plank')
    expect(exerciseName('plank')).toBe('Plank')
    expect(exerciseName('nope')).toBe('Unknown exercise')
    expect((await getExercise('barbell-squat'))?.name).toBe('Squat (Barbell)')
    expect(await getExercise('nope')).toBeUndefined()
    expect((await loadExercises()).length).toBe(fixtures.length)
    expect(searchExercises('squat').map((e) => e.id)).toEqual(['barbell-squat'])
    expect(matchExerciseByName('Barbell Bench Press')?.id).toBe('barbell-bench-press')
  })

  it('getExercise loads the library on demand', async () => {
    expect((await getExercise('plank'))?.id).toBe('plank')
  })

  it('merges custom exercises and follows database changes', async () => {
    await db.exercises.put(makeExercise({ id: 'custom_1', name: 'Zercher Carry', isCustom: true, equipment: 'barbell', primary: ['abs'], secondary: [] }))
    await ensureLibrary()
    expect(peekExercise('custom_1')?.isCustom).toBe(true)
    expect(matchExerciseByName('Zercher Carry')?.id).toBe('custom_1')
    expect(searchExercises('zercher').map((e) => e.id)).toEqual(['custom_1'])
    expect(searchExercises('', { customOnly: true }).map((e) => e.id)).toEqual(['custom_1'])

    await db.exercises.put(makeExercise({ id: 'custom_2', name: 'Sled Drag', isCustom: true, primary: ['quads'], secondary: [] }))
    await waitUntil(() => peekExercise('custom_2'))
    expect(searchExercises('sled').map((e) => e.id)).toEqual(['custom_2'])

    await db.exercises.delete('custom_1')
    await waitUntil(() => !peekExercise('custom_1'))
    expect(matchExerciseByName('Zercher Carry')).toBeUndefined()
  })

  it('lets a stored row replace a built-in exercise', async () => {
    await db.exercises.put({ ...fixtures[7]!, name: 'Plank (my way)', isCustom: false })
    await ensureLibrary()
    expect(peekExercise('plank')?.name).toBe('Plank (my way)')
    expect(getLibrarySnapshot().all.filter((e) => e.id === 'plank')).toHaveLength(1)
  })

  it('follows exercise meta', async () => {
    await ensureLibrary()
    await db.exerciseMeta.put({ exerciseId: 'plank', favorite: true, useCount: 4 })
    await waitUntil(() => getLibrarySnapshot().meta.get('plank'))
    expect(searchExercises('', { favoritesOnly: true }).map((e) => e.id)).toEqual(['plank'])
    await db.exerciseMeta.put({ exerciseId: 'plank', hidden: true })
    await waitUntil(() => getLibrarySnapshot().meta.get('plank')?.hidden)
    expect(searchExercises('plank')).toEqual([])
    expect(searchExercises('plank', { includeHidden: true }).map((e) => e.id)).toEqual(['plank'])
  })

  it('serves hooks', async () => {
    const ready = renderHook(() => useLibraryReady())
    const list = renderHook(() => useExercises({ equipment: ['barbell'] }))
    const one = renderHook(({ id }: { id?: string }) => useExercise(id), {
      initialProps: { id: 'pull-up' } as { id?: string },
    })
    const map = renderHook(() => useExerciseMap())
    const search = renderHook(({ q }: { q: string }) => useExerciseSearch(q, { limit: 5 }), { initialProps: { q: 'bench' } })

    expect(list.result.current).toBeUndefined()
    expect(search.result.current).toBeUndefined()
    await waitFor(() => expect(ready.result.current).toBe(true))

    expect(list.result.current?.map((e) => e.id).sort()).toEqual([
      'barbell-bench-press',
      'barbell-hip-thrust',
      'barbell-incline-bench-press',
      'barbell-squat',
    ])
    expect(one.result.current?.name).toBe('Pull Up')
    expect(map.result.current.get('plank')?.name).toBe('Plank')
    expect(search.result.current?.[0]?.id).toBe('barbell-bench-press')

    search.rerender({ q: 'squat' })
    expect(search.result.current?.map((e) => e.id)).toEqual(['barbell-squat'])
    one.rerender({ id: undefined })
    expect(one.result.current).toBeUndefined()

    // The same filters on a re-render give back the same array.
    const before = list.result.current
    list.rerender()
    expect(list.result.current).toBe(before)

    await act(async () => {
      await db.exercises.put(makeExercise({ id: 'custom_9', name: 'Barbell Thing', isCustom: true, equipment: 'barbell', primary: ['traps'], secondary: [] }))
    })
    await waitFor(() => expect(list.result.current?.some((e) => e.id === 'custom_9')).toBe(true))
  })
})

describe('built-in library (generated file or staples, whichever is present)', () => {
  afterEach(() => __setBuiltInForTests())

  it('loads valid exercises with unique slug ids', async () => {
    __setBuiltInForTests()
    await resetDb()
    const exercises = await loadExercises()
    expect(['generated', 'staples']).toContain(getLibrarySnapshot().source)
    expect(exercises.length).toBeGreaterThanOrEqual(38)
    expect(new Set(exercises.map((e) => e.id)).size).toBe(exercises.length)
    for (const e of exercises) {
      expect(e.id, e.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      expect(e.name.length, e.id).toBeGreaterThan(0)
      expect(EQUIPMENT_IDS, e.id).toContain(e.equipment)
      expect(EXERCISE_CATEGORIES, e.id).toContain(e.category)
      expect(TRACKING_TYPES, e.id).toContain(e.tracking)
      expect(Array.isArray(e.instructions), e.id).toBe(true)
      for (const m of [...e.primary, ...e.secondary]) expect(MUSCLE_IDS, e.id).toContain(m)
    }
    // The staple ids resolve in whichever list is loaded, so routines and demo data carry over.
    for (const id of ['barbell-bench-press', 'barbell-squat', 'barbell-deadlift', 'barbell-overhead-press', 'pull-up']) {
      expect(peekExercise(id), id).toBeDefined()
    }
  })
})
