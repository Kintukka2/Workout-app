import { describe, expect, it } from 'vitest'
import { buildImportPlan, parseHevyCsv, parseStrongCsv } from '@/data/io'
import { HEVY_METRIC, STRONG_CLASSIC, STRONG_NEW, STRONG_SEMICOLON } from '@/data/io/fixtures'
import type { Exercise } from '@/data/types'
import { makeExercise } from '@/test/factories'
import {
  decisionMatcher,
  looksLikeJson,
  nameRows,
  nameUsage,
  offerableRoutines,
  rememberedDecisions,
  splitDuplicates,
  strongStatesWeightUnit,
  summarizeImport,
  updateRemembered,
  workoutKey,
  type NameDecision,
} from './importModel'

const bench = makeExercise({ id: 'barbell-bench-press', name: 'Bench Press (Barbell)' })
const squat = makeExercise({ id: 'barbell-squat', name: 'Squat (Barbell)' })
const row = makeExercise({ id: 'barbell-row', name: 'Bent Over Row (Barbell)' })
const library = new Map<string, Exercise>([bench, squat, row].map((exercise) => [exercise.id, exercise]))
const byName = new Map([...library.values()].map((exercise) => [exercise.name, exercise]))
const auto = (name: string) => byName.get(name)
const byId = (id: string) => library.get(id)

let ids = 0
const planOptions = (match: (name: string) => Exercise | undefined) => ({
  match,
  now: 1,
  newId: () => `id${ids++}`,
  newCustomExerciseId: () => `custom_${ids++}`,
})

describe('file kind', () => {
  it('tells JSON from CSV', () => {
    expect(looksLikeJson('  {"app":"soma"}')).toBe(true)
    expect(looksLikeJson('﻿[1]')).toBe(true)
    expect(looksLikeJson(STRONG_CLASSIC)).toBe(false)
  })

  it('knows which Strong layouts state the weight unit', () => {
    expect(strongStatesWeightUnit(STRONG_CLASSIC)).toBe(false)
    expect(strongStatesWeightUnit(STRONG_SEMICOLON)).toBe(true)
    expect(strongStatesWeightUnit(STRONG_NEW)).toBe(true)
  })
})

describe('summarizeImport', () => {
  it('counts sessions, sets and names, and finds the date range', () => {
    const parsed = parseStrongCsv(STRONG_CLASSIC)
    const summary = summarizeImport(parsed)
    expect(summary.sessions).toBe(4)
    expect(summary.exercises).toBe(7)
    expect(summary.sets).toBe(parsed.workouts.reduce((sum, w) => sum + w.exercises.reduce((n, e) => n + e.sets.length, 0), 0))
    expect(new Date(summary.firstAt as number).getDate()).toBe(3)
    expect(new Date(summary.lastAt as number).getDate()).toBe(12)
  })

  it('reports the heaviest set, so a wrong unit is easy to spot', () => {
    const kg = summarizeImport(parseStrongCsv(STRONG_CLASSIC, { weightUnit: 'kg' }))
    expect(kg.heaviest).toEqual({ name: 'Squat (Barbell)', weightKg: 100, reps: 5 })
    const lb = summarizeImport(parseStrongCsv(STRONG_CLASSIC, { weightUnit: 'lb' }))
    expect(lb.heaviest?.weightKg).toBeCloseTo(45.36, 2)
  })

  it('handles a file with no usable rows', () => {
    const summary = summarizeImport({ source: 'strong', workouts: [], warnings: [], rows: 0 })
    expect(summary).toEqual({ sessions: 0, sets: 0, exercises: 0 })
  })
})

describe('nameUsage', () => {
  it('counts sets and sessions per name', () => {
    const usage = nameUsage(parseStrongCsv(STRONG_CLASSIC))
    expect(usage.get('Bench Press (Barbell)')).toMatchObject({ sets: 5, sessions: 2 })
    expect(usage.get('Running')).toMatchObject({ sets: 1, sessions: 1 })
  })

  it('counts an exercise that appears twice in one workout as one session', () => {
    const usage = nameUsage(parseHevyCsv(HEVY_METRIC))
    // Second Push Day: bench, sled push, bench again.
    expect(usage.get('Bench Press (Barbell)')?.sessions).toBe(2)
  })
})

describe('decisionMatcher', () => {
  it('uses the automatic match when nothing was decided', () => {
    const match = decisionMatcher(new Map(), auto, byId)
    expect(match('Bench Press (Barbell)')).toBe(bench)
    expect(match('Zercher Carry (Barbell)')).toBeUndefined()
  })

  it('maps a name to the chosen library exercise', () => {
    const decisions = new Map<string, NameDecision>([['Zercher Carry (Barbell)', { kind: 'library', exerciseId: 'barbell-row' }]])
    expect(decisionMatcher(decisions, auto, byId)('Zercher Carry (Barbell)')).toBe(row)
  })

  it('keeps a name custom even where the library matched', () => {
    const decisions = new Map<string, NameDecision>([['Bench Press (Barbell)', { kind: 'custom' }]])
    expect(decisionMatcher(decisions, auto, byId)('Bench Press (Barbell)')).toBeUndefined()
  })

  it('falls back to the automatic match when the chosen exercise is gone', () => {
    const decisions = new Map<string, NameDecision>([['Bench Press (Barbell)', { kind: 'library', exerciseId: 'deleted' }]])
    expect(decisionMatcher(decisions, auto, byId)('Bench Press (Barbell)')).toBe(bench)
  })
})

