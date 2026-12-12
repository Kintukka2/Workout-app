import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/data/db'
import { __setBuiltInForTests } from '@/data/library/store'
import type { Exercise, WorkoutExercise } from '@/data/types'
import { resetDb } from '@/test/db'
import { at, makeExercise, makeSet, makeWorkout, makeWorkoutExercise, resetFactoryIds } from '@/test/factories'
import { bodyRepo, exercisesRepo, programsRepo, recordsRepo, routinesRepo, settingsRepo, workoutsRepo } from './index'

const library: Exercise[] = [
  makeExercise({ id: 'bench', name: 'Bench Press (Barbell)', primary: ['chest'], secondary: ['triceps'] }),
  makeExercise({ id: 'squat', name: 'Squat (Barbell)', primary: ['quads', 'glutes'], secondary: ['hamstrings'] }),
  makeExercise({ id: 'pullup', name: 'Pull Up', tracking: 'bodyweight_reps', equipment: 'bodyweight', primary: ['lats'], secondary: ['biceps'] }),
  makeExercise({ id: 'dip', name: 'Assisted Dip', tracking: 'assisted_bodyweight', equipment: 'machine', primary: ['chest'], secondary: ['triceps'] }),
]

beforeEach(async () => {
  resetFactoryIds()
  await resetDb()
  __setBuiltInForTests(library)
})
afterAll(() => __setBuiltInForTests())

const bench = (sets: [number, number][], overrides: Partial<WorkoutExercise> = {}): WorkoutExercise =>
  makeWorkoutExercise('bench', sets, overrides)

async function save(day: number, exercises: WorkoutExercise[], extra: Partial<Parameters<typeof workoutsRepo.saveFinished>[0]> = {}) {
  const startedAt = at(2026, 3, day, 18)
  return workoutsRepo.saveFinished({ name: `Day ${day}`, startedAt, endedAt: startedAt + 3_600_000, exercises, ...extra })
}

