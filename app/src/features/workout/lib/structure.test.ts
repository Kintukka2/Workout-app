import { describe, expect, it } from 'vitest'
import type { Routine, SetType } from '@/data/types'
import { makeRoutine, makeRoutineExercise, makeSetTemplate } from '@/test/factories'
import { describeDiff, diffShape, routineUpdateExercises, shapeOf, type SessionEntry, type ShapeSource } from './structure'

const entry = (exerciseId: string, types: SetType[] | number = 3, supersetId?: string): ShapeSource => ({
  exerciseId,
  sets: (typeof types === 'number' ? Array.from({ length: types }, () => 'normal' as const) : types).map((type) => ({ type })),
  ...(supersetId !== undefined ? { supersetId } : {}),
})

let counter = 0
const session = (exerciseId: string, sets: number, extra: Partial<SessionEntry> = {}): SessionEntry => ({
  id: `e${++counter}`,
  exerciseId,
  sets: Array.from({ length: sets }, (_, i) => ({ id: `s${counter}-${i}`, type: 'normal' as const })),
  ...extra,
})

describe('shapeOf', () => {
  it('counts working sets and warm-ups apart', () => {
    expect(shapeOf([entry('bench', ['warmup', 'warmup', 'normal', 'normal', 'drop', 'failure'], 'a')])).toEqual([
      { exerciseId: 'bench', work: 4, warmups: 2, superset: 'a' },
    ])
  })
})

describe('diffShape', () => {
  const before = shapeOf([entry('bench'), entry('row'), entry('press')])

  it('sees no change in an untouched session', () => {
    const diff = diffShape(before, shapeOf([entry('bench'), entry('row'), entry('press')]))
    expect(diff.changed).toBe(false)
  })

  it('ignores warm-up sets, which the routine keeps to itself', () => {
    const diff = diffShape(before, shapeOf([entry('bench', ['warmup', 'warmup', 'normal', 'normal', 'normal']), entry('row'), entry('press')]))
    expect(diff.changed).toBe(false)
  })

  it('finds added and removed exercises', () => {
    const diff = diffShape(before, shapeOf([entry('bench'), entry('press'), entry('curl')]))
    expect(diff).toMatchObject({ changed: true, added: ['curl'], removed: ['row'], sets: [], reordered: false })
  })

  it('finds a changed number of working sets', () => {
    const diff = diffShape(before, shapeOf([entry('bench', 4), entry('row', 2), entry('press')]))
    expect(diff.sets).toEqual([
      { exerciseId: 'bench', from: 3, to: 4 },
      { exerciseId: 'row', from: 3, to: 2 },
    ])
    expect(diff.reordered).toBe(false)
  })

  it('finds a new order, but not one caused by an addition or a removal', () => {
    expect(diffShape(before, shapeOf([entry('row'), entry('bench'), entry('press')])).reordered).toBe(true)
    expect(diffShape(before, shapeOf([entry('curl'), entry('bench'), entry('row'), entry('press')])).reordered).toBe(false)
    expect(diffShape(before, shapeOf([entry('bench'), entry('press')])).reordered).toBe(false)
  })

  it('pairs a repeated exercise by position', () => {
    const twice = shapeOf([entry('bench', 3), entry('row'), entry('bench', 2)])
    expect(diffShape(twice, shapeOf([entry('bench', 3), entry('row'), entry('bench', 2)])).changed).toBe(false)
    expect(diffShape(twice, shapeOf([entry('bench', 3), entry('row')])).removed).toEqual(['bench'])
    expect(diffShape(twice, shapeOf([entry('bench', 3), entry('row'), entry('bench', 4)])).sets).toEqual([
      { exerciseId: 'bench', from: 2, to: 4 },
    ])
  })

  it('finds a change of superset grouping, whatever the ids are called', () => {
    const paired = shapeOf([entry('bench', 3, 'x'), entry('row', 3, 'x'), entry('press')])
    expect(diffShape(paired, shapeOf([entry('bench', 3, 'y'), entry('row', 3, 'y'), entry('press')])).changed).toBe(false)
    expect(diffShape(paired, shapeOf([entry('bench'), entry('row'), entry('press')])).supersets).toBe(true)
    expect(diffShape(before, shapeOf([entry('bench'), entry('row', 3, 'z'), entry('press', 3, 'z')])).supersets).toBe(true)
  })

  it('does not call it a superset change when a partner was removed', () => {
    const paired = shapeOf([entry('bench', 3, 'x'), entry('row', 3, 'x')])
    const diff = diffShape(paired, shapeOf([entry('bench')]))
    expect(diff.removed).toEqual(['row'])
    expect(diff.supersets).toBe(false)
  })
})