describe('nameRows', () => {
  it('splits names into custom and matched, most used first', () => {
    const parsed = parseStrongCsv(STRONG_CLASSIC)
    const decisions = new Map<string, NameDecision>([['Lat Pulldown (Cable)', { kind: 'library', exerciseId: 'barbell-row' }]])
    const plan = buildImportPlan(parsed, planOptions(decisionMatcher(decisions, auto, byId)))
    const rows = nameRows(plan, nameUsage(parsed), decisions)

    expect(rows.matched.map((r) => r.name)).toEqual(['Bench Press (Barbell)', 'Lat Pulldown (Cable)', 'Squat (Barbell)'])
    expect(rows.matched[1]).toMatchObject({ exerciseId: 'barbell-row', decided: true, sets: 3 })
    expect(rows.matched[0]?.decided).toBe(false)
    expect(rows.custom.map((r) => r.name).sort()).toEqual(['Plank', 'Pull Up', 'Running', 'Zercher Carry (Barbell)'])
    expect(rows.custom.every((r) => r.created)).toBe(true)
  })

  it('a custom decision moves a matched name to the custom list', () => {
    const parsed = parseStrongCsv(STRONG_CLASSIC)
    const decisions = new Map<string, NameDecision>([['Squat (Barbell)', { kind: 'custom' }]])
    const plan = buildImportPlan(parsed, planOptions(decisionMatcher(decisions, auto, byId)))
    const rows = nameRows(plan, nameUsage(parsed), decisions)
    expect(rows.custom.find((r) => r.name === 'Squat (Barbell)')).toMatchObject({ created: true, decided: true })
    expect(rows.matched.some((r) => r.name === 'Squat (Barbell)')).toBe(false)
  })
})

describe('duplicates', () => {
  it('uses the same identity as the importer: start time and name', () => {
    expect(workoutKey({ startedAt: 1700000000000, name: 'Upper A' })).toBe('1700000000000|Upper A')
  })

  it('separates workouts that are already stored', () => {
    const parsed = parseStrongCsv(STRONG_CLASSIC)
    const plan = buildImportPlan(parsed, planOptions(auto))
    const stored = new Set([workoutKey(plan.workouts[0] as { startedAt: number; name: string })])
    const { fresh, duplicates } = splitDuplicates(plan.workouts, stored)
    expect(duplicates).toHaveLength(1)
    expect(fresh).toHaveLength(3)
  })
})

describe('offerableRoutines', () => {
  const parsed = parseStrongCsv(STRONG_CLASSIC)
  const plan = buildImportPlan(parsed, planOptions(auto))
  const everyCustom = new Set(plan.customExercises.map((exercise) => exercise.id))

  it('offers one routine per named workout, not for generic names', () => {
    const offered = offerableRoutines(plan, { createdExerciseIds: everyCustom, existingRoutineNames: [] })
    expect(offered.map((r) => r.name).sort()).toEqual(['Lower A', 'Upper A'])
  })

  it('leaves out names that are taken, whatever the case', () => {
    const offered = offerableRoutines(plan, { createdExerciseIds: everyCustom, existingRoutineNames: ['upper a '] })
    expect(offered.map((r) => r.name)).toEqual(['Lower A'])
  })

  it('leaves out a routine whose custom exercise was not created', () => {
    // Lower A uses Zercher Carry and Running, which the library does not know.
    const offered = offerableRoutines(plan, { createdExerciseIds: new Set(), existingRoutineNames: [] })
    expect(offered.map((r) => r.name)).not.toContain('Lower A')
  })
})

describe('remembered mappings', () => {
  const names = ['Kang Squat', 'Bench Press (Barbell)', 'Zercher Carry (Barbell)']

  it('remembers what was mapped to the library and forgets the rest of the file', () => {
    const decisions = new Map<string, NameDecision>([
      ['Kang Squat', { kind: 'library', exerciseId: 'barbell-squat' }],
      ['Zercher Carry (Barbell)', { kind: 'custom' }],
    ])
    const before = { 'zercher carry (barbell)': 'barbell-row', 'from another file': 'barbell-bench-press' }
    expect(updateRemembered(before, names, decisions)).toEqual({
      'kang squat': 'barbell-squat',
      'from another file': 'barbell-bench-press',
    })
  })

  it('starts the next preview from the remembered mappings, whatever the spelling', () => {
    const decisions = rememberedDecisions([' kang squat ', 'Plank'], { 'kang squat': 'barbell-squat' }, (id) => library.has(id))
    expect([...decisions]).toEqual([[' kang squat ', { kind: 'library', exerciseId: 'barbell-squat' }]])
  })

  it('ignores a remembered exercise that no longer exists', () => {
    expect(rememberedDecisions(['Kang Squat'], { 'kang squat': 'deleted' }, (id) => library.has(id)).size).toBe(0)
  })
})
