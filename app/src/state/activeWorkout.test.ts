import { act, renderHook, waitFor } from '@testing-library/react'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STAPLE_EXERCISES } from '@/data/library/staples'
import { __setBuiltInForTests } from '@/data/library/store'
import { exercisesRepo, programsRepo, recordsRepo, routinesRepo, settingsRepo, workoutsRepo } from '@/data/repos'
import type { Exercise } from '@/data/types'
import { resetDb, waitUntil } from '@/test/db'
import { at, makeRoutineExercise, makeSet, makeSetTemplate, makeWorkoutExercise, resetFactoryIds } from '@/test/factories'
import {
  ACTIVE_WORKOUT_STORAGE_KEY,
  selectElapsedSec,
  selectExercise,
  selectIsActive,
  selectNextSet,
  selectRestProgress,
  selectRestRemainingSec,
  selectSupersets,
  selectTotals,
  useActiveWorkout,
  useElapsedSec,
  useIsWorkoutActive,
  useNextSet,
  useRestTimer,
  useSupersets,
  useWorkoutTotals,
  type ActiveExercise,
} from './index'

const byId = new Map(STAPLE_EXERCISES.map((e) => [e.id, e]))
const ex = (id: string): Exercise => byId.get(id) as Exercise
const BENCH = 'barbell-bench-press'
const ROW = 'barbell-bent-over-row'
const PLANK = 'plank'
const PULLUP = 'pull-up'

const store = () => useActiveWorkout.getState()
const workout = () => {
  const w = store().workout
  if (!w) throw new Error('no active workout')
  return w
}
const entry = (index = 0): ActiveExercise => workout().exercises[index] as ActiveExercise

const NOW = at(2026, 5, 4, 18)

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  resetFactoryIds()
  await resetDb()
  __setBuiltInForTests(STAPLE_EXERCISES)
  store().discard()
  localStorage.clear()
})
afterEach(() => vi.useRealTimers())
afterAll(() => __setBuiltInForTests())

/** Log an earlier bench session directly in the database. */
async function pastBench(day: number, sets: [number, number][]) {
  const startedAt = at(2026, 4, day, 18)
  return workoutsRepo.saveFinished({ name: 'Past', startedAt, endedAt: startedAt + 3_600_000, exercises: [makeWorkoutExercise(BENCH, sets)] })
}

describe('starting', () => {
  it('starts empty and refuses a second start', async () => {
    expect(selectIsActive(store())).toBe(false)
    expect(await store().startEmpty()).toBe(true)
    expect(workout()).toMatchObject({ name: 'Workout', startedAt: NOW, exercises: [] })
    expect(workout().id).toMatch(/^[a-z0-9]{16}$/)
    expect(selectIsActive(store())).toBe(true)
    const id = workout().id
    expect(await store().startEmpty({ name: 'Another' })).toBe(false)
    expect(workout().id).toBe(id)
    expect(await store().startEmpty({ name: 'Another', replace: true })).toBe(true)
    expect(workout().name).toBe('Another')
    expect(workout().id).not.toBe(id)
  })

  it('captures rest and formula settings at the start', async () => {
    await settingsRepo.update({ restTimer: { defaultSec: 150, warmupSec: 45, autoStart: false }, e1rmFormula: 'brzycki' })
    await store().startEmpty()
    expect(workout().prefs).toEqual({ autoStartRest: false, defaultRestSec: 150, warmupRestSec: 45, e1rmFormula: 'brzycki' })
  })

  it('adds new exercises with three empty sets, one for cardio', async () => {
    await store().startEmpty()
    const ids = await store().addExercises([ex(BENCH), ex('running')])
    expect(ids).toHaveLength(2)
    expect(entry(0)).toMatchObject({ id: ids[0], exerciseId: BENCH, tracking: 'weight_reps' })
    expect(entry(0).sets.map((s) => [s.type, s.done, s.target])).toEqual([
      ['normal', false, undefined],
      ['normal', false, undefined],
      ['normal', false, undefined],
    ])
    expect(entry(1)).toMatchObject({ tracking: 'distance_duration' })
    expect(entry(1).sets).toHaveLength(1)
    expect(new Set(entry(0).sets.map((s) => s.id)).size).toBe(3)
  })

  it('offers the last session as targets for an exercise with history', async () => {
    await pastBench(20, [[100, 5], [100, 4]])
    await workoutsRepo.saveFinished({
      name: 'Past',
      startedAt: at(2026, 4, 27, 18),
      endedAt: at(2026, 4, 27, 19),
      exercises: [makeWorkoutExercise(BENCH, [makeSet(60, 8, { type: 'warmup' }), [102.5, 5], [102.5, 4]])],
    })
    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
    expect(entry().sets.map((s) => [s.type, s.target?.weightKg, s.target?.reps])).toEqual([
      ['warmup', 60, 8],
      ['normal', 102.5, 5],
      ['normal', 102.5, 4],
    ])
    expect(entry().sets.every((s) => s.weightKg === undefined && !s.done)).toBe(true)
  })

  it('gives an added exercise the rest the user keeps for it', async () => {
    await exercisesRepo.setDefaults(BENCH, { restSec: 195, incrementKg: 1.25 })
    await store().startEmpty()
    await store().addExercises([ex(BENCH), ex(ROW)])
    expect(entry(0).restSec).toBe(195)
    // An exercise without a rest of its own is left to the settings default.
    expect('restSec' in entry(1)).toBe(false)

    // The rest timer runs for it.
    store().updateSet(entry(0).id, entry(0).sets[0]!.id, { weightKg: 80, reps: 8 })
    store().completeSet(entry(0).id, entry(0).sets[0]!.id)
    expect(store().rest?.totalSec).toBe(195)
  })

  it('does nothing when adding exercises without a workout', async () => {
    expect(await store().addExercises([ex(BENCH)])).toEqual([])
    expect(store().workout).toBeNull()
  })
})