describe('saveFinished', () => {
  it('stores the workout with derived fields', async () => {
    const { workout, records } = await save(2, [bench([[100, 5], [100, 4]]), makeWorkoutExercise('squat', [[140, 5]])])
    const stored = await workoutsRepo.get(workout.id)
    expect(stored).toEqual(workout)
    expect(workout).toMatchObject({
      name: 'Day 2',
      day: '2026-03-02',
      durationSec: 3600,
      exerciseIds: ['bench', 'squat'],
      totals: { exercises: 2, sets: 3, reps: 14, volumeKg: 1600, prs: 0 },
      source: 'soma',
    })
    expect(workout.id).toMatch(/^[a-z0-9]{16}$/)
    // The first session of an exercise sets a baseline; nothing is flagged.
    expect(records).toEqual([])
  })

  it('builds the records cache from the first session', async () => {
    await save(2, [bench([[100, 5], [100, 4]])])
    const rows = await recordsRepo.forExercise('bench')
    expect(rows.map((r) => r.type).sort()).toEqual(['e1rm', 'reps', 'session_volume', 'volume', 'weight'])
    const bests = await recordsRepo.bests('bench')
    expect(bests.weight?.value).toBe(100)
    expect(bests.sessionVolume?.value).toBe(900)
    expect(bests.repsAtWeight['100']?.value).toBe(5)
  })

  it('flags records, reports them and updates the cache', async () => {
    await save(2, [bench([[100, 5], [100, 4]])])
    const { workout, records } = await save(4, [bench([[102.5, 5], [100, 6]])])
    const sets = workout.exercises[0]!.sets
    // 102.5 x 5 is the heaviest; 100 x 6 has the better e1RM (120 against 119.6), volume and reps.
    expect(sets[0]!.prs).toEqual(['weight'])
    expect(sets[1]!.prs).toEqual(['e1rm', 'volume', 'reps'])
    expect(workout.exercises[0]!.sessionVolumePR).toBe(true)
    expect(workout.totals.prs).toBe(5)
    expect(records.map((r) => r.type).sort()).toEqual(['e1rm', 'reps', 'session_volume', 'volume', 'weight'])
    expect(records.every((r) => r.exerciseId === 'bench')).toBe(true)
    expect(records.find((r) => r.type === 'weight')).toMatchObject({ value: 102.5, previous: 100 })

    const bests = await recordsRepo.bests('bench')
    expect(bests.weight).toMatchObject({ value: 102.5, workoutId: workout.id })
    expect(bests.repsAtWeight['100']?.value).toBe(6)
    expect((await workoutsRepo.get(workout.id))?.exercises[0]?.sets[0]?.prs).toEqual(['weight'])
  })

  it('ignores record flags passed in and recomputes them', async () => {
    const entry = bench([[100, 5]])
    entry.sets[0]!.prs = ['weight', 'e1rm', 'volume']
    entry.sessionVolumePR = true
    const { workout } = await save(2, [entry])
    expect(workout.exercises[0]!.sets[0]!.prs).toBeUndefined()
    expect(workout.exercises[0]!.sessionVolumePR).toBeUndefined()
    // The caller's objects are not modified.
    expect(entry.sets[0]!.prs).toEqual(['weight', 'e1rm', 'volume'])
  })

  it('uses each exercise\'s tracking type', async () => {
    await save(2, [makeWorkoutExercise('pullup', [makeSet(undefined, 8)]), makeWorkoutExercise('dip', [[30, 8]])])
    const { workout, records } = await save(4, [makeWorkoutExercise('pullup', [makeSet(undefined, 10)]), makeWorkoutExercise('dip', [[30, 9]])])
    expect(workout.totals.volumeKg).toBe(0)
    expect(records.map((r) => `${r.exerciseId}:${r.type}`).sort()).toEqual(['dip:reps', 'pullup:reps'])
  })

  it('snapshots the latest body weight on or before the day', async () => {
    await bodyRepo.logWeight(81.2, { day: '2026-02-20' })
    await bodyRepo.logWeight(80.4, { day: '2026-03-01' })
    await bodyRepo.logWeight(79.9, { day: '2026-03-10' })
    expect((await save(2, [bench([[100, 5]])])).workout.bodyweightKg).toBe(80.4)
    expect((await save(3, [bench([[100, 5]])], { bodyweightKg: 77 })).workout.bodyweightKg).toBe(77)
  })

  it('counts exercise usage', async () => {
    await save(2, [bench([[100, 5]]), makeWorkoutExercise('squat', [[140, 5]])])
    await save(4, [bench([[100, 5]])])
    expect(await exercisesRepo.getMeta('bench')).toMatchObject({ useCount: 2, lastUsedAt: at(2026, 3, 4, 18) })
    expect(await exercisesRepo.getMeta('squat')).toMatchObject({ useCount: 1, lastUsedAt: at(2026, 3, 2, 18) })
  })

  it('keeps favourites when usage changes', async () => {
    await exercisesRepo.setFavorite('bench', true)
    await save(2, [bench([[100, 5]])])
    expect(await exercisesRepo.getMeta('bench')).toMatchObject({ favorite: true, useCount: 1 })
  })

  it('marks the routine as performed', async () => {
    const routine = await routinesRepo.create({ name: 'Upper' })
    await save(2, [bench([[100, 5]])], { routineId: routine.id })
    expect((await routinesRepo.get(routine.id))?.lastPerformedAt).toBe(at(2026, 3, 2, 18))
  })

  it('replays history when a workout is logged out of order', async () => {
    const later = await save(10, [bench([[100, 5]])])
    // An earlier, heavier session logged afterwards takes the baseline; the later one is no record.
    const earlier = await save(5, [bench([[110, 5]])])
    expect(earlier.records).toEqual([])
    expect((await workoutsRepo.get(later.workout.id))?.totals.prs).toBe(0)
    const bests = await recordsRepo.bests('bench')
    expect(bests.weight).toMatchObject({ value: 110, workoutId: earlier.workout.id })

    // A lighter earlier session turns the existing one into a record.
    const earliest = await save(1, [bench([[90, 5]])])
    expect(earliest.records).toEqual([])
    const mid = await workoutsRepo.get(earlier.workout.id)
    expect(mid?.exercises[0]?.sets[0]?.prs).toEqual(['weight', 'e1rm', 'volume'])
    expect(mid?.totals.prs).toBe(4)
    expect((await exercisesRepo.getMeta('bench'))?.useCount).toBe(3)
  })

  it('reports records for a workout saved out of order', async () => {
    await save(1, [bench([[90, 5]])])
    await save(10, [bench([[100, 5]])])
    const middle = await save(5, [bench([[95, 5]])])
    expect(middle.records.map((r) => r.type).sort()).toEqual(['e1rm', 'session_volume', 'volume', 'weight'])
    expect(middle.records.find((r) => r.type === 'weight')).toMatchObject({ value: 95, previous: 90 })
    expect(middle.workout.exercises[0]!.sets[0]!.prs).toEqual(['weight', 'e1rm', 'volume'])
  })

  it('defaults an empty name and never stores a negative duration', async () => {
    const startedAt = at(2026, 3, 2)
    const { workout } = await workoutsRepo.saveFinished({ name: '  ', startedAt, endedAt: startedAt - 5000, exercises: [bench([[100, 5]])] })
    expect(workout.name).toBe('Workout')
    expect(workout.durationSec).toBe(0)
    expect(workout.endedAt).toBe(startedAt)
  })

  it('advances the running program only for its next session', async () => {
    const a = await routinesRepo.create({ name: 'A' })
    const b = await routinesRepo.create({ name: 'B' })
    const program = await programsRepo.create({
      name: 'P',
      weeks: [{ id: 'w1', days: [{ id: 'd1', name: 'A', routineId: a.id }, { id: 'd2', name: 'B', routineId: b.id }] }],
    })
    await programsRepo.start(program.id)
    // A workout for a different position leaves the program where it is.
    await save(2, [bench([[100, 5]])], { program: { programId: program.id, weekIndex: 0, dayIndex: 1 } })
    expect(await programsRepo.getActive()).toMatchObject({ weekIndex: 0, dayIndex: 0, completed: [] })

    const first = await save(3, [bench([[100, 5]])], { routineId: a.id, program: { programId: program.id, weekIndex: 0, dayIndex: 0 } })
    const active = await programsRepo.getActive()
    expect(active).toMatchObject({ weekIndex: 0, dayIndex: 1, cycle: 0 })
    expect(active?.completed).toEqual([{ weekIndex: 0, dayIndex: 0, workoutId: first.workout.id, ts: first.workout.endedAt }])

    await save(4, [bench([[100, 5]])], { program: { programId: program.id, weekIndex: 0, dayIndex: 1 } })
    expect(await programsRepo.getActive()).toMatchObject({ weekIndex: 0, dayIndex: 0, cycle: 1 })
  })
})

