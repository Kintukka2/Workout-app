import { beforeEach, describe, expect, it } from 'vitest'
import { useActiveWorkout, type ActiveSet } from '@/state'
import { resetDb } from '@/test/db'
import { makeExercise } from '@/test/factories'
import { columnsFor } from './fields'
import {
  addWarmups,
  applyTargets,
  canApplyTargets,
  emptyWorkoutName,
  fillFromPrevious,
  insertSets,
  pairSuperset,
  removeExercise,
  removeSet,
  restoreExercise,
  sessionEntries,
  setExerciseRest,
  tickSet,
} from './session'

const bench = makeExercise({ id: 'test-bench', name: 'Bench' })
const row = makeExercise({ id: 'test-row', name: 'Row' })
const curl = makeExercise({ id: 'test-curl', name: 'Curl' })
const dip = makeExercise({ id: 'test-dip', name: 'Dip' })
const columns = columnsFor('weight_reps', { units: { weight: 'kg', distance: 'km' }, incrementKg: 2.5 })

const store = () => useActiveWorkout.getState()
const entries = () => store().workout?.exercises ?? []
const entry = (index: number) => {
  const found = entries()[index]
  if (!found) throw new Error(`no entry ${index}`)
  return found
}
const order = () => entries().map((e) => e.exerciseId.replace('test-', ''))

beforeEach(async () => {
  await resetDb()
  store().discard()
  await store().startEmpty()
  await store().addExercises([bench, row, curl, dip])
})

describe('sets', () => {
  it('puts a removed set back where it was', () => {
    const id = entry(0).id
    const before = entry(0).sets.map((set) => set.id)
    const removed = removeSet(id, before[1] as string)
    expect(entry(0).sets.map((set) => set.id)).toEqual([before[0], before[2]])
    expect(removed?.index).toBe(1)
    insertSets(id, removed!.index, [removed!.set])
    expect(entry(0).sets.map((set) => set.id)).toEqual(before)
  })

  it('keeps a restored set done', () => {
    const id = entry(0).id
    const setId = entry(0).sets[0]!.id
    store().updateSet(id, setId, { weightKg: 60, reps: 8 })
    store().completeSet(id, setId)
    const removed = removeSet(id, setId)!
    insertSets(id, removed.index, [removed.set])
    expect(entry(0).sets[0]).toMatchObject({ id: setId, done: true, weightKg: 60, reps: 8 })
  })

  it('returns nothing for a set that is not there', () => {
    expect(removeSet(entry(0).id, 'nope')).toBeUndefined()
    expect(removeSet('nope', 'nope')).toBeUndefined()
  })

  it('completes a set with the placeholders it was showing', () => {
    const id = entry(0).id
    const setId = entry(0).sets[0]!.id
    store().updateSet(id, setId, { weightKg: 62.5 })
    tickSet(id, setId, { reps: 8 })
    expect(entry(0).sets[0]).toMatchObject({ done: true, weightKg: 62.5, reps: 8 })
    expect(store().rest).not.toBeNull()
  })

  it('clears a running rest when the last set of the workout is done', () => {
    for (const { id } of entries().slice(1)) store().removeExercise(id)
    const id = entry(0).id
    const [first, second, third] = entry(0).sets as [ActiveSet, ActiveSet, ActiveSet]
    tickSet(id, first.id, { weightKg: 60, reps: 8 })
    tickSet(id, second.id, { weightKg: 60, reps: 8 })
    expect(store().rest).not.toBeNull()
    tickSet(id, third.id, { weightKg: 60, reps: 8 })
    expect(store().rest).toBeNull()
  })

  it('fills a row from the previous session, effort excepted', () => {
    const id = entry(0).id
    const setId = entry(0).sets[0]!.id
    fillFromPrevious(id, setId, { id: 'p', type: 'normal', done: true, weightKg: 80, reps: 8, rpe: 9 }, columns)
    expect(entry(0).sets[0]).toMatchObject({ weightKg: 80, reps: 8, done: false })
    expect(entry(0).sets[0]?.rpe).toBeUndefined()
  })
})

describe('targets', () => {
  it('writes targets into open sets and leaves done ones alone', () => {
    const id = entry(0).id
    const [first, second, third] = entry(0).sets as [ActiveSet, ActiveSet, ActiveSet]
    for (const set of [first, second, third]) store().updateSet(id, set.id, { target: { weightKg: 80, repsMin: 6, repsMax: 10 } })
    store().updateSet(id, first.id, { weightKg: 77.5, reps: 9 })
    store().completeSet(id, first.id)
    store().updateSet(id, second.id, { weightKg: 75 })

    expect(canApplyTargets(entry(0), columns)).toBe(true)
    expect(applyTargets(id, columns)).toBe(2)
    expect(entry(0).sets.map((set) => [set.weightKg, set.reps])).toEqual([
      [77.5, 9],
      [80, 6],
      [80, 6],
    ])
    // Nothing left to apply.
    expect(canApplyTargets(entry(0), columns)).toBe(false)
    expect(applyTargets(id, columns)).toBe(0)
  })

  it('has nothing to apply without targets', () => {
    expect(canApplyTargets(entry(0), columns)).toBe(false)
  })
})