describe('sets', () => {
  beforeEach(async () => {
    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
  })

  it('updates a set and clears fields set to undefined', () => {
    const { id } = entry()
    const setId = entry().sets[0]!.id
    store().updateSet(id, setId, { weightKg: 100, reps: 5, rpe: 8, note: 'felt good' })
    expect(entry().sets[0]).toMatchObject({ weightKg: 100, reps: 5, rpe: 8, note: 'felt good', done: false })
    store().updateSet(id, setId, { rpe: undefined, type: 'failure' })
    expect(entry().sets[0]).toMatchObject({ weightKg: 100, type: 'failure' })
    expect('rpe' in entry().sets[0]!).toBe(false)
    // Unknown ids change nothing.
    const before = store().workout
    store().updateSet(id, 'nope', { weightKg: 1 })
    store().updateSet('nope', setId, { weightKg: 1 })
    expect(store().workout).toBe(before)
  })

  it('adds a set that carries the previous one forward as targets', () => {
    const { id } = entry()
    const last = entry().sets[2]!.id
    store().updateSet(id, last, { weightKg: 100, reps: 5, restSec: 90 })
    const added = store().addSet(id)
    expect(entry().sets).toHaveLength(4)
    expect(entry().sets[3]).toMatchObject({ id: added, type: 'normal', done: false, target: { weightKg: 100, reps: 5 }, restSec: 90 })
    expect(entry().sets[3]!.weightKg).toBeUndefined()
    const drop = store().addSet(id, { type: 'drop', weightKg: 80 })
    expect(entry().sets[4]).toMatchObject({ id: drop, type: 'drop', weightKg: 80 })
    expect(store().addSet('nope')).toBeUndefined()
  })

  it('does not carry a warm-up type forward', () => {
    const { id } = entry()
    store().updateSet(id, entry().sets[2]!.id, { type: 'warmup', weightKg: 40, reps: 10 })
    store().addSet(id)
    expect(entry().sets[3]).toMatchObject({ type: 'normal', target: { weightKg: 40, reps: 10 } })
  })

  it('removes a set', () => {
    const { id } = entry()
    const [first, second] = entry().sets
    store().removeSet(id, first!.id)
    expect(entry().sets.map((s) => s.id)).toEqual([second!.id, entry().sets[1]!.id])
    expect(entry().sets).toHaveLength(2)
  })

  it('completes a set, filling empty fields from its target', async () => {
    store().discard()
    await pastBench(27, [[100, 5]])
    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
    const { id } = entry()
    const setId = entry().sets[0]!.id
    store().completeSet(id, setId)
    expect(entry().sets[0]).toMatchObject({ done: true, completedAt: NOW, weightKg: 100, reps: 5 })
    // Values typed by the user win over the target.
    const added = store().addSet(id)!
    store().updateSet(id, added, { weightKg: 105 })
    store().completeSet(id, added)
    expect(entry().sets[1]).toMatchObject({ done: true, weightKg: 105, reps: 5 })
  })

  it('unticks a set and toggles', () => {
    const { id } = entry()
    const setId = entry().sets[0]!.id
    store().updateSet(id, setId, { weightKg: 100, reps: 5 })
    store().toggleSet(id, setId)
    expect(entry().sets[0]).toMatchObject({ done: true, completedAt: NOW })
    expect(store().rest).not.toBeNull()
    store().toggleSet(id, setId)
    expect(entry().sets[0]).toMatchObject({ done: false, weightKg: 100, reps: 5 })
    expect('completedAt' in entry().sets[0]!).toBe(false)
    // The rest that set started is cancelled with it.
    expect(store().rest).toBeNull()
    store().toggleSet(id, 'nope')
  })

  it('completing twice changes nothing', () => {
    const { id } = entry()
    const setId = entry().sets[0]!.id
    store().completeSet(id, setId)
    vi.setSystemTime(NOW + 60_000)
    const before = store().workout
    store().completeSet(id, setId)
    expect(store().workout).toBe(before)
    expect(entry().sets[0]!.completedAt).toBe(NOW)
  })
})

