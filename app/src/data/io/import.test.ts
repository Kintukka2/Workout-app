import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/data/db'
import { createNameMatcher } from '@/data/library/names'
import { STAPLE_EXERCISES } from '@/data/library/staples'
import { __setBuiltInForTests } from '@/data/library/store'
import { recordsRepo, routinesRepo, workoutsRepo } from '@/data/repos'
import type { Workout } from '@/data/types'
import { kgToLb, lbToKg } from '@/domain/units'
import { resetDb } from '@/test/db'
import { at, makeSet, makeWorkout, makeWorkoutExercise, resetFactoryIds } from '@/test/factories'
import { parseCsvTable, toNumber, weightUnitFrom, distanceUnitFrom } from './csv'
import { HEVY_IMPERIAL, HEVY_METRIC, STRONG_CLASSIC, STRONG_NEW, STRONG_SEMICOLON } from './fixtures'
import {
  buildImportPlan,
  commitImportPlan,
  detectCsvFormat,
  exportWorkoutsCsv,
  formatCsvDateTime,
  importWorkoutsCsv,
  inferCustomExercise,
  parseDateTime,
  parseDuration,
  parseHevyCsv,
  parseStrongCsv,
  parseWorkoutsCsv,
  planWorkoutsImport,
  workoutsToCsv,
} from './index'

const matcher = createNameMatcher(STAPLE_EXERCISES)
let counter = 0
const planOptions = () => ({
  match: (name: string) => matcher.match(name),
  now: 1000,
  newId: () => `id${++counter}`,
  newCustomExerciseId: () => `custom_${++counter}`,
})

beforeEach(async () => {
  counter = 0
  resetFactoryIds()
  await resetDb()
  __setBuiltInForTests(STAPLE_EXERCISES)
})
afterAll(() => __setBuiltInForTests())

describe('csv helpers', () => {
  it('reads numbers with a decimal point or comma', () => {
    expect(toNumber('80.5')).toBe(80.5)
    expect(toNumber('22,5')).toBe(22.5)
    expect(toNumber('1,234.5')).toBe(1234.5)
    expect(toNumber(' 7 ')).toBe(7)
    expect(toNumber('')).toBeUndefined()
    expect(toNumber(undefined)).toBeUndefined()
    expect(toNumber('abc')).toBeUndefined()
  })

  it('reads dates as local time', () => {
    expect(parseDateTime('2025-03-03 18:02:11')).toBe(new Date(2025, 2, 3, 18, 2, 11).getTime())
    expect(parseDateTime('2025-03-03T18:02')).toBe(new Date(2025, 2, 3, 18, 2).getTime())
    expect(parseDateTime('2025-03-03')).toBe(new Date(2025, 2, 3, 12).getTime())
    expect(parseDateTime('17 Jan 2025, 18:30')).toBe(new Date(2025, 0, 17, 18, 30).getTime())
    expect(parseDateTime('3 February 2025 7:05')).toBe(new Date(2025, 1, 3, 7, 5).getTime())
    expect(parseDateTime('2025-03-03T18:02:11Z')).toBe(Date.UTC(2025, 2, 3, 18, 2, 11))
    expect(parseDateTime('2025-03-03 18:02:11+02:00')).toBe(Date.UTC(2025, 2, 3, 16, 2, 11))
    expect(parseDateTime('2025-13-40 10:00:00')).toBeUndefined()
    expect(parseDateTime('yesterday')).toBeUndefined()
    expect(parseDateTime('')).toBeUndefined()
    expect(parseDateTime(undefined)).toBeUndefined()
  })

  it('reads durations', () => {
    expect(parseDuration('1h 5m')).toBe(3900)
    expect(parseDuration('45m')).toBe(2700)
    expect(parseDuration('2h')).toBe(7200)
    expect(parseDuration('1h 5m 30s')).toBe(3930)
    expect(parseDuration('90s')).toBe(90)
    expect(parseDuration('1:05:00')).toBe(3900)
    expect(parseDuration('65:30')).toBe(3930)
    expect(parseDuration('3300')).toBe(3300)
    expect(parseDuration('')).toBeUndefined()
    expect(parseDuration('soon')).toBeUndefined()
    expect(parseDuration(undefined)).toBeUndefined()
  })

  it('reads units from cells and headers', () => {
    expect(weightUnitFrom('kg')).toBe('kg')
    expect(weightUnitFrom('lbs')).toBe('lb')
    expect(weightUnitFrom('Weight (lb)')).toBe('lb')
    expect(weightUnitFrom('Weight')).toBeUndefined()
    expect(distanceUnitFrom('Distance (meters)')).toBe('m')
    expect(distanceUnitFrom('km')).toBe('km')
    expect(distanceUnitFrom('mi')).toBe('mi')
    expect(distanceUnitFrom('')).toBeUndefined()
  })

  it('detects the delimiter and strips a byte-order mark', () => {
    const table = parseCsvTable('﻿a;b\n1;2\n\n')
    expect(table.headers).toEqual(['a', 'b'])
    expect(table.rows).toEqual([{ a: '1', b: '2' }])
  })

  it('recognises each format by its header', () => {
    expect(detectCsvFormat(STRONG_CLASSIC)).toBe('strong')
    expect(detectCsvFormat(STRONG_SEMICOLON)).toBe('strong')
    expect(detectCsvFormat(STRONG_NEW)).toBe('strong')
    expect(detectCsvFormat(HEVY_METRIC)).toBe('hevy')
    expect(detectCsvFormat(HEVY_IMPERIAL)).toBe('hevy')
    expect(detectCsvFormat('a,b,c\n1,2,3\n')).toBeUndefined()
    expect(detectCsvFormat('')).toBeUndefined()
    expect(parseWorkoutsCsv('a,b\n1,2\n')).toBeUndefined()
    expect(parseWorkoutsCsv(HEVY_METRIC)?.source).toBe('hevy')
    expect(parseWorkoutsCsv(STRONG_CLASSIC)?.source).toBe('strong')
  })
})