describe('describeDiff', () => {
  it('lists the changes in plain words', () => {
    const names: Record<string, string> = { bench: 'Bench Press', row: 'Barbell Row', curl: 'Curl' }
    const diff = diffShape(shapeOf([entry('bench'), entry('row')]), shapeOf([entry('curl'), entry('bench', 1)]))
    expect(describeDiff(diff, (id) => names[id] ?? id)).toEqual(['Added Curl', 'Removed Barbell Row', 'Bench Press: 1 set, was 3'])
  })
})

describe('routineUpdateExercises', () => {
  const routine: Routine = makeRoutine([
    makeRoutineExercise('bench', 3, {
      sets: [makeSetTemplate({ type: 'warmup' }), makeSetTemplate(), makeSetTemplate(), makeSetTemplate()],
    }),
    makeRoutineExercise('row', 3),
    makeRoutineExercise('press', 3),
  ])
  const baseline = shapeOf(routine.exercises)
  const working = (sets: readonly { type: SetType }[]) => sets.filter((s) => s.type !== 'warmup').length

  it('keeps the planned set counts of exercises that were not touched', () => {
    const out = routineUpdateExercises(routine, baseline, [session('bench', 3), session('row', 3), session('press', 3)])
    expect(out.map((e) => [e.exerciseId, working(e.sets)])).toEqual([
      ['bench', 3],
      ['row', 3],
      ['press', 3],
    ])
    expect(out.every((e) => e.sets.every((s) => s.done))).toBe(true)
  })

  it('moves a set count by as much as the session moved it', () => {
    const out = routineUpdateExercises(routine, baseline, [session('bench', 4), session('row', 2), session('press', 3)])
    expect(out.map((e) => working(e.sets))).toEqual([4, 2, 3])
  })

  it('does not shrink the routine after a lighter week that started with fewer sets', () => {
    // The program week took a set off every exercise before the session began.
    const deload = baseline.map((shape) => ({ ...shape, work: shape.work - 1 }))
    const out = routineUpdateExercises(routine, deload, [session('bench', 2), session('row', 2), session('press', 2), session('curl', 2)])
    expect(out.map((e) => [e.exerciseId, working(e.sets)])).toEqual([
      ['bench', 3],
      ['row', 3],
      ['press', 3],
      ['curl', 2],
    ])
  })

  it('never plans fewer than one set', () => {
    const out = routineUpdateExercises(routine, baseline, [session('bench', 0)])
    expect(working(out[0]?.sets ?? [])).toBe(1)
  })

  it('adds a new exercise with what was typed, or with its targets', () => {
    const added: SessionEntry = {
      id: 'new',
      exerciseId: 'curl',
      restSec: 60,
      sets: [
        { id: 'c1', type: 'normal', weightKg: 14, reps: 12 },
        { id: 'c2', type: 'normal', target: { weightKg: 14, repsMin: 10 } },
      ],
    }
    const out = routineUpdateExercises(routine, baseline, [session('bench', 3), added])
    expect(out.map((e) => e.exerciseId)).toEqual(['bench', 'curl'])
    expect(out[1]).toMatchObject({
      restSec: 60,
      sets: [
        { weightKg: 14, reps: 12, done: true },
        { weightKg: 14, reps: 10, done: true },
      ],
    })
  })

  it('follows the order and the supersets of the session', () => {
    const out = routineUpdateExercises(routine, baseline, [
      session('row', 3, { supersetId: 's' }),
      session('press', 3, { supersetId: 's' }),
      session('bench', 3),
    ])
    expect(out.map((e) => e.exerciseId)).toEqual(['row', 'press', 'bench'])
    expect(out.map((e) => e.supersetId)).toEqual(['s', 's', undefined])
  })
})