describe('rest timer', () => {
  beforeEach(async () => {
    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
  })

  it('starts with an end time when a set is completed', () => {
    const { id } = entry()
    const setId = entry().sets[0]!.id
    store().completeSet(id, setId)
    expect(store().rest).toEqual({ startedAt: NOW, endsAt: NOW + 120_000, totalSec: 120, exerciseId: id, setId })
    expect(selectRestRemainingSec(store(), NOW)).toBe(120)
    expect(selectRestRemainingSec(store(), NOW + 30_500)).toBe(90)
    expect(selectRestProgress(store(), NOW + 30_000)).toBeCloseTo(0.25, 9)
    expect(selectRestRemainingSec(store(), NOW + 500_000)).toBe(0)
    expect(selectRestProgress(store(), NOW + 500_000)).toBe(1)
  })

  it('uses the set, exercise, warm-up and default rest in that order', () => {
    const { id } = entry()
    const [a, b, c] = entry().sets
    store().setExerciseRest(id, 180)
    store().completeSet(id, a!.id)
    expect(store().rest?.totalSec).toBe(180)
    store().updateSet(id, b!.id, { restSec: 45 })
    store().completeSet(id, b!.id)
    expect(store().rest?.totalSec).toBe(45)
    store().addSet(id)
    store().updateSet(id, c!.id, { type: 'warmup' })
    store().completeSet(id, c!.id)
    expect(store().rest?.totalSec).toBe(60)
    store().setExerciseRest(id, undefined)
    expect('restSec' in entry()).toBe(false)
  })

  it('does not start when asked not to, after the last set or when switched off', async () => {
    const { id } = entry()
    const [a, b, c] = entry().sets
    store().completeSet(id, a!.id, { rest: false })
    expect(store().rest).toBeNull()
    store().completeSet(id, b!.id)
    expect(store().rest).not.toBeNull()
    store().skipRest()
    // Nothing left to rest for after the final set.
    store().completeSet(id, c!.id)
    expect(store().rest).toBeNull()

    store().discard()
    await settingsRepo.update({ restTimer: { autoStart: false } })
    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
    store().completeSet(entry().id, entry().sets[0]!.id)
    expect(store().rest).toBeNull()
  })

  it('goes straight into a drop set', () => {
    const { id } = entry()
    const [a, b] = entry().sets
    store().updateSet(id, b!.id, { type: 'drop' })
    store().completeSet(id, a!.id)
    expect(store().rest).toBeNull()
    store().completeSet(id, b!.id)
    expect(store().rest?.totalSec).toBe(120)
  })

  it('adds, subtracts and skips', () => {
    const { id } = entry()
    store().completeSet(id, entry().sets[0]!.id)
    store().addRest(30)
    expect(store().rest).toMatchObject({ endsAt: NOW + 150_000, totalSec: 150 })
    store().subtractRest(60)
    expect(store().rest).toMatchObject({ endsAt: NOW + 90_000, totalSec: 90 })
    // It cannot end in the past.
    store().subtractRest(600)
    expect(store().rest).toMatchObject({ endsAt: NOW, totalSec: 0 })
    expect(selectRestProgress(store(), NOW)).toBe(1)
    store().skipRest()
    expect(store().rest).toBeNull()
    store().addRest(30)
    expect(store().rest).toBeNull()
  })

  it('extends an expired timer from now', () => {
    store().startRest(60)
    vi.setSystemTime(NOW + 100_000)
    store().addRest(30)
    expect(store().rest?.endsAt).toBe(NOW + 130_000)
  })

  it('can be started by hand', () => {
    store().startRest(75)
    expect(store().rest).toEqual({ startedAt: NOW, endsAt: NOW + 75_000, totalSec: 75 })
    store().startRest(0)
    expect(store().rest?.totalSec).toBe(75)
  })
})