describe('parseStrongCsv', () => {
  it('groups rows into workouts and exercises', () => {
    const parsed = parseStrongCsv(STRONG_CLASSIC)
    expect(parsed.source).toBe('strong')
    expect(parsed.rows).toBe(15)
    expect(parsed.workouts.map((w) => [w.name, w.exercises.map((e) => e.name)])).toEqual([
      ['Upper A', ['Bench Press (Barbell)', 'Lat Pulldown (Cable)', 'Plank']],
      ['Lower A', ['Squat (Barbell)', 'Zercher Carry (Barbell)', 'Running']],
      ['Upper A', ['Bench Press (Barbell)', 'Lat Pulldown (Cable)']],
      ['Morning Workout', ['Pull Up']],
    ])
    const first = parsed.workouts[0]!
    expect(first.startedAt).toBe(new Date(2025, 2, 3, 18, 2, 11).getTime())
    expect(first.endedAt - first.startedAt).toBe(3900_000)
    expect(first.note).toBe('Felt strong')
  })

  it('reads sets, treating zeros as "not used"', () => {
    const [upper, lower] = parseStrongCsv(STRONG_CLASSIC).workouts
    expect(upper!.exercises[0]!.sets).toEqual([
      { type: 'normal', weightKg: 80, reps: 8, rpe: 8 },
      { type: 'normal', weightKg: 80, reps: 8, rpe: 8.5 },
      { type: 'normal', weightKg: 80, reps: 7, rpe: 9.5, note: 'grinder' },
    ])
    expect(upper!.exercises[2]!.sets).toEqual([{ type: 'normal', durationSec: 60 }])
    expect(lower!.exercises[1]!.sets).toEqual([{ type: 'normal', weightKg: 60, distanceM: 40_000 }])
    expect(lower!.exercises[2]!.sets).toEqual([{ type: 'normal', distanceM: 5200, durationSec: 1560 }])
  })

  it('skips sets with nothing in them and says so', () => {
    const parsed = parseStrongCsv(STRONG_CLASSIC)
    expect(parsed.workouts[2]!.exercises[0]!.sets).toHaveLength(2)
    expect(parsed.warnings).toEqual(['1 set skipped: no reps, time or distance.'])
  })

  it('applies the weight and distance units it is told when the file has none', () => {
    const parsed = parseStrongCsv(STRONG_CLASSIC, { weightUnit: 'lb', distanceUnit: 'mi' })
    expect(parsed.workouts[0]!.exercises[0]!.sets[0]!.weightKg).toBeCloseTo(lbToKg(80), 9)
    expect(parsed.workouts[1]!.exercises[2]!.sets[0]!.distanceM).toBeCloseTo(5.2 * 1609.344, 6)
  })

  it('reads the semicolon layout with per-row units and decimal commas', () => {
    const parsed = parseStrongCsv(STRONG_SEMICOLON)
    expect(parsed.warnings).toEqual([])
    const [push] = parsed.workouts
    expect(push!.name).toBe('Push')
    expect(push!.endedAt - push!.startedAt).toBe(2700_000)
    const [press, pushdown, run] = push!.exercises
    expect(press!.sets[0]!.weightKg).toBeCloseTo(lbToKg(95), 9)
    expect(press!.sets[1]).toMatchObject({ reps: 7, rpe: 8 })
    expect(pushdown!.sets[0]).toEqual({ type: 'normal', weightKg: 22.5, reps: 12 })
    expect(run!.sets[0]!.distanceM).toBeCloseTo(2 * 1609.344, 6)
    expect(run!.sets[0]!.durationSec).toBe(900)
  })

  it('reads the newer layout: header units, set letters, rest and note rows', () => {
    const parsed = parseStrongCsv(STRONG_NEW, { weightUnit: 'lb' })
    // Two workouts share a start time and name but have different workout numbers.
    expect(parsed.workouts).toHaveLength(2)
    const legs = parsed.workouts.find((w) => w.exercises.length === 2)!
    expect(legs.endedAt - legs.startedAt).toBe(3300_000)
    const squat = legs.exercises[0]!
    // The header says kg, so the lb option is ignored.
    expect(squat.sets.map((s) => [s.type, s.weightKg, s.reps])).toEqual([
      ['warmup', 60, 5],
      ['normal', 110, 5],
      ['normal', 110, 5],
      ['drop', 90, 8],
      ['failure', 80, 12],
    ])
    expect(squat.restSec).toBe(180)
    expect(squat.note).toBe('Knees out')
    expect(legs.exercises[1]!.sets).toEqual([{ type: 'normal', distanceM: 2000, durationSec: 480 }])
  })

  it('estimates a duration when the file has none', () => {
    const csv = 'Date,Workout Name,Exercise Name,Set Order,Weight,Reps\n2025-01-01 10:00:00,A,Plank,1,0,10\n'
    const [workout] = parseStrongCsv(csv).workouts
    expect(workout!.endedAt - workout!.startedAt).toBe(600_000)
  })

  it('reports unreadable dates and files that are not Strong exports', () => {
    const bad = 'Date,Workout Name,Exercise Name,Set Order,Weight,Reps\nsoon,A,Plank,1,0,10\n2025-01-01 10:00:00,A,Plank,1,0,10\n'
    const parsed = parseStrongCsv(bad)
    expect(parsed.workouts).toHaveLength(1)
    expect(parsed.warnings).toEqual(['1 row skipped: the date could not be read.'])
    const wrong = parseStrongCsv('a,b\n1,2\n')
    expect(wrong.workouts).toEqual([])
    expect(wrong.warnings[0]).toContain('does not look like a Strong export')
    expect(parseStrongCsv('').workouts).toEqual([])
  })
})