describe('reading workouts', () => {
  beforeEach(async () => {
    await save(2, [bench([[100, 5]])], { routineId: 'r1' })
    await save(4, [makeWorkoutExercise('squat', [[140, 5]])])
    await save(9, [bench([[102.5, 5]]), makeWorkoutExercise('squat', [[142.5, 5]])], { routineId: 'r1' })
  })

  it('lists newest first with range, paging and filters', async () => {
    expect((await workoutsRepo.list()).map((w) => w.day)).toEqual(['2026-03-09', '2026-03-04', '2026-03-02'])
    expect((await workoutsRepo.list({ from: '2026-03-03' })).map((w) => w.day)).toEqual(['2026-03-09', '2026-03-04'])
    expect((await workoutsRepo.list({ to: '2026-03-04' })).map((w) => w.day)).toEqual(['2026-03-04', '2026-03-02'])
    expect((await workoutsRepo.list({ from: '2026-03-03', to: '2026-03-05' })).map((w) => w.day)).toEqual(['2026-03-04'])
    expect((await workoutsRepo.list({ limit: 2 })).map((w) => w.day)).toEqual(['2026-03-09', '2026-03-04'])
    expect((await workoutsRepo.list({ limit: 2, offset: 2 })).map((w) => w.day)).toEqual(['2026-03-02'])
    expect((await workoutsRepo.list({ routineId: 'r1' })).map((w) => w.day)).toEqual(['2026-03-09', '2026-03-02'])
    expect((await workoutsRepo.list({ exerciseId: 'squat' })).map((w) => w.day)).toEqual(['2026-03-09', '2026-03-04'])
    expect((await workoutsRepo.list({ exerciseId: 'squat', to: '2026-03-05' })).map((w) => w.day)).toEqual(['2026-03-04'])
  })

  it('counts, finds the latest and lists days', async () => {
    expect(await workoutsRepo.count()).toBe(3)
    expect((await workoutsRepo.latest())?.day).toBe('2026-03-09')
    expect(await workoutsRepo.days()).toEqual(['2026-03-02', '2026-03-04', '2026-03-09'])
    expect(await workoutsRepo.days({ from: '2026-03-04' })).toEqual(['2026-03-04', '2026-03-09'])
  })

  it('returns an exercise\'s history', async () => {
    const history = await workoutsRepo.exerciseHistory('bench')
    expect(history.map((h) => [h.day, h.topWeightKg])).toEqual([
      ['2026-03-09', 102.5],
      ['2026-03-02', 100],
    ])
    expect(await workoutsRepo.exerciseHistory('bench', { limit: 1 })).toHaveLength(1)
    expect((await workoutsRepo.lastPerformance('bench'))?.day).toBe('2026-03-09')
    expect((await workoutsRepo.lastPerformance('bench', at(2026, 3, 9, 18)))?.day).toBe('2026-03-02')
    expect(await workoutsRepo.lastPerformance('pullup')).toBeUndefined()
  })
})