describe('exercises and supersets', () => {
  beforeEach(async () => {
    await store().startEmpty()
    await store().addExercises([ex(BENCH), ex(ROW), ex(PLANK)])
  })

  it('reorders, removes and annotates', () => {
    const [a, b, c] = workout().exercises.map((e) => e.id)
    store().moveExercise(0, 2)
    expect(workout().exercises.map((e) => e.id)).toEqual([b, c, a])
    store().moveExercise(2, 0)
    store().moveExercise(1, 99)
    expect(workout().exercises.map((e) => e.id)).toEqual([a, c, b])
    store().moveExercise(5, 0)
    expect(workout().exercises.map((e) => e.id)).toEqual([a, c, b])
    store().setExerciseNote(a!, 'elbows in')
    expect(selectExercise(store(), a!)?.note).toBe('elbows in')
    store().setExerciseNote(a!, '')
    expect('note' in selectExercise(store(), a!)!).toBe(false)
    store().removeExercise(c!)
    expect(workout().exercises.map((e) => e.id)).toEqual([a, b])
    store().removeExercise('nope')
    expect(workout().exercises).toHaveLength(2)
  })

  it('renames and annotates the workout', () => {
    store().setName('Push day')
    store().setNote('Slept badly')
    expect(workout()).toMatchObject({ name: 'Push day', note: 'Slept badly' })
    store().setNote('')
    expect('note' in workout()).toBe(false)
  })

  it('swaps an exercise in place', async () => {
    const { id } = entry(0)
    store().createSuperset([id, entry(1).id])
    store().updateSet(id, entry(0).sets[0]!.id, { weightKg: 100, reps: 5 })
    await store().replaceExercise(id, ex(PULLUP))
    expect(entry(0)).toMatchObject({ id, exerciseId: PULLUP, tracking: 'weighted_bodyweight' })
    expect(entry(0).sets).toHaveLength(3)
    expect(entry(0).sets.every((s) => s.weightKg === undefined && !s.done)).toBe(true)
    expect(entry(0).supersetId).toBe(entry(1).supersetId)
  })

  it('swaps in the rest the user keeps for the new exercise, and otherwise keeps the rest of its place', async () => {
    const { id } = entry(0)
    store().setExerciseRest(id, 150)
    await store().replaceExercise(id, ex(PULLUP))
    expect(entry(0)).toMatchObject({ exerciseId: PULLUP, restSec: 150 })

    await exercisesRepo.setDefaults(ROW, { restSec: 90 })
    await store().replaceExercise(id, ex(ROW))
    expect(entry(0)).toMatchObject({ exerciseId: ROW, restSec: 90 })
  })

  it('creates and dissolves supersets', () => {
    const [a, b, c] = workout().exercises.map((e) => e.id)
    store().createSuperset([a!, b!])
    expect(entry(0).supersetId).toBeDefined()
    expect(entry(0).supersetId).toBe(entry(1).supersetId)
    expect(entry(2).supersetId).toBeUndefined()
    expect(selectSupersets(store())).toEqual([[a, b]])

    // Moving b into a new superset with c leaves a alone, which dissolves the first one.
    store().createSuperset([b!, c!])
    expect(entry(0).supersetId).toBeUndefined()
    expect(selectSupersets(store())).toEqual([[b, c]])

    store().removeFromSuperset(b!)
    expect(selectSupersets(store())).toEqual([])
    expect(workout().exercises.every((e) => e.supersetId === undefined)).toBe(true)

    // One entry is not a superset.
    store().createSuperset([a!])
    store().createSuperset([a!, 'nope'])
    expect(selectSupersets(store())).toEqual([])
  })

  it('keeps a superset of three alive when one leaves', () => {
    const [a, b, c] = workout().exercises.map((e) => e.id)
    store().createSuperset([a!, b!, c!])
    store().removeFromSuperset(b!)
    expect(selectSupersets(store())).toEqual([[a, c]])
    store().removeExercise(c!)
    expect(selectSupersets(store())).toEqual([])
    expect(entry(0).supersetId).toBeUndefined()
  })

  it('walks a superset round by round and rests after each round', () => {
    const [a, b, c] = workout().exercises.map((e) => e.id)
    store().createSuperset([a!, b!])
    const next = () => selectNextSet(store())
    expect(next()).toMatchObject({ exerciseId: a, exerciseIndex: 0, setIndex: 0 })
    store().completeSet(a!, entry(0).sets[0]!.id)
    // No rest yet: the partner's set comes straight after.
    expect(store().rest).toBeNull()
    expect(next()).toMatchObject({ exerciseId: b, exerciseIndex: 1, setIndex: 0 })
    store().completeSet(b!, entry(1).sets[0]!.id)
    expect(store().rest?.totalSec).toBe(120)
    expect(next()).toMatchObject({ exerciseId: a, setIndex: 1 })
    for (const i of [1, 2]) {
      store().completeSet(a!, entry(0).sets[i]!.id)
      store().completeSet(b!, entry(1).sets[i]!.id)
    }
    expect(next()).toMatchObject({ exerciseId: c, exerciseIndex: 2, setIndex: 0 })
  })

  it('finds the next open set in plain order and reports when all are done', () => {
    const a = entry(0)
    expect(selectNextSet(store())).toEqual({ exerciseId: a.id, exerciseIndex: 0, setId: a.sets[0]!.id, setIndex: 0 })
    store().completeSet(a.id, a.sets[1]!.id)
    expect(selectNextSet(store())?.setIndex).toBe(0)
    store().completeSet(a.id, a.sets[0]!.id)
    expect(selectNextSet(store())?.setIndex).toBe(2)
    for (const e of workout().exercises) for (const s of e.sets) store().completeSet(e.id, s.id)
    expect(selectNextSet(store())).toBeNull()
    store().discard()
    expect(selectNextSet(store())).toBeNull()
  })
})

