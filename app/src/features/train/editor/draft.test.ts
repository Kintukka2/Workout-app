import { describe, expect, it } from 'vitest'
import type { SetTemplate } from '@/data/types'
import { makeExercise, makeRoutine, makeRoutineExercise, makeSetTemplate } from '@/test/factories'
import { planRoutineDurationSec } from '@/domain/routineDuration'
import {
  draftDurationSec,
  draftOf,
  emptyDraft,
  entryFor,
  patchSet,
  sameDraft,
  setLabels,
  withEntry,
  withField,
  withoutSet,
  withSetPatched,
  withWarmupCount,
  withWorkingSetCount,
  workingSetsUniform,
} from './draft'

const warmup = (overrides: Partial<SetTemplate> = {}): SetTemplate => ({ id: `w${Math.random()}`, type: 'warmup', ...overrides })
const types = (sets: readonly SetTemplate[]): string[] => sets.map((set) => set.type)

describe('draftDurationSec', () => {
  const prefs = { defaultRestSec: 120, warmupRestSec: 60 }
  const saved = [makeRoutineExercise('a', 3), makeRoutineExercise('b', 3)]
  const longer = [makeRoutineExercise('a', 4), makeRoutineExercise('b', 3)]

  it('goes by the plan for a new routine, and for one without two workouts to judge by', () => {
    expect(draftDurationSec(saved, undefined, prefs)).toBe(planRoutineDurationSec(saved, prefs))
    expect(draftDurationSec(longer, saved, prefs, [3000])).toBe(planRoutineDurationSec(longer, prefs))
  })

  it('reads as the routine usually takes while nothing has changed', () => {
    expect(draftDurationSec(saved, saved, prefs, [3000, 3600])).toBe(3300)
  })

  it('scales what the routine usually takes by how much the edit changes the plan', () => {
    const share = planRoutineDurationSec(longer, prefs) / planRoutineDurationSec(saved, prefs)
    expect(share).toBeGreaterThan(1)
    expect(draftDurationSec(longer, saved, prefs, [3000, 3600])).toBe(Math.round(3300 * share))
    expect(draftDurationSec([], saved, prefs, [3000, 3600])).toBe(0)
  })

  it('goes by the plan when the stored routine had nothing to scale from', () => {
    expect(draftDurationSec(saved, [], prefs, [3000, 3600])).toBe(planRoutineDurationSec(saved, prefs))
  })
})

describe('drafts', () => {
  it('starts from a routine, or empty in a folder', () => {
    const routine = makeRoutine([makeRoutineExercise('a')], { name: 'Upper A', folderId: 'f', note: 'Go heavy' })
    expect(draftOf(routine)).toEqual({ name: 'Upper A', folderId: 'f', note: 'Go heavy', exercises: routine.exercises })
    expect(draftOf(makeRoutine([]))).toMatchObject({ folderId: null, note: '' })
    expect(emptyDraft('f')).toEqual({ name: '', folderId: 'f', note: '', exercises: [] })
  })

  it('compares by content', () => {
    const draft = draftOf(makeRoutine([makeRoutineExercise('a')]))
    expect(sameDraft(draft, { ...draft, exercises: [...draft.exercises] })).toBe(true)
    expect(sameDraft(draft, { ...draft, name: 'Other' })).toBe(false)
  })
})

describe('entryFor', () => {
  const bench = makeExercise({ id: 'bench', mechanics: 'compound' })

  it('gives default sets for the kind of exercise', () => {
    const entry = entryFor(bench, undefined, { kind: 'double' })
    expect(entry.exerciseId).toBe('bench')
    expect(entry.sets).toHaveLength(3)
    expect(entry.sets[0]).toMatchObject({ type: 'normal', repsMin: 6, repsMax: 10 })
    expect(entry.restSec).toBeUndefined()
    expect(entry.progression).toBeUndefined()
  })

  it("carries the user's own rest and weight step for the exercise", () => {
    const entry = entryFor(bench, { restSec: 210, incrementKg: 1.25 }, { kind: 'double', missesBeforeReduce: 3 })
    expect(entry.restSec).toBe(210)
    expect(entry.progression).toEqual({ kind: 'double', missesBeforeReduce: 3, incrementKg: 1.25 })
  })

  it('leaves the rule alone when it has no weight step to set', () => {
    expect(entryFor(bench, { incrementKg: 1.25 }, { kind: 'rpe', targetRpe: 8 }).progression).toBeUndefined()
    expect(entryFor(bench, { incrementKg: 1.25 }, { kind: 'none' }).progression).toBeUndefined()
  })
})