describe('editing and deleting', () => {
  it('recomputes derived fields and records after an edit', async () => {
    const first = await save(2, [bench([[100, 5]])])
    const second = await save(4, [bench([[105, 5]])])
    expect((await recordsRepo.bests('bench')).weight?.value).toBe(105)

    // Correct a typo in the first workout: it was 110, which beats the second.
    const edited = await workoutsRepo.update(first.workout.id, {
      name: 'Renamed',
      exercises: [bench([[110, 5]]), makeWorkoutExercise('squat', [[140, 5]])],
    })
    expect(edited).toMatchObject({ name: 'Renamed', exerciseIds: ['bench', 'squat'], totals: { volumeKg: 1250, prs: 0 } })
    expect((await recordsRepo.bests('bench')).weight).toMatchObject({ value: 110, workoutId: first.workout.id })
    expect((await workoutsRepo.get(second.workout.id))?.totals.prs).toBe(0)
    expect((await recordsRepo.bests('squat')).weight?.value).toBe(140)
    expect((await exercisesRepo.getMeta('squat'))?.useCount).toBe(1)
  })

  it('moves the day when the start time changes', async () => {
    const { workout } = await save(2, [bench([[100, 5]])])
    const moved = await workoutsRepo.update(workout.id, { startedAt: at(2026, 2, 20, 7), endedAt: at(2026, 2, 20, 8) })
    expect(moved).toMatchObject({ day: '2026-02-20', durationSec: 3600 })
    await expect(workoutsRepo.update('missing', { name: 'x' })).rejects.toThrow('Workout missing does not exist')
  })

  it('removes a workout and everything derived from it', async () => {
    const first = await save(2, [bench([[100, 5]])])
    const second = await save(4, [bench([[105, 5]]), makeWorkoutExercise('squat', [[140, 5]])])
    await workoutsRepo.remove(second.workout.id)
    expect(await workoutsRepo.count()).toBe(1)
    expect((await recordsRepo.bests('bench')).weight).toMatchObject({ value: 100, workoutId: first.workout.id })
    expect(await recordsRepo.forExercise('squat')).toEqual([])
    expect((await exercisesRepo.getMeta('bench'))?.useCount).toBe(1)
    expect((await exercisesRepo.getMeta('squat'))?.useCount).toBeUndefined()
    await workoutsRepo.remove('missing')
  })
})

describe('bulk import and rebuild', () => {
  it('imports workouts and stamps records chronologically', async () => {
    const workouts = [
      makeWorkout([bench([[105, 5]])], { id: 'b', startedAt: at(2026, 3, 4) }),
      makeWorkout([bench([[100, 5]])], { id: 'a', startedAt: at(2026, 3, 2) }),
      makeWorkout([bench([[100, 5]])], { id: 'c', startedAt: at(2026, 3, 6) }),
    ]
    // Stale flags and totals in the input are ignored.
    workouts[2]!.exercises[0]!.sets[0]!.prs = ['weight']
    expect(await workoutsRepo.bulkImport(workouts)).toBe(3)
    const [a, b, c] = await Promise.all(['a', 'b', 'c'].map((id) => workoutsRepo.get(id)))
    expect(a?.totals.prs).toBe(0)
    expect(b?.exercises[0]?.sets[0]?.prs).toEqual(['weight', 'e1rm', 'volume'])
    expect(b?.totals.prs).toBe(4)
    expect(c?.exercises[0]?.sets[0]?.prs).toBeUndefined()
    expect((await exercisesRepo.getMeta('bench'))?.useCount).toBe(3)
    expect((await recordsRepo.bests('bench')).weight?.workoutId).toBe('b')
  })

  it('rebuilds after the formula changes', async () => {
    await save(2, [bench([[100, 10]])])
    await save(4, [bench([[115, 5]])])
    // Epley: 100 x 10 = 133.3, 115 x 5 = 134.2.
    expect((await recordsRepo.bests('bench')).e1rm?.value).toBeCloseTo(134.17, 2)
    await settingsRepo.update({ e1rmFormula: 'brzycki' })
    const result = await recordsRepo.rebuild()
    expect(result.exercises).toBe(1)
    // Brzycki: 100 x 10 = 133.3, 115 x 5 = 129.4, so the first session keeps the record.
    const bests = await recordsRepo.bests('bench')
    expect(bests.e1rm?.value).toBeCloseTo(133.33, 2)
    const second = (await workoutsRepo.list())[0]!
    expect(second.exercises[0]!.sets[0]!.prs).toEqual(['weight'])
  })

  it('rebuilds a single exercise without touching others', async () => {
    await save(2, [bench([[100, 5]]), makeWorkoutExercise('squat', [[140, 5]])])
    await db.records.clear()
    await recordsRepo.rebuild(['bench'])
    expect((await recordsRepo.all()).every((r) => r.exerciseId === 'bench')).toBe(true)
    await recordsRepo.rebuild()
    expect(new Set((await recordsRepo.all()).map((r) => r.exerciseId))).toEqual(new Set(['bench', 'squat']))
  })

  it('lists the most recent records', async () => {
    await save(2, [bench([[100, 5]])])
    await save(4, [makeWorkoutExercise('squat', [[140, 5]])])
    const recent = await recordsRepo.recent(3)
    expect(recent).toHaveLength(3)
    expect(recent.every((r) => r.exerciseId === 'squat')).toBe(true)
  })
})