describe('selectors and hooks', () => {
  it('reports elapsed time and running totals', async () => {
    expect(selectElapsedSec(store())).toBe(0)
    expect(selectTotals(store())).toEqual({ exercises: 0, sets: 0, plannedSets: 0, reps: 0, volumeKg: 0, prs: 0, completion: 0 })
    await store().startEmpty()
    await store().addExercises([ex(BENCH), ex(PLANK)])
    expect(selectElapsedSec(store(), NOW + 125_400)).toBe(125)
    const bench = entry(0)
    store().updateSet(bench.id, bench.sets[0]!.id, { type: 'warmup', weightKg: 60, reps: 8 })
    store().updateSet(bench.id, bench.sets[1]!.id, { weightKg: 100, reps: 5 })
    store().updateSet(bench.id, bench.sets[2]!.id, { weightKg: 100, reps: 4 })
    store().completeSet(bench.id, bench.sets[0]!.id)
    store().completeSet(bench.id, bench.sets[1]!.id)
    const plank = entry(1)
    store().updateSet(plank.id, plank.sets[0]!.id, { durationSec: 60 })
    store().completeSet(plank.id, plank.sets[0]!.id)
    expect(selectTotals(store())).toEqual({
      exercises: 2,
      // The warm-up is neither a planned nor a completed working set.
      sets: 2,
      plannedSets: 5,
      reps: 5,
      volumeKg: 500,
      prs: 0,
      completion: 0.5,
    })
  })

  it('serves stable values through the hooks', async () => {
    const active = renderHook(() => useIsWorkoutActive())
    const totals = renderHook(() => useWorkoutTotals())
    const next = renderHook(() => useNextSet())
    const elapsed = renderHook(() => useElapsedSec())
    const rest = renderHook(() => useRestTimer())
    expect(active.result.current).toBe(false)
    expect(next.result.current).toBeNull()
    expect(elapsed.result.current).toBe(0)
    expect(rest.result.current).toEqual({ active: false, finished: false, remainingSec: 0, totalSec: 0, progress: 0, timer: null })

    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
    active.rerender()
    totals.rerender()
    next.rerender()
    expect(active.result.current).toBe(true)
    expect(totals.result.current.plannedSets).toBe(3)
    expect(next.result.current?.setIndex).toBe(0)
    // Re-rendering without a change gives back the same object.
    const before = totals.result.current
    totals.rerender()
    expect(totals.result.current).toBe(before)

    store().completeSet(entry().id, entry().sets[0]!.id)
    rest.rerender()
    expect(rest.result.current).toMatchObject({ active: true, finished: false, remainingSec: 120, totalSec: 120 })
    vi.setSystemTime(NOW + 200_000)
    await waitFor(() => expect(rest.result.current).toMatchObject({ active: true, finished: true, remainingSec: 0, progress: 1 }))
    await waitFor(() => expect(elapsed.result.current).toBe(200))
  })

  it('serves superset groups that keep their identity until the grouping changes', async () => {
    const supersets = renderHook(() => useSupersets())
    expect(supersets.result.current).toEqual([])

    await store().startEmpty()
    await store().addExercises([ex(BENCH), ex(ROW), ex(PLANK)])
    const [a, b, c] = workout().exercises.map((e) => e.id)
    act(() => store().createSuperset([a!, b!]))
    expect(supersets.result.current).toEqual([[a, b]])

    // Logging a set replaces the exercises in the store but not the groups handed to the component.
    const groups = supersets.result.current
    act(() => store().completeSet(a!, entry(0).sets[0]!.id))
    supersets.rerender()
    expect(supersets.result.current).toBe(groups)

    act(() => store().createSuperset([a!, b!, c!]))
    expect(supersets.result.current).toEqual([[a, b, c]])
    act(() => store().discard())
    expect(supersets.result.current).toEqual([])
  })
})