describe('warm-ups', () => {
  it('go in front of the working sets, after warm-ups already there', () => {
    const id = entry(0).id
    addWarmups(id, [{ weightKg: 20, reps: 10 }, { weightKg: 40, reps: 5 }])
    expect(entry(0).sets.map((set) => set.type)).toEqual(['warmup', 'warmup', 'normal', 'normal', 'normal'])
    expect(entry(0).sets[0]?.target).toEqual({ weightKg: 20, reps: 10 })
    expect(entry(0).sets[0]?.done).toBe(false)
    addWarmups(id, [{}])
    expect(entry(0).sets.map((set) => set.type)).toEqual(['warmup', 'warmup', 'warmup', 'normal', 'normal', 'normal'])
    expect(entry(0).sets[2]?.target).toBeUndefined()
  })
})

describe('exercises', () => {
  it('puts a removed exercise back in its place', () => {
    const removed = removeExercise(entry(1).id)!
    expect(order()).toEqual(['bench', 'curl', 'dip'])
    restoreExercise(removed)
    expect(order()).toEqual(['bench', 'row', 'curl', 'dip'])
    // Restoring twice does not duplicate it.
    restoreExercise(removed)
    expect(order()).toEqual(['bench', 'row', 'curl', 'dip'])
  })

  it('restores a superset the removal dissolved', () => {
    store().createSuperset([entry(0).id, entry(1).id])
    const removed = removeExercise(entry(1).id)!
    // A superset of one is dissolved by the store.
    expect(entry(0).supersetId).toBeUndefined()
    restoreExercise(removed)
    expect(entry(0).supersetId).toBeDefined()
    expect(entry(0).supersetId).toBe(entry(1).supersetId)
  })
})

describe('supersets', () => {
  it('bring the partners together behind the first member', () => {
    pairSuperset([entry(3).id, entry(0).id])
    expect(order()).toEqual(['bench', 'dip', 'row', 'curl'])
    expect(entry(0).supersetId).toBeDefined()
    expect(entry(0).supersetId).toBe(entry(1).supersetId)
    expect(entry(2).supersetId).toBeUndefined()
  })

  it('keep neighbours where they are and gather three at once', () => {
    pairSuperset([entry(1).id, entry(2).id])
    expect(order()).toEqual(['bench', 'row', 'curl', 'dip'])
    pairSuperset([entry(0).id, entry(2).id, entry(3).id])
    expect(order()).toEqual(['bench', 'curl', 'dip', 'row'])
    expect(new Set(entries().slice(0, 3).map((e) => e.supersetId)).size).toBe(1)
    // Row was left alone in its old superset, which the store dissolves.
    expect(entry(3).supersetId).toBeUndefined()
  })

  it('need at least two entries', () => {
    pairSuperset([entry(0).id])
    expect(entries().every((e) => e.supersetId === undefined)).toBe(true)
  })
})

describe('rest', () => {
  it('sets the rest of an exercise and clears per-set rests of its open sets', () => {
    const id = entry(0).id
    const [first, second] = entry(0).sets as [ActiveSet, ActiveSet]
    store().updateSet(id, first.id, { restSec: 200, weightKg: 60, reps: 5 })
    store().updateSet(id, second.id, { restSec: 200 })
    store().completeSet(id, first.id)
    setExerciseRest(id, 90)
    expect(entry(0).restSec).toBe(90)
    expect(entry(0).sets[0]?.restSec).toBe(200)
    expect(entry(0).sets[1]?.restSec).toBeUndefined()
    setExerciseRest(id, undefined)
    expect(entry(0).restSec).toBeUndefined()
  })
})

describe('sessionEntries', () => {
  it('describes the session as it stands, ticked or not', () => {
    const id = entry(0).id
    store().updateSet(id, entry(0).sets[0]!.id, { weightKg: 60, reps: 8 })
    store().setExerciseNote(id, 'Pause')
    store().createSuperset([entry(0).id, entry(1).id])
    const [first, second] = sessionEntries()
    expect(first).toMatchObject({ exerciseId: 'test-bench', note: 'Pause' })
    expect(first?.sets).toHaveLength(3)
    expect(first?.sets[0]).toMatchObject({ weightKg: 60, reps: 8, type: 'normal' })
    expect(first?.supersetId).toBe(second?.supersetId)
  })
})

describe('emptyWorkoutName', () => {
  it('names a workout by the time of day', () => {
    const at = (hour: number) => emptyWorkoutName(new Date(2026, 11, 12, hour, 30))
    expect([6, 12, 16, 20, 2].map(at)).toEqual([
      'Morning workout',
      'Midday workout',
      'Afternoon workout',
      'Evening workout',
      'Night workout',
    ])
  })
})
