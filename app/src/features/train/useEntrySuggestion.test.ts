import { beforeEach, describe, expect, it } from 'vitest'
import { buildRoutineExercise } from '@/data/builders'
import { ensureLibrary, peekExercise } from '@/data/library'
import { routinesRepo, settingsRepo, workoutsRepo } from '@/data/repos'
import type { Exercise } from '@/data/types'
import { useActiveWorkout } from '@/state'
import { resetDb } from '@/test/db'
import { at, makeWorkoutExercise } from '@/test/factories'
import { engineStepKg, suggestForEntry } from './useEntrySuggestion'

const exercise = (id: string): Exercise => {
  const found = peekExercise(id)
  if (!found) throw new Error(`${id} is not in the library`)
  return found
}

beforeEach(async () => {
  useActiveWorkout.getState().discard()
  await resetDb()
  await ensureLibrary()
})

describe('suggestForEntry', () => {
  it('previews exactly the targets the workout starts with', async () => {
    const routine = await routinesRepo.create({
      name: 'Preview check',
      exercises: [
        buildRoutineExercise(exercise('barbell-bench-press'), { sets: 3, repsMin: 6, repsMax: 8, warmups: 2 }),
        { ...buildRoutineExercise(exercise('barbell-squat'), { sets: 3, repsMin: 5, repsMax: 5 }), progression: { kind: 'linear', incrementKg: 5 } },
        buildRoutineExercise(exercise('pull-up'), { sets: 3, repsMin: 6, repsMax: 10 }),
        buildRoutineExercise(exercise('plank')),
        buildRoutineExercise(exercise('dumbbell-bicep-curl')), // never performed
      ],
    })

    // Two earlier sessions: the bench reached the top of its range, the squat was completed.
    for (const day of [1, 4]) {
      await workoutsRepo.saveFinished({
        name: 'Earlier',
        startedAt: at(2026, 6, day, 18),
        endedAt: at(2026, 6, day, 19),
        routineId: routine.id,
        exercises: [
          makeWorkoutExercise('barbell-bench-press', [
            [80, 8],
            [80, 8],
            [80, 8],
          ]),
          makeWorkoutExercise('barbell-squat', [
            [100, 5],
            [100, 5],
            [100, 5],
          ]),
          makeWorkoutExercise('pull-up', [
            [0, 9],
            [0, 8],
            [0, 7],
          ]),
          makeWorkoutExercise('plank', [{ id: `p${day}`, type: 'normal', durationSec: 50, done: true }]),
        ],
      })
    }

    const settings = await settingsRepo.get()
    expect(await useActiveWorkout.getState().startFromRoutine(routine.id)).toBe(true)
    const started = useActiveWorkout.getState().workout
    expect(started?.exercises).toHaveLength(routine.exercises.length)

    for (const [index, entry] of routine.exercises.entries()) {
      const history = await workoutsRepo.exerciseHistory(entry.exerciseId, { limit: 6 })
      const preview = suggestForEntry(entry, peekExercise(entry.exerciseId), history, settings)
      const active = started?.exercises[index]

      expect(active?.suggestion?.action, entry.exerciseId).toBe(preview.action)
      expect(active?.suggestion?.rule, entry.exerciseId).toBe(preview.rule)
      expect(
        active?.sets.map((set) => [set.type, set.target?.weightKg, set.target?.reps, set.target?.durationSec]),
        entry.exerciseId,
      ).toEqual(preview.sets.map((set) => [set.type, set.weightKg, set.reps, set.durationSec]))
    }

    // And the preview says what one would expect of these histories.
    const actions = started?.exercises.map((entry) => entry.suggestion?.action)
    expect(actions).toEqual(['add_weight', 'add_weight', 'add_reps', 'add_time', 'start'])
    const bench = started?.exercises[0]?.sets.filter((set) => set.type === 'normal').map((set) => set.target?.weightKg)
    expect(bench).toEqual([82.5, 82.5, 82.5])
    const squat = started?.exercises[1]?.sets.map((set) => set.target?.weightKg)
    expect(squat).toEqual([105, 105, 105])
  })

  it('uses the weight step of the equipment, or the one set for it in settings', async () => {
    const settings = await settingsRepo.get()
    expect(engineStepKg(exercise('barbell-bench-press'), settings)).toBe(2.5)
    expect(engineStepKg(exercise('dumbbell-bicep-curl'), settings)).toBe(2)
    expect(engineStepKg(undefined, settings)).toBe(2.5)
    const changed = await settingsRepo.update({ equipment: { incrementsKg: { barbell: 1.25 } } })
    expect(engineStepKg(exercise('barbell-bench-press'), changed)).toBe(1.25)
  })
})