describe('starting from a routine', () => {
  it('sets targets from the progression engine and explains them', async () => {
    await pastBench(27, [[80, 8], [80, 8], [80, 8]])
    const routine = await routinesRepo.create({
      name: 'Upper A',
      exercises: [
        makeRoutineExercise(BENCH, 0, {
          sets: [
            makeSetTemplate({ type: 'warmup', repsMin: undefined, repsMax: undefined }),
            makeSetTemplate({ repsMin: 6, repsMax: 8 }),
            makeSetTemplate({ repsMin: 6, repsMax: 8, restSec: 200 }),
            makeSetTemplate({ repsMin: 6, repsMax: 8 }),
          ],
          restSec: 150,
          note: 'pause on the chest',
          supersetId: 's1',
        }),
        makeRoutineExercise(ROW, 2, { supersetId: 's1' }),
        makeRoutineExercise(PLANK, 0, { sets: [makeSetTemplate({ repsMin: undefined, repsMax: undefined, durationSec: 45 })] }),
      ],
    })
    expect(await store().startFromRoutine(routine.id)).toBe(true)
    expect(workout()).toMatchObject({ name: 'Upper A', routineId: routine.id, startedAt: NOW })

    const bench = entry(0)
    expect(bench).toMatchObject({ exerciseId: BENCH, tracking: 'weight_reps', restSec: 150, note: 'pause on the chest' })
    // Every set hit the top of 6-8 last time, so the weight goes up and reps start from 6.
    expect(bench.sets.map((s) => [s.type, s.target?.weightKg, s.target?.reps])).toEqual([
      ['warmup', 50, 5],
      ['normal', 82.5, 6],
      ['normal', 82.5, 6],
      ['normal', 82.5, 6],
    ])
    expect(bench.sets[1]!.target).toMatchObject({ repsMin: 6, repsMax: 8 })
    expect(bench.sets[2]!.restSec).toBe(200)
    expect(bench.sets.every((s) => !s.done && s.weightKg === undefined)).toBe(true)
    expect(bench.suggestion).toMatchObject({ action: 'add_weight', rule: 'double' })
    expect(bench.suggestion?.reasons[0]).toBe('Last time you got 80 kg for 8, 8, 8: the top of your 6-8 reps range on every set.')
    expect(bench.suggestion?.wouldChange).toHaveLength(1)

    const row = entry(1)
    expect(row.suggestion?.action).toBe('start')
    expect(row.sets.map((s) => s.target?.reps)).toEqual([8, 8])
    expect(row.supersetId).toBe('s1')
    expect(bench.supersetId).toBe('s1')

    expect(entry(2)).toMatchObject({ tracking: 'duration' })
    expect(entry(2).sets[0]!.target).toEqual({ durationSec: 45 })
  })

  it('uses the routine exercise rule, the user\'s units and a custom name', async () => {
    await pastBench(27, [[100, 5], [100, 5], [100, 5]])
    await settingsRepo.setWeightUnit('lb')
    const routine = await routinesRepo.create({
      name: 'Strength',
      exercises: [
        makeRoutineExercise(BENCH, 0, {
          sets: [1, 2, 3].map(() => makeSetTemplate({ repsMin: 5, repsMax: 5 })),
          progression: { kind: 'linear' },
        }),
      ],
    })
    expect(await store().startFromRoutine(routine.id, { name: 'Monday' })).toBe(true)
    expect(workout().name).toBe('Monday')
    expect(entry().suggestion).toMatchObject({ rule: 'linear', action: 'add_weight' })
    // A 5 lb step, and the explanation speaks in pounds.
    expect(entry().sets[0]!.target?.weightKg).toBeCloseTo(100 + 2.26796, 4)
    expect(entry().suggestion?.reasons.join(' ')).toContain('220.5 lb')
    expect(entry().suggestion?.reasons.join(' ')).toContain('adding 5 lb')
  })

  it('refuses when a workout is running or the routine is missing', async () => {
    const routine = await routinesRepo.create({ name: 'A', exercises: [makeRoutineExercise(BENCH)] })
    expect(await store().startFromRoutine('missing')).toBe(false)
    await store().startEmpty()
    expect(await store().startFromRoutine(routine.id)).toBe(false)
    expect(workout().name).toBe('Workout')
    expect(await store().startFromRoutine(routine.id, { replace: true })).toBe(true)
    expect(workout().name).toBe('A')
  })

  it('starts the next program session with that week\'s changes', async () => {
    await pastBench(27, [[100, 7], [100, 7], [100, 7]])
    const routine = await routinesRepo.create({
      name: 'Upper',
      exercises: [makeRoutineExercise(BENCH, 0, { sets: [1, 2, 3].map(() => makeSetTemplate({ repsMin: 6, repsMax: 8 })) })],
    })
    const program = await programsRepo.create({
      name: 'Block',
      weeks: [
        { id: 'w1', deload: true, intensity: 0.9, setDelta: -1, days: [{ id: 'd1', name: 'Deload upper', routineId: routine.id }] },
        { id: 'w2', days: [{ id: 'd2', name: 'Upper', routineId: routine.id }] },
      ],
    })
    expect(await store().startProgramSession()).toBe(false)
    await programsRepo.start(program.id)
    expect(await store().startProgramSession()).toBe(true)
    expect(workout()).toMatchObject({
      name: 'Deload upper',
      routineId: routine.id,
      program: { programId: program.id, weekIndex: 0, dayIndex: 0 },
    })
    // 90% of 100 kg and one set fewer.
    expect(entry().sets.map((s) => s.target?.weightKg)).toEqual([90, 90])
    expect(entry().suggestion?.action).toBe('deload')

    expect(workout().deload).toBe(true)

    for (const s of entry().sets) store().completeSet(entry().id, s.id)
    const result = await store().finish()
    expect(result.ok).toBe(true)
    expect(result.ok && result.workout.deload).toBe(true)
    expect(await programsRepo.getActive()).toMatchObject({ weekIndex: 1, dayIndex: 0 })
    expect((await programsRepo.getActive())?.completed).toHaveLength(1)
    expect((await routinesRepo.get(routine.id))?.lastPerformedAt).toBe(NOW)

    // The week after, progression resumes from the last normal session, not from the lighter one.
    vi.setSystemTime(NOW + 7 * 86_400_000)
    expect(await store().startProgramSession()).toBe(true)
    expect(workout().deload).toBeUndefined()
    expect(entry().sets.map((s) => [s.target?.weightKg, s.target?.reps])).toEqual([
      [100, 8],
      [100, 8],
      [100, 8],
    ])
    expect(entry().suggestion?.reasons[0]).toContain('lighter one')
  })

  it('repeats a past workout', async () => {
    const past = await workoutsRepo.saveFinished({
      name: 'Friday pump',
      startedAt: at(2026, 4, 24, 18),
      endedAt: at(2026, 4, 24, 19),
      routineId: 'r1',
      exercises: [
        makeWorkoutExercise(BENCH, [makeSet(60, 8, { type: 'warmup' }), [100, 5]], { restSec: 150, supersetId: 'x', note: 'n' }),
        makeWorkoutExercise(ROW, [makeSet(80, 8, { done: false })]),
      ],
    })
    expect(await store().repeatWorkout('missing')).toBe(false)
    expect(await store().repeatWorkout(past.workout.id)).toBe(true)
    expect(workout()).toMatchObject({ name: 'Friday pump', routineId: 'r1' })
    // The exercise with nothing completed is left out.
    expect(workout().exercises).toHaveLength(1)
    expect(entry()).toMatchObject({ exerciseId: BENCH, restSec: 150, supersetId: 'x', note: 'n' })
    expect(entry().sets.map((s) => [s.type, s.target?.weightKg, s.target?.reps])).toEqual([
      ['warmup', 60, 8],
      ['normal', 100, 5],
    ])
  })
})