describe('parseHevyCsv', () => {
  it('reads workouts, set types and supersets', () => {
    const parsed = parseHevyCsv(HEVY_METRIC)
    expect(parsed.source).toBe('hevy')
    expect(parsed.warnings).toEqual([])
    expect(parsed.workouts).toHaveLength(2)
    const first = parsed.workouts[0]!
    expect(first).toMatchObject({ name: 'Push Day', note: 'Good energy' })
    expect(first.startedAt).toBe(new Date(2025, 0, 17, 18, 30).getTime())
    expect(first.endedAt).toBe(new Date(2025, 0, 17, 19, 42).getTime())
    expect(first.exercises.map((e) => [e.name, e.sets.length, e.supersetKey])).toEqual([
      ['Bench Press (Barbell)', 4, undefined],
      ['Lateral Raise (Dumbbell)', 1, '1'],
      ['Triceps Rope Pushdown', 1, '1'],
      ['Lateral Raise (Dumbbell)', 1, '1'],
      ['Plank', 1, undefined],
      ['Running', 1, undefined],
    ])
    const bench = first.exercises[0]!
    expect(bench.note).toBe('Pause on chest')
    expect(bench.sets).toEqual([
      { type: 'warmup', weightKg: 40, reps: 10 },
      { type: 'normal', weightKg: 80, reps: 8, rpe: 8 },
      { type: 'normal', weightKg: 80, reps: 7, rpe: 9 },
      { type: 'drop', weightKg: 60, reps: 10 },
    ])
    expect(first.exercises[2]!.sets[0]!.type).toBe('failure')
    expect(first.exercises[4]!.sets).toEqual([{ type: 'normal', durationSec: 75 }])
    expect(first.exercises[5]!.sets).toEqual([{ type: 'normal', distanceM: 3500, durationSec: 1200 }])
  })

  it('starts a new entry when an exercise comes back later in the workout', () => {
    const second = parseHevyCsv(HEVY_METRIC).workouts[1]!
    expect(second.exercises.map((e) => e.name)).toEqual(['Bench Press (Barbell)', 'Sled Push', 'Bench Press (Barbell)'])
    expect(second.exercises[1]!.sets).toEqual([{ type: 'normal', weightKg: 120, distanceM: 40 }])
    expect(second.exercises[2]!.sets[0]).toMatchObject({ weightKg: 70, reps: 12 })
  })

  it('converts imperial columns', () => {
    const [workout] = parseHevyCsv(HEVY_IMPERIAL).workouts
    expect(workout!.exercises[0]!.sets[0]!.weightKg).toBeCloseTo(lbToKg(315), 9)
    expect(workout!.exercises[1]!.sets[0]!.distanceM).toBeCloseTo(1.5 * 1609.344, 6)
    expect(workout!.endedAt - workout!.startedAt).toBe(55 * 60_000)
  })

  it('rejects files that are not Hevy exports', () => {
    const parsed = parseHevyCsv(STRONG_CLASSIC)
    expect(parsed.workouts).toEqual([])
    expect(parsed.warnings[0]).toContain('does not look like a Hevy export')
  })
})

