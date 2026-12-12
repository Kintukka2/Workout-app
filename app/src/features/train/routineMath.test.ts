import { describe, expect, it } from 'vitest'
import type { SetTemplate } from '@/data/types'
import { makeExercise, makeRoutine, makeRoutineExercise, makeSetTemplate } from '@/test/factories'
import {
  countSets,
  entryPlanText,
  exerciseNames,
  groupLoads,
  muscleLevels,
  muscleLoads,
  repRangeText,
  routineMuscleSets,
  setTargetText,
  shortExerciseName,
  workingSetsText,
} from './routineMath'

const fmt = {
  weight: (kg: number) => `${kg} kg`,
  duration: (sec: number) => `${sec}s`,
  distance: (m: number) => `${m} m`,
}

const warmup = (overrides: Partial<SetTemplate> = {}): SetTemplate => makeSetTemplate({ type: 'warmup', repsMin: undefined, repsMax: undefined, ...overrides })

describe('countSets', () => {
  it('counts warm-ups apart from everything else', () => {
    const entries = [
      makeRoutineExercise('a', 3, { sets: [warmup(), warmup(), makeSetTemplate(), makeSetTemplate(), makeSetTemplate({ type: 'drop' })] }),
      makeRoutineExercise('b', 2),
    ]
    expect(countSets(entries)).toEqual({ working: 5, warmups: 2 })
  })

  it('is zero for an empty routine', () => {
    expect(countSets([])).toEqual({ working: 0, warmups: 0 })
  })
})

describe('muscles of a routine', () => {
  const index = new Map([
    ['bench', makeExercise({ id: 'bench', primary: ['chest'], secondary: ['triceps', 'front_delts'] })],
    ['row', makeExercise({ id: 'row', primary: ['lats', 'upper_back'], secondary: ['biceps'] })],
  ])
  const entries = [
    makeRoutineExercise('bench', 0, { sets: [warmup(), makeSetTemplate(), makeSetTemplate(), makeSetTemplate(), makeSetTemplate()] }),
    makeRoutineExercise('row', 3),
    makeRoutineExercise('gone', 3),
  ]
  const sets = routineMuscleSets(entries, index)

  it('counts a working set fully for primary muscles and half for secondary ones', () => {
    expect(sets.chest).toBe(4)
    expect(sets.triceps).toBe(2)
    expect(sets.lats).toBe(3)
    expect(sets.biceps).toBe(1.5)
    expect(sets.quads).toBe(0)
  })

  it('scales the levels to the most trained muscle', () => {
    const levels = muscleLevels(sets)
    expect(levels.chest).toBe(1)
    expect(levels.lats).toBe(0.75)
    expect(levels.quads).toBeUndefined()
    expect(muscleLevels(routineMuscleSets([], index))).toEqual({})
  })

  it('ranks groups and muscles by sets and leaves out what is not trained', () => {
    expect(groupLoads(sets)).toEqual([
      { group: 'back', sets: 6 },
      { group: 'chest', sets: 4 },
      { group: 'arms', sets: 3.5 },
      { group: 'shoulders', sets: 2 },
    ])
    expect(muscleLoads(sets)[0]).toEqual({ muscle: 'chest', sets: 4 })
    expect(muscleLoads(sets).every((load) => load.sets > 0)).toBe(true)
  })
})

describe('one-line targets', () => {
  it('writes a rep range, a fixed count, or nothing', () => {
    expect(repRangeText(6, 8)).toBe('6–8')
    expect(repRangeText(5, 5)).toBe('5')
    expect(repRangeText(undefined, 10)).toBe('10')
    expect(repRangeText(undefined, undefined)).toBeUndefined()
  })

  it('reads a set by how the exercise is tracked', () => {
    expect(setTargetText(makeSetTemplate({ repsMin: 6, repsMax: 8 }), 'weight_reps', fmt)).toBe('6–8')
    expect(setTargetText(makeSetTemplate({ durationSec: 45 }), 'duration', fmt)).toBe('45s')
    expect(setTargetText(makeSetTemplate({ distanceM: 2000, durationSec: 600 }), 'distance_duration', fmt)).toBe('2000 m in 600s')
    expect(setTargetText(makeSetTemplate({ distanceM: 20 }), 'weight_distance', fmt)).toBe('20 m')
    expect(setTargetText(makeSetTemplate({ repsMin: undefined, repsMax: undefined }), 'duration', fmt)).toBeUndefined()
  })

  it('folds matching working sets into a count and lists differing ones', () => {
    const same = [warmup(), makeSetTemplate({ repsMin: 6, repsMax: 8 }), makeSetTemplate({ repsMin: 6, repsMax: 8 })]
    expect(workingSetsText(same, 'weight_reps', fmt)).toBe('2 × 6–8')
    const pyramid = [makeSetTemplate({ repsMin: 8, repsMax: 10 }), makeSetTemplate({ repsMin: 6, repsMax: 8 }), makeSetTemplate({ repsMin: 4, repsMax: 6 })]
    expect(workingSetsText(pyramid, 'weight_reps', fmt)).toBe('8–10, 6–8, 4–6')
    const bare = [makeSetTemplate({ repsMin: undefined, repsMax: undefined }), makeSetTemplate({ repsMin: undefined, repsMax: undefined })]
    expect(workingSetsText(bare, 'weight_reps', fmt)).toBe('2 sets')
    expect(workingSetsText([warmup()], 'weight_reps', fmt)).toBe('No working sets')
  })

  it('puts warm-ups, working sets and rest on one line', () => {
    const sets = [warmup(), warmup(), makeSetTemplate({ repsMin: 6, repsMax: 8 }), makeSetTemplate({ repsMin: 6, repsMax: 8 })]
    expect(entryPlanText(sets, 'weight_reps', fmt, '3:00')).toBe('2 warm-up · 2 × 6–8 · rest 3:00')
    expect(entryPlanText(sets.slice(2), 'weight_reps', fmt)).toBe('2 × 6–8')
  })
})

describe('exercise names for previews', () => {
  it('drops the equipment in parentheses', () => {
    expect(shortExerciseName('Bench Press (Barbell)')).toBe('Bench Press')
    expect(shortExerciseName('Pull Up')).toBe('Pull Up')
    expect(shortExerciseName('(Barbell)')).toBe('(Barbell)')
  })

  it('lists each exercise once, in order, naming the ones that are gone', () => {
    const index = new Map([
      ['a', makeExercise({ id: 'a', name: 'Squat (Barbell)' })],
      ['b', makeExercise({ id: 'b', name: 'Plank' })],
    ])
    const routine = makeRoutine([makeRoutineExercise('a'), makeRoutineExercise('b'), makeRoutineExercise('a'), makeRoutineExercise('zzz')])
    expect(exerciseNames(routine, index)).toEqual(['Squat', 'Plank', 'Unknown exercise'])
  })
})