describe('finishing', () => {
  it('saves the workout, flags records and clears the store', async () => {
    await pastBench(27, [[100, 5]])
    await store().startEmpty({ name: 'Push' })
    await store().addExercises([ex(BENCH), ex(ROW)])
    store().setNote('Good session')
    const bench = entry(0)
    store().addSet(bench.id)
    store().updateSet(bench.id, entry(0).sets[0]!.id, { weightKg: 102.5, reps: 5 })
    store().completeSet(bench.id, entry(0).sets[0]!.id)
    // The second set is left open; the row exercise is never touched.
    vi.setSystemTime(NOW + 3_000_000)
    const id = workout().id

    const result = await store().finish()
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.workoutId).toBe(id)
    expect(result.workout).toMatchObject({
      id,
      name: 'Push',
      note: 'Good session',
      startedAt: NOW,
      endedAt: NOW + 3_000_000,
      durationSec: 3000,
      exerciseIds: [BENCH],
      totals: { exercises: 1, sets: 1, reps: 5, volumeKg: 512.5 },
    })
    // Unfinished sets and untouched exercises are dropped; targets do not leak into storage.
    expect(result.workout.exercises).toHaveLength(1)
    expect(result.workout.exercises[0]!.sets).toHaveLength(1)
    const saved = result.workout.exercises[0]!.sets[0]!
    expect(saved).toMatchObject({ weightKg: 102.5, reps: 5, done: true, completedAt: NOW, prs: ['weight', 'e1rm', 'volume'] })
    expect('target' in saved).toBe(false)
    expect(result.records.map((r) => r.type).sort()).toEqual(['e1rm', 'session_volume', 'volume', 'weight'])
    expect(result.records.every((r) => r.exerciseId === BENCH)).toBe(true)

    expect(await workoutsRepo.get(id)).toEqual(result.workout)
    expect((await recordsRepo.bests(BENCH)).weight).toMatchObject({ value: 102.5, workoutId: id })
    expect(store()).toMatchObject({ workout: null, rest: null, minimised: false })
    expect(JSON.parse(localStorage.getItem(ACTIVE_WORKOUT_STORAGE_KEY)!).state.workout).toBeNull()
  })

  it('keeps the workout when nothing was completed', async () => {
    expect(await store().finish()).toEqual({ ok: false, reason: 'no_active_workout' })
    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
    store().updateSet(entry().id, entry().sets[0]!.id, { weightKg: 100, reps: 5 })
    expect(await store().finish()).toEqual({ ok: false, reason: 'no_completed_sets' })
    expect(store().workout).not.toBeNull()
    expect(await workoutsRepo.count()).toBe(0)
  })

  it('can keep unfinished sets and take a name and end time', async () => {
    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
    store().updateSet(entry().id, entry().sets[0]!.id, { weightKg: 100, reps: 5 })
    store().completeSet(entry().id, entry().sets[0]!.id)
    const result = await store().finish({ keepUnfinishedSets: true, name: 'Renamed', endedAt: NOW + 1_800_000 })
    expect(result.ok && result.workout.name).toBe('Renamed')
    expect(result.ok && result.workout.durationSec).toBe(1800)
    expect(result.ok && result.workout.exercises[0]!.sets.map((s) => s.done)).toEqual([true, false, false])
    expect(result.ok && result.workout.totals.sets).toBe(1)
  })

  it('ignores a second finish while the first is still saving', async () => {
    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
    store().updateSet(entry().id, entry().sets[0]!.id, { weightKg: 100, reps: 5 })
    store().completeSet(entry().id, entry().sets[0]!.id)
    const [first, second] = await Promise.all([store().finish(), store().finish()])
    expect(first.ok).toBe(true)
    expect(second).toEqual({ ok: false, reason: 'busy' })
    expect(await workoutsRepo.count()).toBe(1)
  })

  it('keeps the workout if saving fails', async () => {
    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
    store().completeSet(entry().id, entry().sets[0]!.id)
    const failing = vi.spyOn(workoutsRepo, 'saveFinished').mockRejectedValueOnce(new Error('disk full'))
    await expect(store().finish()).rejects.toThrow('disk full')
    expect(store().workout).not.toBeNull()
    failing.mockRestore()
    // And it can be finished afterwards.
    expect((await store().finish()).ok).toBe(true)
  })

  it('discards without saving', async () => {
    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
    store().completeSet(entry().id, entry().sets[0]!.id)
    store().discard()
    expect(store()).toMatchObject({ workout: null, rest: null })
    expect(await workoutsRepo.count()).toBe(0)
  })
})