describe('buildImportPlan', () => {
  it('matches names to the library and creates custom exercises for the rest', () => {
    const plan = buildImportPlan(parseStrongCsv(STRONG_CLASSIC), planOptions())
    const byName = new Map(plan.exerciseNames.map((n) => [n.name, n]))
    expect(byName.get('Bench Press (Barbell)')).toMatchObject({ exerciseId: 'barbell-bench-press', created: false })
    expect(byName.get('Lat Pulldown (Cable)')).toMatchObject({ exerciseId: 'cable-lat-pulldown', created: false })
    expect(byName.get('Squat (Barbell)')).toMatchObject({ exerciseId: 'barbell-squat', created: false })
    expect(byName.get('Pull Up')).toMatchObject({ exerciseId: 'pull-up', created: false })
    expect(byName.get('Plank')).toMatchObject({ exerciseId: 'plank', created: false })
    expect(byName.get('Running')).toMatchObject({ exerciseId: 'running', created: false })
    expect(byName.get('Zercher Carry (Barbell)')).toMatchObject({ created: true, exerciseName: 'Zercher Carry (Barbell)' })
    expect(plan.customExercises).toHaveLength(1)
    expect(plan.customExercises[0]).toMatchObject({
      name: 'Zercher Carry (Barbell)',
      isCustom: true,
      equipment: 'barbell',
      tracking: 'weight_distance',
      category: 'strength',
    })
    expect(plan.customExercises[0]!.id).toMatch(/^custom_/)
    expect(plan.warnings.at(-1)).toBe('1 exercise was not in the library and will be added as custom: Zercher Carry (Barbell).')
  })

  it('builds complete workouts', () => {
    const plan = buildImportPlan(parseStrongCsv(STRONG_CLASSIC), planOptions())
    expect(plan.workouts).toHaveLength(4)
    const first = plan.workouts[0]!
    expect(first).toMatchObject({
      name: 'Upper A',
      day: '2025-03-03',
      durationSec: 3900,
      note: 'Felt strong',
      source: 'strong',
      exerciseIds: ['barbell-bench-press', 'cable-lat-pulldown', 'plank'],
      createdAt: 1000,
    })
    // 80 x (8 + 8 + 7) + 60 x (10 + 9); the plank adds no volume.
    expect(first.totals).toEqual({ exercises: 3, sets: 6, reps: 42, volumeKg: 2980, prs: 0 })
    expect(first.exercises[0]!.sets.every((s) => s.done && s.id.length > 0)).toBe(true)
    const ids = plan.workouts.flatMap((w) => [w.id, ...w.exercises.flatMap((e) => [e.id, ...e.sets.map((s) => s.id)])])
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('keeps supersets together with fresh ids per workout', () => {
    const plan = buildImportPlan(parseHevyCsv(HEVY_METRIC), planOptions())
    const first = plan.workouts[0]!
    const groups = first.exercises.map((e) => e.supersetId)
    expect(groups[0]).toBeUndefined()
    expect(groups[1]).toBeDefined()
    expect(groups[1]).toBe(groups[2])
    expect(groups[1]).toBe(groups[3])
    expect(first.exercises[0]!.note).toBe('Pause on chest')
    expect(first.source).toBe('hevy')
    expect(plan.exerciseNames.find((n) => n.name === 'Triceps Rope Pushdown')?.created).toBe(true)
    expect(plan.exerciseNames.find((n) => n.name === 'Lateral Raise (Dumbbell)')?.exerciseId).toBe('dumbbell-lateral-raise')
  })

  it('infers a routine from the latest workout of each name, skipping generic names', () => {
    const plan = buildImportPlan(parseStrongCsv(STRONG_CLASSIC), planOptions())
    expect(plan.routines.map((r) => r.name)).toEqual(['Upper A', 'Lower A'])
    const upper = plan.routines[0]!
    // From the second Upper A (two exercises), not the first (three).
    expect(upper.exercises.map((e) => e.exerciseId)).toEqual(['barbell-bench-press', 'cable-lat-pulldown'])
    expect(upper.lastPerformedAt).toBe(new Date(2025, 2, 10, 18, 10, 30).getTime())
    // The rep range spans what was done (8 and 7); no weight is fixed, so progression decides it.
    expect(upper.exercises[0]!.sets.map((s) => [s.type, s.repsMin, s.repsMax, s.targetWeightKg])).toEqual([
      ['normal', 7, 8, undefined],
      ['normal', 7, 8, undefined],
    ])
    expect(upper.order).toBe(0)
    expect(plan.routines[1]!.order).toBe(1)
    const lower = plan.routines[1]!
    expect(lower.exercises[2]!.sets[0]).toMatchObject({ durationSec: 1560, distanceM: 5200 })
  })

  it('carries set types, rest and supersets into inferred routines', () => {
    const plan = buildImportPlan(parseStrongCsv(STRONG_NEW), planOptions())
    const squat = plan.routines.flatMap((r) => r.exercises).find((e) => e.exerciseId === 'barbell-squat')!
    expect(squat.restSec).toBe(180)
    expect(squat.sets.map((s) => [s.type, s.repsMin, s.repsMax])).toEqual([
      ['warmup', 5, 5],
      ['normal', 5, 12],
      ['normal', 5, 12],
      ['drop', 8, 8],
      ['failure', 5, 12],
    ])
    const hevy = buildImportPlan(parseHevyCsv(HEVY_METRIC), planOptions())
    expect(hevy.routines).toHaveLength(1)
    const groups = hevy.routines[0]!.exercises.map((e) => e.supersetId)
    expect(groups.filter(Boolean).length).toBe(0)
  })

  it('respects existing routine names and the option to skip routines', () => {
    const parsed = parseStrongCsv(STRONG_CLASSIC)
    expect(buildImportPlan(parsed, { ...planOptions(), existingRoutineNames: ['upper a'] }).routines.map((r) => r.name)).toEqual(['Lower A'])
    expect(buildImportPlan(parsed, { ...planOptions(), inferRoutines: false }).routines).toEqual([])
  })

  it('shares one custom exercise between spellings of the same unknown name', () => {
    const csv = 'Date,Workout Name,Exercise Name,Set Order,Weight,Reps\n2025-01-01 10:00:00,A,Sled Drag,1,50,10\n2025-01-02 10:00:00,A,sled drags,1,55,10\n'
    const plan = buildImportPlan(parseStrongCsv(csv), planOptions())
    expect(plan.customExercises).toHaveLength(1)
    expect(new Set(plan.exerciseNames.map((n) => n.exerciseId)).size).toBe(1)
  })

  it('guesses equipment, tracking and muscles for unknown exercises', () => {
    const guess = (name: string, sets: Parameters<typeof inferCustomExercise>[1]) => inferCustomExercise(name, sets, 'custom_x')
    expect(guess('Spider Curl (Dumbbell)', [{ type: 'normal', weightKg: 10, reps: 12 }])).toMatchObject({
      equipment: 'dumbbell',
      tracking: 'weight_reps',
      primary: ['biceps'],
    })
    expect(guess('Tricep Kickback', [{ type: 'normal', weightKg: 8, reps: 12 }]).primary).toEqual(['triceps'])
    expect(guess('Reverse Flyes (Cable)', [{ type: 'normal', weightKg: 8, reps: 12 }])).toMatchObject({ equipment: 'cable', primary: ['rear_delts'] })
    expect(guess('Nordic Hamstring Curl', [{ type: 'normal', reps: 6 }])).toMatchObject({ tracking: 'bodyweight_reps', primary: ['hamstrings'] })
    expect(guess('Wall Sit', [{ type: 'normal', durationSec: 60 }])).toMatchObject({ tracking: 'duration', primary: [], equipment: 'other' })
    expect(guess('Trail Running', [{ type: 'normal', distanceM: 8000, durationSec: 3000 }])).toMatchObject({ tracking: 'distance_duration', category: 'cardio' })
    expect(guess('Mystery', [])).toMatchObject({ tracking: 'weight_reps', primary: [] })
  })
})

describe('importing into the database', () => {
  it('writes workouts, custom exercises and routines, with records rebuilt', async () => {
    const result = await importWorkoutsCsv(STRONG_CLASSIC)
    expect(result).toMatchObject({ source: 'strong', workouts: 4, duplicates: 0, customExercises: 1, routines: 2 })
    expect(await workoutsRepo.count()).toBe(4)
    expect((await db.exercises.toArray()).map((e) => e.name)).toEqual(['Zercher Carry (Barbell)'])
    expect((await routinesRepo.list()).map((r) => r.name)).toEqual(['Upper A', 'Lower A'])

    // Records were replayed in date order: the second bench session beat the first.
    const upper = (await workoutsRepo.list({ exerciseId: 'barbell-bench-press' })).map((w) => w.exercises[0]!.sets[0]!.prs)
    expect(upper).toEqual([['weight', 'e1rm', 'volume'], undefined])
    expect((await recordsRepo.bests('barbell-bench-press')).weight?.value).toBe(82.5)
    expect((await db.exerciseMeta.get('barbell-bench-press'))?.useCount).toBe(2)
  })

  it('adds nothing when the same file is imported again', async () => {
    await importWorkoutsCsv(STRONG_CLASSIC)
    const again = await importWorkoutsCsv(STRONG_CLASSIC)
    expect(again).toMatchObject({ workouts: 0, duplicates: 4, customExercises: 0, routines: 0 })
    expect(await workoutsRepo.count()).toBe(4)
    expect(await db.exercises.count()).toBe(1)
    expect(await db.routines.count()).toBe(2)
  })

  it('reuses a custom exercise created by an earlier import', async () => {
    await importWorkoutsCsv(STRONG_CLASSIC)
    const later = `Date,Workout Name,Exercise Name,Set Order,Weight,Reps,Distance\n2025-06-01 10:00:00,Carry day,Zercher Carry (Barbell),1,70,0,30\n`
    const result = await importWorkoutsCsv(later)
    expect(result).toMatchObject({ workouts: 1, customExercises: 0, routines: 1 })
    expect(await db.exercises.count()).toBe(1)
  })

  it('imports Hevy files and leaves existing routines alone', async () => {
    const mine = await routinesRepo.create({ name: 'Push Day', note: 'my own' })
    const result = await importWorkoutsCsv(HEVY_METRIC)
    expect(result).toMatchObject({ source: 'hevy', workouts: 2, routines: 0 })
    expect(result?.customExercises).toBe(2)
    expect((await routinesRepo.list()).map((r) => r.id)).toEqual([mine.id])
    const second = (await workoutsRepo.list())[0]!
    // The same exercise twice in a workout stays two entries.
    expect(second.exercises.map((e) => e.exerciseId).filter((id) => id === 'barbell-bench-press')).toHaveLength(2)
  })

  it('previews an import without writing', async () => {
    const plan = await planWorkoutsImport(STRONG_CLASSIC, { inferRoutines: false })
    expect(plan?.workouts).toHaveLength(4)
    expect(plan?.routines).toEqual([])
    expect(await workoutsRepo.count()).toBe(0)
    expect(await planWorkoutsImport('nope')).toBeUndefined()
    expect(await importWorkoutsCsv('a,b\n1,2')).toBeUndefined()
    const committed = await commitImportPlan(plan!)
    expect(committed.workouts).toBe(4)
  })
})

describe('CSV export', () => {
  const name = (id: string): string => ({ bench: 'Bench Press (Barbell)', plank: 'Plank', row: 'Row, "wide"' })[id] ?? id

  function sample(): Workout[] {
    const bench = makeWorkoutExercise(
      'bench',
      [makeSet(60, 8, { type: 'warmup' }), makeSet(100, 5, { rpe: 8, prs: ['weight', 'e1rm'] }), makeSet(100, 4, { note: 'tough' }), makeSet(80, 10, { type: 'drop' }), makeSet(100, 5, { done: false })],
      { note: 'Pause' },
    )
    const plank = makeWorkoutExercise('plank', [makeSet(undefined, undefined, { durationSec: 60 })])
    const row = makeWorkoutExercise('row', [makeSet(70, 8, { type: 'failure' })])
    return [
      makeWorkout([row], { startedAt: at(2026, 3, 9, 7, 5), name: 'Pull', durationSec: 1800 }),
      makeWorkout([bench, plank], { startedAt: at(2026, 3, 2, 18, 30), name: 'Push', durationSec: 3600, note: 'Good, "really"' }),
    ]
  }

  it('formats local date-times', () => {
    expect(formatCsvDateTime(at(2026, 3, 2, 8, 5))).toBe('2026-03-02 08:05:00')
  })

  it('writes one row per completed set, oldest workout first', () => {
    const csv = workoutsToCsv(sample(), { exerciseName: name })
    const lines = csv.split('\n')
    expect(lines[0]).toBe('Date,Workout Name,Duration (sec),Exercise Name,Set Order,Weight (kg),Reps,RPE,Distance (meters),Seconds,Notes,Workout Notes,Records')
    expect(lines).toHaveLength(1 + 1 + 4 + 1 + 1)
    expect(lines[1]).toBe('2026-03-02 18:30:00,Push,3600,Bench Press (Barbell),Note,,,,,,Pause,"Good, ""really""",')
    expect(lines[2]).toBe('2026-03-02 18:30:00,Push,3600,Bench Press (Barbell),W,60,8,,,,,"Good, ""really""",')
    expect(lines[3]).toBe('2026-03-02 18:30:00,Push,3600,Bench Press (Barbell),1,100,5,8,,,,"Good, ""really""",weight e1rm')
    expect(lines[4]).toBe('2026-03-02 18:30:00,Push,3600,Bench Press (Barbell),2,100,4,,,,tough,"Good, ""really""",')
    expect(lines[5]).toBe('2026-03-02 18:30:00,Push,3600,Bench Press (Barbell),D,80,10,,,,,"Good, ""really""",')
    expect(lines[6]).toBe('2026-03-02 18:30:00,Push,3600,Plank,1,,,,,60,,"Good, ""really""",')
    expect(lines[7]).toBe('2026-03-09 07:05:00,Pull,1800,"Row, ""wide""",F,70,8,,,,,,')
  })

  it('can include unfinished sets and write pounds', () => {
    const csv = workoutsToCsv(sample(), { exerciseName: name, includeUnfinished: true, weightUnit: 'lb' })
    const lines = csv.split('\n')
    expect(lines[0]).toContain('Weight (lb)')
    expect(lines).toHaveLength(9)
    expect(lines[6]).toContain(',3,')
    expect(lines[3]).toContain(`,1,${Math.round(kgToLb(100) * 100) / 100},5,8,`)
  })

  it('writes just the header for no workouts', () => {
    expect(workoutsToCsv([], { exerciseName: name }).split('\n')).toHaveLength(1)
  })

  it('round-trips through the Strong parser', () => {
    const csv = workoutsToCsv(sample(), { exerciseName: name })
    const parsed = parseStrongCsv(csv)
    expect(parsed.warnings).toEqual([])
    expect(parsed.workouts.map((w) => [w.name, w.endedAt - w.startedAt])).toEqual([
      ['Push', 3600_000],
      ['Pull', 1800_000],
    ])
    const push = parsed.workouts[0]!
    expect(push.startedAt).toBe(at(2026, 3, 2, 18, 30))
    expect(push.note).toBe('Good, "really"')
    expect(push.exercises[0]!.note).toBe('Pause')
    expect(push.exercises[0]!.sets).toEqual([
      { type: 'warmup', weightKg: 60, reps: 8 },
      { type: 'normal', weightKg: 100, reps: 5, rpe: 8 },
      { type: 'normal', weightKg: 100, reps: 4, note: 'tough' },
      { type: 'drop', weightKg: 80, reps: 10 },
    ])
    expect(push.exercises[1]!.sets).toEqual([{ type: 'normal', durationSec: 60 }])
    expect(parsed.workouts[1]!.exercises[0]).toMatchObject({ name: 'Row, "wide"', sets: [{ type: 'failure', weightKg: 70, reps: 8 }] })
  })

  it('exports stored workouts with library names', async () => {
    await importWorkoutsCsv(STRONG_CLASSIC)
    const csv = await exportWorkoutsCsv()
    const lines = csv.split('\n')
    expect(lines).toHaveLength(1 + 14)
    expect(lines[1]).toContain('Bench Press (Barbell)')
    expect(csv).toContain('Zercher Carry (Barbell)')
    const ranged = await exportWorkoutsCsv({ range: { from: '2025-03-10' }, weightUnit: 'lb' })
    expect(ranged.split('\n')).toHaveLength(1 + 4)
    // Exporting and importing again changes nothing.
    await resetDb()
    const reimported = await importWorkoutsCsv(csv)
    expect(reimported).toMatchObject({ workouts: 4, customExercises: 1 })
  })
})
