import { describe, expect, it } from 'vitest'
import type { WorkoutSet } from '@/data/types'
import type { ActiveSet } from '@/state'
import { columnsFor } from './fields'
import { acceptPatch, hasValues, matchPrevious, plannedRpe, previousPatch, rowHints, targetPatch } from './previous'

let counter = 0
const done = (type: WorkoutSet['type'], weightKg?: number, reps?: number): WorkoutSet => ({
  id: `p${++counter}`,
  type,
  done: true,
  ...(weightKg !== undefined ? { weightKg } : {}),
  ...(reps !== undefined ? { reps } : {}),
})
const open = (type: ActiveSet['type'], extra: Partial<ActiveSet> = {}): ActiveSet => ({
  id: `a${++counter}`,
  type,
  done: false,
  ...extra,
})

const columns = columnsFor('weight_reps', { units: { weight: 'kg', distance: 'km' }, incrementKg: 2.5 })
const withRpe = columnsFor('weight_reps', { units: { weight: 'kg', distance: 'km' }, incrementKg: 2.5, showRpe: true })

describe('matchPrevious', () => {
  it('pairs sets by kind and position within the kind', () => {
    const previous = [done('warmup', 40, 10), done('normal', 80, 8), done('normal', 80, 7), done('drop', 60, 10)]
    const current = [open('warmup'), open('warmup'), open('normal'), open('drop'), open('normal'), open('normal')]
    const matches = matchPrevious(current, previous)
    expect(matches.map((m) => m?.id)).toEqual([previous[0]?.id, undefined, previous[1]?.id, previous[3]?.id, previous[2]?.id, undefined])
  })

  it('treats a set to failure as a working set', () => {
    const previous = [done('normal', 80, 8), done('failure', 80, 6)]
    const matches = matchPrevious([open('failure'), open('normal')], previous)
    expect(matches.map((m) => m?.reps)).toEqual([8, 6])
  })

  it('has nothing to show for an exercise never done before', () => {
    expect(matchPrevious([open('normal'), open('normal')], undefined)).toEqual([undefined, undefined])
    expect(matchPrevious([open('normal')], null)).toEqual([undefined])
    expect(matchPrevious([open('normal')], [])).toEqual([undefined])
  })
})

describe('rowHints', () => {
  it('prefers the target over the previous session', () => {
    const sets = [open('normal', { target: { weightKg: 82.5, reps: 6, repsMin: 6, repsMax: 10 } })]
    expect(rowHints(sets, 0, done('normal', 80, 10))).toMatchObject({ weightKg: 82.5, reps: 6 })
  })

  it('falls back to the bottom of the rep range, then to the previous set', () => {
    expect(rowHints([open('normal', { target: { repsMin: 8, repsMax: 12 } })], 0, undefined)).toEqual({ reps: 8 })
    expect(rowHints([open('normal')], 0, done('normal', 80, 9))).toEqual({ weightKg: 80, reps: 9 })
    expect(rowHints([open('normal', { target: { reps: 8 } })], 0, done('normal', 80, 9))).toEqual({ weightKg: 80, reps: 8 })
  })

  it('carries a changed weight down to later sets planned at the same weight', () => {
    const target = { weightKg: 80, reps: 8 }
    const sets = [open('normal', { target, weightKg: 82.5, reps: 8 }), open('normal', { target }), open('normal', { target })]
    expect(rowHints(sets, 1, undefined).weightKg).toBe(82.5)
    expect(rowHints(sets, 2, undefined).weightKg).toBe(82.5)
    // Reps are not carried: they differ from set to set by nature.
    expect(rowHints(sets, 1, undefined).reps).toBe(8)
  })

  it('carries from the nearest earlier set that has a weight', () => {
    const target = { weightKg: 80 }
    const sets = [
      open('normal', { target, weightKg: 82.5 }),
      open('normal', { target, weightKg: 85 }),
      open('normal', { target }),
    ]
    expect(rowHints(sets, 2, undefined).weightKg).toBe(85)
  })

  it('leaves a pyramid alone', () => {
    const sets = [
      open('normal', { target: { weightKg: 80 }, weightKg: 82.5 }),
      open('normal', { target: { weightKg: 90 } }),
    ]
    expect(rowHints(sets, 1, undefined).weightKg).toBe(90)
  })

  it('does not carry a warm-up weight into the working sets, or the other way round', () => {
    const sets = [
      open('warmup', { weightKg: 40 }),
      open('normal', { target: { weightKg: 80 } }),
      open('warmup'),
      open('normal'),
    ]
    expect(rowHints(sets, 1, undefined).weightKg).toBe(80)
    expect(rowHints(sets, 2, undefined).weightKg).toBe(40)
    expect(rowHints(sets, 3, undefined).weightKg).toBeUndefined()
  })

  it('carries into a set that has no plan of its own', () => {
    const sets = [open('normal', { weightKg: 60, reps: 12 }), open('normal')]
    expect(rowHints(sets, 1, done('normal', 55, 12))).toEqual({ weightKg: 60, reps: 12 })
  })

  it('falls back to the set before it when the exercise is new', () => {
    // No target and no previous session: the first set done is all there is to go on.
    const sets = [open('normal', { weightKg: 60, reps: 8 }), open('normal'), open('normal')]
    expect(rowHints(sets, 1, undefined)).toEqual({ weightKg: 60, reps: 8 })
    expect(rowHints(sets, 2, undefined)).toEqual({ weightKg: 60, reps: 8 })
    const holds = [open('normal', { durationSec: 45 }), open('normal')]
    expect(rowHints(holds, 1, undefined)).toEqual({ durationSec: 45 })
  })

  it('prefers a target or the previous session over the set before it', () => {
    const sets = [open('normal', { weightKg: 60, reps: 12 }), open('normal', { target: { repsMin: 8 } }), open('normal')]
    expect(rowHints(sets, 1, undefined).reps).toBe(8)
    expect(rowHints(sets, 2, done('normal', 60, 10)).reps).toBe(10)
  })

  it('never suggests an effort: not from another set, the last session or the target', () => {
    const sets = [open('normal', { weightKg: 60, reps: 8, rpe: 9 }), open('normal', { target: { rpe: 8 } })]
    expect(rowHints(sets, 1, { ...done('normal', 60, 8), rpe: 7 }).rpe).toBeUndefined()
  })

  it('is empty for an index outside the list', () => {
    expect(rowHints([], 0, undefined)).toEqual({})
  })
})