describe('live record flags', () => {
  it('marks a completed set that beats the stored bests', async () => {
    await pastBench(27, [[100, 5]])
    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
    const { id } = entry()
    // The last session had one set, so one is offered; add a second.
    store().addSet(id)
    const [a, b] = entry().sets
    store().updateSet(id, a!.id, { weightKg: 102.5, reps: 5 })
    store().completeSet(id, a!.id)
    await waitUntil(() => entry().sets[0]!.prs)
    expect(entry().sets[0]!.prs).toEqual(['weight', 'e1rm', 'volume'])
    expect(selectTotals(store()).prs).toBe(3)

    // A better set later takes the flags over.
    store().updateSet(id, b!.id, { weightKg: 105, reps: 5 })
    store().completeSet(id, b!.id)
    await waitUntil(() => entry().sets[1]!.prs)
    expect(entry().sets[0]!.prs).toBeUndefined()
    expect(entry().sets[1]!.prs).toEqual(['weight', 'e1rm', 'volume'])

    // Unticking it hands them back.
    store().uncompleteSet(id, b!.id)
    await waitUntil(() => entry().sets[0]!.prs)
    expect(entry().sets[1]!.prs).toBeUndefined()

    // Editing a completed set re-checks it.
    store().updateSet(id, a!.id, { weightKg: 90 })
    await waitUntil(() => !entry().sets[0]!.prs)
    expect(entry().sets[0]!.prs).toBeUndefined()
  })

  it('flags nothing on the first ever session of an exercise', async () => {
    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
    store().updateSet(entry().id, entry().sets[0]!.id, { weightKg: 100, reps: 5 })
    store().completeSet(entry().id, entry().sets[0]!.id)
    await recordsRepo.bests(BENCH)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(entry().sets[0]!.prs).toBeUndefined()
  })
})

describe('persistence', () => {
  it('writes every change to localStorage and restores it', async () => {
    await store().startEmpty({ name: 'Persisted' })
    await store().addExercises([ex(BENCH)])
    const { id } = entry()
    store().updateSet(id, entry().sets[0]!.id, { weightKg: 100, reps: 5 })
    store().completeSet(id, entry().sets[0]!.id)
    store().minimise()
    const saved = JSON.parse(localStorage.getItem(ACTIVE_WORKOUT_STORAGE_KEY)!)
    expect(saved.version).toBe(1)
    expect(saved.state.workout.name).toBe('Persisted')
    expect(saved.state.workout.exercises[0].sets[0]).toMatchObject({ weightKg: 100, reps: 5, done: true })
    expect(saved.state.rest.endsAt).toBe(NOW + 120_000)
    expect(saved.state.minimised).toBe(true)
    // Only data is stored, not the actions.
    expect(Object.keys(saved.state).sort()).toEqual(['minimised', 'rest', 'workout'])

    // Simulate a crash: memory is wiped, storage survives.
    const snapshot = workout()
    useActiveWorkout.setState({ workout: null, rest: null, minimised: false })
    localStorage.setItem(ACTIVE_WORKOUT_STORAGE_KEY, JSON.stringify(saved))
    await useActiveWorkout.persist.rehydrate()
    expect(workout()).toEqual(snapshot)
    expect(store().minimised).toBe(true)
    expect(store().rest?.endsAt).toBe(NOW + 120_000)
    // The restored workout is fully usable.
    store().completeSet(id, entry().sets[1]!.id)
    expect(entry().sets[1]!.done).toBe(true)
  })

  it('drops a rest timer that ran out while the app was closed', async () => {
    await store().startEmpty()
    await store().addExercises([ex(BENCH)])
    store().completeSet(entry().id, entry().sets[0]!.id)
    const saved = localStorage.getItem(ACTIVE_WORKOUT_STORAGE_KEY)!
    useActiveWorkout.setState({ workout: null, rest: null })
    localStorage.setItem(ACTIVE_WORKOUT_STORAGE_KEY, saved)
    vi.setSystemTime(NOW + 3_600_000)
    await useActiveWorkout.persist.rehydrate()
    expect(store().workout).not.toBeNull()
    expect(store().rest).toBeNull()
    expect(selectElapsedSec(store())).toBe(3600)
  })

  it('starts clean when storage is empty or holds no workout', async () => {
    await useActiveWorkout.persist.rehydrate()
    expect(store()).toMatchObject({ workout: null, rest: null, minimised: false })
    localStorage.setItem(ACTIVE_WORKOUT_STORAGE_KEY, JSON.stringify({ state: { workout: null, rest: { endsAt: NOW + 5000 }, minimised: true }, version: 1 }))
    await useActiveWorkout.persist.rehydrate()
    expect(store()).toMatchObject({ workout: null, rest: null, minimised: false })
  })

  it('minimises and resumes only with a workout', async () => {
    store().minimise()
    expect(store().minimised).toBe(false)
    await store().startEmpty()
    store().minimise()
    expect(store().minimised).toBe(true)
    store().resume()
    expect(store().minimised).toBe(false)
  })
})