describe('set counts', () => {
  const sets = [warmup(), makeSetTemplate({ repsMin: 6, repsMax: 8, targetRpe: 8 }), makeSetTemplate({ repsMin: 6, repsMax: 8, targetRpe: 8 })]

  it('adds working sets as copies of the last one, with their own ids', () => {
    const next = withWorkingSetCount(sets, 4, undefined)
    expect(types(next)).toEqual(['warmup', 'normal', 'normal', 'normal', 'normal'])
    expect(next[4]).toMatchObject({ repsMin: 6, repsMax: 8, targetRpe: 8 })
    expect(new Set(next.map((set) => set.id)).size).toBe(5)
  })

  it('removes working sets from the end and keeps the warm-ups', () => {
    expect(types(withWorkingSetCount(sets, 1, undefined))).toEqual(['warmup', 'normal'])
    expect(types(withWorkingSetCount(sets, 0, undefined))).toEqual(['warmup'])
  })

  it('falls back to the defaults of the exercise when there is no working set to copy', () => {
    const next = withWorkingSetCount([warmup()], 2, { tracking: 'duration' })
    expect(next[1]).toMatchObject({ type: 'normal', durationSec: 45 })
    expect(next).toHaveLength(3)
  })

  it('adds warm-ups without targets before the working sets, and removes the last ones', () => {
    const next = withWarmupCount(sets, 3)
    expect(types(next)).toEqual(['warmup', 'warmup', 'warmup', 'normal', 'normal'])
    expect(next[1]?.repsMin).toBeUndefined()
    expect(types(withWarmupCount(next, 0))).toEqual(['normal', 'normal'])
  })
})

describe('editing sets', () => {
  const a = makeSetTemplate({ repsMin: 6, repsMax: 8 })
  const b = makeSetTemplate({ repsMin: 6, repsMax: 8 })
  const w = warmup()
  const sets = [w, a, b]

  it('knows when the working sets all ask the same', () => {
    expect(workingSetsUniform(sets)).toBe(true)
    expect(workingSetsUniform([a, { ...b, repsMax: 10 }])).toBe(false)
    expect(workingSetsUniform([w])).toBe(true)
  })

  it('removes a target that is patched to undefined', () => {
    const next = patchSet({ ...a, targetWeightKg: 80 }, { targetWeightKg: undefined, targetRpe: 8 })
    expect('targetWeightKg' in next).toBe(false)
    expect(next.targetRpe).toBe(8)
    expect(next.id).toBe(a.id)
  })

  it('patches one set, or every working set', () => {
    const one = withSetPatched(sets, a.id, { repsMax: 10 })
    expect(one.map((set) => set.repsMax)).toEqual([undefined, 10, 8])
    const all = withSetPatched(sets, a.id, { repsMax: 10 }, true)
    expect(all.map((set) => set.repsMax)).toEqual([undefined, 10, 10])
    // A warm-up is only ever changed on its own.
    expect(withSetPatched(sets, w.id, { repsMin: 5, repsMax: 5 }, true).map((set) => set.repsMax)).toEqual([5, 8, 8])
  })

  it('changes the type of one set only, and keeps warm-ups first', () => {
    const next = withSetPatched(sets, b.id, { type: 'warmup' }, true)
    expect(next.map((set) => set.id)).toEqual([w.id, b.id, a.id])
    expect(types(next)).toEqual(['warmup', 'warmup', 'normal'])
    expect(types(withSetPatched(sets, w.id, { type: 'normal' }))).toEqual(['normal', 'normal', 'normal'])
  })

  it('removes a set and ignores an unknown one', () => {
    expect(withoutSet(sets, a.id).map((set) => set.id)).toEqual([w.id, b.id])
    expect(withSetPatched(sets, 'zzz', { repsMax: 1 })).toEqual(sets)
  })

  it('labels sets the way the table shows them', () => {
    expect(setLabels([w, a, { ...b, type: 'drop' }, makeSetTemplate({ type: 'failure' }), makeSetTemplate()])).toEqual(['W', '1', 'D', 'F', '3'])
  })
})

describe('entries', () => {
  it('updates one entry and sets or clears a field', () => {
    const entries = [makeRoutineExercise('a'), makeRoutineExercise('b')]
    const target = entries[1]?.id as string
    const next = withEntry(entries, target, (entry) => withField(entry, 'restSec', 90))
    expect(next[0]).toBe(entries[0])
    expect(next[1]?.restSec).toBe(90)
    const cleared = withField(withField(next[1] as (typeof next)[number], 'restSec', undefined), 'note', '')
    expect('restSec' in cleared).toBe(false)
    expect('note' in cleared).toBe(false)
  })
})