describe('plannedRpe', () => {
  it('is the target effort of an exercise that came with a plan', () => {
    expect(plannedRpe({ suggestion: {} }, { target: { rpe: 8 } })).toBe(8)
    expect(plannedRpe({ suggestion: {} }, { target: { reps: 8 } })).toBeUndefined()
  })
  it('ignores an effort that was only copied from the last session', () => {
    expect(plannedRpe({}, { target: { rpe: 8 } })).toBeUndefined()
    expect(plannedRpe({}, undefined)).toBeUndefined()
  })
})

describe('patches', () => {
  it('accepts placeholders only into empty fields', () => {
    const hints = { weightKg: 82.5, reps: 8, rpe: 8 }
    expect(acceptPatch({}, hints, columns)).toEqual({ weightKg: 82.5, reps: 8 })
    expect(acceptPatch({ weightKg: 85 }, hints, columns)).toEqual({ reps: 8 })
    expect(acceptPatch({ weightKg: 85, reps: 6 }, hints, columns)).toEqual({})
  })

  it('never accepts an effort, even when the column is shown', () => {
    expect(acceptPatch({}, { weightKg: 80, reps: 8, rpe: 8 }, withRpe)).toEqual({ weightKg: 80, reps: 8 })
  })

  it('accepts only what the row has columns for', () => {
    const reps = columnsFor('bodyweight_reps', { units: { weight: 'kg', distance: 'km' }, incrementKg: 2.5 })
    expect(acceptPatch({}, { weightKg: 80, reps: 12 }, reps)).toEqual({ reps: 12 })
  })

  it('copies a previous set and writes out a target', () => {
    expect(previousPatch({ weightKg: 80, reps: 8, rpe: 9 }, withRpe)).toEqual({ weightKg: 80, reps: 8 })
    expect(targetPatch({ weightKg: 82.5, repsMin: 6, repsMax: 10 }, columns)).toEqual({ weightKg: 82.5, reps: 6 })
    expect(targetPatch({ weightKg: 82.5, reps: 7, repsMin: 6 }, columns)).toEqual({ weightKg: 82.5, reps: 7 })
    expect(targetPatch(undefined, columns)).toEqual({})
  })

  it('knows an untouched row from one with values', () => {
    expect(hasValues({}, columns)).toBe(false)
    expect(hasValues({ reps: 8 }, columns)).toBe(true)
    expect(hasValues({ durationSec: 30 }, columns)).toBe(false)
  })
})
