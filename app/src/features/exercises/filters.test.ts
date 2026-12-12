import { describe, expect, it } from 'vitest'
import type { Exercise, ExerciseMeta } from '@/data/types'
import { makeExercise } from '@/test/factories'
import {
  frequentlyUsed,
  hasFilters,
  libraryItems,
  NO_FILTERS,
  pickerItems,
  recentlyUsed,
  toExerciseFilters,
  toggleIn,
  type ExerciseListItem,
} from './filters'

const exercises: Exercise[] = ['Bench Press', 'Arnold Press', 'Curl', 'Deadlift', 'Squat', '90/90 Stretch'].map((name) =>
  makeExercise({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name }),
)
const usage = new Map<string, Pick<ExerciseMeta, 'lastUsedAt' | 'useCount'>>([
  ['bench-press', { lastUsedAt: 300, useCount: 12 }],
  ['squat', { lastUsedAt: 200, useCount: 30 }],
  ['curl', { lastUsedAt: 100, useCount: 1 }],
])

/** Headers as `# Label (count)` and exercises by id. */
const read = (items: readonly ExerciseListItem[]): string[] =>
  items.map((item) => (item.kind === 'header' ? `# ${item.label}${item.count !== undefined ? ` (${item.count})` : ''}` : item.exercise.id))

describe('filter state', () => {
  it('knows when a filter is set', () => {
    expect(hasFilters(NO_FILTERS)).toBe(false)
    expect(hasFilters({ ...NO_FILTERS, groups: ['chest'] })).toBe(true)
    expect(hasFilters({ ...NO_FILTERS, custom: true })).toBe(true)
  })

  it('maps to the library search filters, leaving unset ones out', () => {
    expect(toExerciseFilters(NO_FILTERS)).toEqual({})
    expect(toExerciseFilters({ groups: ['legs'], equipment: ['barbell', 'smith'], favorites: true, custom: false })).toEqual({
      groups: ['legs'],
      equipment: ['barbell', 'smith'],
      favoritesOnly: true,
    })
  })

  it('toggles a value in a list', () => {
    expect(toggleIn(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggleIn(['a', 'b'], 'a')).toEqual(['b'])
  })
})

describe('usage sections', () => {
  it('orders by recency and leaves out what was never used', () => {
    expect(recentlyUsed(exercises, usage).map((exercise) => exercise.id)).toEqual(['bench-press', 'squat', 'curl'])
    expect(recentlyUsed(exercises, usage, 2)).toHaveLength(2)
  })

  it('orders by use and needs two sessions', () => {
    expect(frequentlyUsed(exercises, usage).map((exercise) => exercise.id)).toEqual(['squat', 'bench-press'])
  })
})

describe('pickerItems', () => {
  it('opens with recent, then frequent without repeats, then everything', () => {
    const many = new Map(usage)
    for (const id of ['arnold-press', 'deadlift', '90-90-stretch']) many.set(id, { lastUsedAt: 50, useCount: 4 })
    many.set('curl', { lastUsedAt: 1, useCount: 9 })
    // Recent holds five; curl is the sixth by recency, so it is the one left for Frequent.
    expect(read(pickerItems(exercises, many, { browsing: true }))).toEqual([
      '# Recent',
      'bench-press',
      'squat',
      'arnold-press',
      'deadlift',
      '90-90-stretch',
      '# Frequent',
      'curl',
      '# All exercises (6)',
      ...exercises.map((exercise) => exercise.id),
    ])
  })

  it('leaves the sections out when nothing has been used', () => {
    expect(read(pickerItems(exercises.slice(0, 2), new Map(), { browsing: true }))).toEqual(['# All exercises (2)', 'bench-press', 'arnold-press'])
  })

  it('shows the results alone while searching or filtering', () => {
    expect(read(pickerItems(exercises.slice(0, 2), usage, { browsing: false }))).toEqual(['# Results (2)', 'bench-press', 'arnold-press'])
    expect(read(pickerItems(exercises.slice(0, 1), usage, { browsing: false }))[0]).toBe('# Result (1)')
  })

  it('gives every row a distinct key', () => {
    const keys = pickerItems(exercises, usage, { browsing: true }).map((item) => item.key)
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('libraryItems', () => {
  it('keeps the search order for popular', () => {
    expect(read(libraryItems(exercises, usage, 'popular'))).toEqual(exercises.map((exercise) => exercise.id))
  })

  it('sorts alphabetically under letter headers, digits under #', () => {
    expect(read(libraryItems(exercises, usage, 'az'))).toEqual([
      '# #',
      '90-90-stretch',
      '# A',
      'arnold-press',
      '# B',
      'bench-press',
      '# C',
      'curl',
      '# D',
      'deadlift',
      '# S',
      'squat',
    ])
  })

  it('lists used exercises by recency, then the rest', () => {
    expect(read(libraryItems(exercises, usage, 'recent'))).toEqual([
      '# Recently used (3)',
      'bench-press',
      'squat',
      'curl',
      '# Not used yet (3)',
      'arnold-press',
      'deadlift',
      '90-90-stretch',
    ])
    expect(read(libraryItems(exercises.slice(0, 2), new Map(), 'recent'))).toEqual(['# Exercises (2)', 'bench-press', 'arnold-press'])
  })
})
