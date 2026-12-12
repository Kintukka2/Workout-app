import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/data/db'
import { PROGRAM_TEMPLATES } from '@/data/library/programs'
import { STAPLE_EXERCISES } from '@/data/library/staples'
import { __setBuiltInForTests } from '@/data/library/store'
import { kgToLb } from '@/domain/units'
import { resetDb } from '@/test/db'
import { at, makeRoutineExercise, makeSet, makeWorkout, makeWorkoutExercise, resetFactoryIds } from '@/test/factories'
import {
  bodyRepo,
  cardioRepo,
  checkinsRepo,
  exercisesRepo,
  foldersRepo,
  foodsRepo,
  goalsRepo,
  labsRepo,
  metaRepo,
  RecordNotFoundError,
  nutritionRepo,
  programsRepo,
  routinesRepo,
  scansRepo,
  settingsRepo,
  workoutsRepo,
} from './index'

beforeEach(async () => {
  resetFactoryIds()
  await resetDb()
  __setBuiltInForTests(STAPLE_EXERCISES)
})
afterAll(() => __setBuiltInForTests())

describe('settingsRepo', () => {
  it('returns complete defaults before anything is stored', async () => {
    const settings = await settingsRepo.get()
    expect(settings).toMatchObject({
      id: 'settings',
      units: { weight: 'kg', length: 'cm', distance: 'km', energy: 'kcal', volume: 'ml' },
      profile: { goals: [], trainingDaysPerWeek: 3 },
      restTimer: { autoStart: true, defaultSec: 120, warmupSec: 60, stepSec: 15 },
      haptics: true,
      sound: true,
      weekStartsOn: 1,
      e1rmFormula: 'epley',
      defaultProgression: { kind: 'double' },
    })
    expect(settings.onboardedAt).toBeUndefined()
    expect(settings.equipment.bars[0]).toMatchObject({ id: 'olympic', weightKg: 20 })
    expect(settings.equipment.plates.map((p) => p.weightKg)).toEqual([25, 20, 15, 10, 5, 2.5, 1.25])
    expect(await db.settings.count()).toBe(0)
  })

  it('merges groups key by key and replaces the rest', async () => {
    await settingsRepo.update({ profile: { sex: 'male', birthYear: 1990 }, haptics: false })
    const next = await settingsRepo.update({ profile: { heightCm: 181 }, restTimer: { defaultSec: 150 } })
    expect(next.profile).toEqual({ goals: [], trainingDaysPerWeek: 3, sex: 'male', birthYear: 1990, heightCm: 181 })
    expect(next.restTimer.defaultSec).toBe(150)
    expect(next.restTimer.warmupSec).toBe(60)
    expect(next.haptics).toBe(false)
    expect(next.updatedAt).toBeGreaterThan(0)
    expect(await settingsRepo.get()).toEqual(next)
  })

  it('replaces arrays and the progression rule wholesale', async () => {
    const next = await settingsRepo.update({
      profile: { goals: ['strength', 'hypertrophy'] },
      defaultProgression: { kind: 'linear', incrementKg: 5 },
      equipment: { plates: [{ weightKg: 20, count: 4 }] },
    })
    expect(next.profile.goals).toEqual(['strength', 'hypertrophy'])
    expect(next.defaultProgression).toEqual({ kind: 'linear', incrementKg: 5 })
    expect(next.equipment.plates).toEqual([{ weightKg: 20, count: 4 }])
    expect(next.equipment.bars).toHaveLength(4)
  })

  it('swaps an untouched plate set when the weight unit changes', async () => {
    const lb = await settingsRepo.setWeightUnit('lb')
    expect(lb.units.weight).toBe('lb')
    expect(lb.equipment.plates.map((p) => Math.round(kgToLb(p.weightKg) * 10) / 10)).toEqual([45, 35, 25, 10, 5, 2.5])
    expect(kgToLb(lb.equipment.bars[0]!.weightKg)).toBeCloseTo(45, 9)
    const back = await settingsRepo.setWeightUnit('kg')
    expect(back.equipment.plates[0]?.weightKg).toBe(25)
  })

  it('keeps a customised plate set when the weight unit changes', async () => {
    await settingsRepo.update({ equipment: { plates: [{ weightKg: 20, count: 2 }] } })
    const lb = await settingsRepo.setWeightUnit('lb')
    expect(lb.equipment.plates).toEqual([{ weightKg: 20, count: 2 }])
  })

  it('records onboarding and resets', async () => {
    expect((await settingsRepo.completeOnboarding()).onboardedAt).toBeGreaterThan(0)
    await settingsRepo.reset()
    expect((await settingsRepo.get()).onboardedAt).toBeUndefined()
  })
})

describe('exercisesRepo', () => {
  it('creates custom exercises with defaults', async () => {
    const exercise = await exercisesRepo.createCustom({ name: 'Zercher Carry', equipment: 'barbell', primary: ['abs'] })
    expect(exercise).toMatchObject({ isCustom: true, category: 'strength', tracking: 'weight_reps', secondary: [], instructions: [] })
    expect(exercise.id).toMatch(/^custom_[a-z0-9]{16}$/)
    expect(await exercisesRepo.listCustom()).toEqual([exercise])
  })

  it('patches a custom exercise and overrides a built-in one', async () => {
    const custom = await exercisesRepo.createCustom({ name: 'Sled', equipment: 'other', primary: ['quads'] })
    expect((await exercisesRepo.update(custom.id, { name: 'Sled Push' })).name).toBe('Sled Push')
    const edited = await exercisesRepo.update('plank', { name: 'Plank (strict)' })
    expect(edited).toMatchObject({ id: 'plank', name: 'Plank (strict)', tracking: 'duration' })
    expect((await db.exercises.get('plank'))?.name).toBe('Plank (strict)')
    await exercisesRepo.restoreBuiltIn('plank')
    expect(await db.exercises.get('plank')).toBeUndefined()
    await expect(exercisesRepo.update('nope', { name: 'x' })).rejects.toBeInstanceOf(RecordNotFoundError)
  })

  it('deletes an unused custom exercise and archives a used one', async () => {
    const unused = await exercisesRepo.createCustom({ name: 'A', equipment: 'other', primary: ['abs'] })
    const used = await exercisesRepo.createCustom({ name: 'B', equipment: 'other', primary: ['abs'] })
    const inRoutine = await exercisesRepo.createCustom({ name: 'C', equipment: 'other', primary: ['abs'] })
    await workoutsRepo.saveFinished({ name: 'W', startedAt: at(2026, 1, 1), endedAt: at(2026, 1, 1, 13), exercises: [makeWorkoutExercise(used.id, [[10, 10]])] })
    await routinesRepo.create({ name: 'R', exercises: [makeRoutineExercise(inRoutine.id)] })
    expect(await exercisesRepo.remove(unused.id)).toBe('deleted')
    expect(await exercisesRepo.remove(used.id)).toBe('archived')
    expect(await exercisesRepo.remove(inRoutine.id)).toBe('archived')
    expect(await exercisesRepo.remove('missing')).toBe('missing')
    expect((await db.exercises.get(used.id))?.archived).toBe(true)
    await exercisesRepo.setArchived(used.id, false)
    expect((await db.exercises.get(used.id))?.archived).toBe(false)
  })

  it('stores favourites, hidden flags and notes without losing the others', async () => {
    await exercisesRepo.setFavorite('plank', true)
    await exercisesRepo.setHidden('plank', true)
    await exercisesRepo.setNote('plank', '  squeeze glutes ')
    expect(await exercisesRepo.getMeta('plank')).toEqual({ exerciseId: 'plank', favorite: true, hidden: true, note: 'squeeze glutes' })
    await exercisesRepo.setNote('plank', '')
    expect((await exercisesRepo.getMeta('plank'))?.note).toBeUndefined()
  })

  it('recounts usage from workouts', async () => {
    await db.workouts.bulkPut([
      makeWorkout([makeWorkoutExercise('plank', [makeSet()])], { startedAt: at(2026, 1, 1) }),
      makeWorkout([makeWorkoutExercise('plank', [makeSet()])], { startedAt: at(2026, 1, 5) }),
    ])
    await db.exerciseMeta.bulkPut([
      { exerciseId: 'plank', favorite: true, useCount: 99 },
      { exerciseId: 'running', useCount: 5, lastUsedAt: 1 },
    ])
    await exercisesRepo.rebuildUsage()
    expect(await exercisesRepo.getMeta('plank')).toEqual({ exerciseId: 'plank', favorite: true, useCount: 2, lastUsedAt: at(2026, 1, 5) })
    expect(await exercisesRepo.getMeta('running')).toEqual({ exerciseId: 'running' })
  })
})

describe('routinesRepo and foldersRepo', () => {
  it('creates routines in order and lists them', async () => {
    const a = await routinesRepo.create({ name: 'A' })
    const b = await routinesRepo.create({ name: 'B' })
    const folder = await foldersRepo.create('Split')
    const c = await routinesRepo.create({ name: 'C', folderId: folder.id })
    expect([a.order, b.order, c.order]).toEqual([0, 1, 0])
    expect(a.exercises).toEqual([])
    expect((await routinesRepo.list()).map((r) => r.name).sort()).toEqual(['A', 'B', 'C'])
    expect(await routinesRepo.get(a.id)).toEqual(a)
  })

  it('updates, archives and removes', async () => {
    const routine = await routinesRepo.create({ name: 'A' })
    const next = await routinesRepo.update(routine.id, { name: 'A2', note: 'heavy' })
    expect(next).toMatchObject({ name: 'A2', note: 'heavy', createdAt: routine.createdAt })
    await routinesRepo.setArchived(routine.id, true)
    expect(await routinesRepo.list()).toEqual([])
    expect(await routinesRepo.list({ includeArchived: true })).toHaveLength(1)
    await routinesRepo.remove(routine.id)
    expect(await routinesRepo.get(routine.id)).toBeUndefined()
    await expect(routinesRepo.update('missing', { name: 'x' })).rejects.toThrow('Routine missing does not exist')
  })

  it('duplicates with fresh ids and intact supersets', async () => {
    const source = await routinesRepo.create({
      name: 'Upper',
      note: 'n',
      exercises: [
        makeRoutineExercise('barbell-bench-press', 3, { supersetId: 's1' }),
        makeRoutineExercise('barbell-bent-over-row', 3, { supersetId: 's1' }),
        makeRoutineExercise('plank', 2),
      ],
    })
    const copy = await routinesRepo.duplicate(source.id)
    expect(copy).toMatchObject({ name: 'Upper copy', note: 'n', order: 1 })
    expect(copy.exercises.map((e) => e.exerciseId)).toEqual(source.exercises.map((e) => e.exerciseId))
    const ids = (r: typeof source): string[] => r.exercises.flatMap((e) => [e.id, ...e.sets.map((s) => s.id)])
    expect(ids(copy).some((id) => ids(source).includes(id))).toBe(false)
    expect(copy.exercises[0]!.supersetId).toBe(copy.exercises[1]!.supersetId)
    expect(copy.exercises[0]!.supersetId).not.toBe('s1')
    expect(copy.exercises[2]!.supersetId).toBeUndefined()
  })

  it('moves and reorders', async () => {
    const folder = await foldersRepo.create('Split')
    const a = await routinesRepo.create({ name: 'A' })
    const b = await routinesRepo.create({ name: 'B' })
    const c = await routinesRepo.create({ name: 'C' })
    await routinesRepo.reorder([c.id, a.id, b.id])
    expect((await routinesRepo.list()).map((r) => r.name)).toEqual(['C', 'A', 'B'])
    const moved = await routinesRepo.move(a.id, folder.id)
    expect(moved).toMatchObject({ folderId: folder.id, order: 0 })
    expect((await routinesRepo.move(a.id, null)).folderId).toBeNull()
  })

  it('hides program routines on request', async () => {
    await routinesRepo.create({ name: 'Mine' })
    await routinesRepo.create({ name: 'Program day', programId: 'p1' })
    expect((await routinesRepo.list({ includeProgram: false })).map((r) => r.name)).toEqual(['Mine'])
    expect(await routinesRepo.list()).toHaveLength(2)
  })

  it('creates a routine from a workout', async () => {
    const workout = makeWorkout(
      [
        makeWorkoutExercise('barbell-bench-press', [makeSet(60, 8, { type: 'warmup' }), [100, 5], [100, 4]], { restSec: 150 }),
        makeWorkoutExercise('plank', [makeSet(undefined, undefined, { durationSec: 60 })]),
        makeWorkoutExercise('barbell-squat', [makeSet(100, 5, { done: false })]),
      ],
      { name: 'Friday' },
    )
    const routine = await routinesRepo.createFromWorkout(workout)
    expect(routine.name).toBe('Friday')
    expect(routine.exercises.map((e) => e.exerciseId)).toEqual(['barbell-bench-press', 'plank'])
    expect(routine.exercises[0]).toMatchObject({ restSec: 150 })
    expect(routine.exercises[0]!.sets.map((s) => [s.type, s.repsMin, s.repsMax, s.targetWeightKg])).toEqual([
      ['warmup', 8, 8, 60],
      ['normal', 5, 5, 100],
      ['normal', 4, 4, 100],
    ])
    expect(routine.exercises[1]!.sets[0]).toMatchObject({ durationSec: 60 })
    expect((await routinesRepo.createFromWorkout(workout, 'Custom name')).name).toBe('Custom name')
    // The routine was performed when the workout it came from ended.
    expect(routine.lastPerformedAt).toBe(workout.endedAt)
    const { endedAt: _endedAt, ...withoutEnd } = workout
    expect((await routinesRepo.createFromWorkout(withoutEnd)).lastPerformedAt).toBeUndefined()
  })

  it('brings a routine in line with how a workout went', async () => {
    const routine = await routinesRepo.create({
      name: 'Upper',
      exercises: [
        makeRoutineExercise('barbell-bench-press', 3, { restSec: 180, note: 'pause', progression: { kind: 'linear' } }),
        makeRoutineExercise('barbell-bent-over-row', 3),
        makeRoutineExercise('plank', 2),
      ],
    })
    const benchSetIds = routine.exercises[0]!.sets.map((s) => s.id)
    const workout = makeWorkout([
      // Row first this time, one set fewer; bench with an extra set; plank skipped; curls added.
      makeWorkoutExercise('barbell-bent-over-row', [[80, 8], [80, 8]]),
      makeWorkoutExercise('barbell-bench-press', [[100, 8], [100, 8], [100, 7], [95, 8]]),
      makeWorkoutExercise('dumbbell-bicep-curl', [[14, 12]]),
    ])
    const next = await routinesRepo.updateFromWorkout(routine.id, workout)
    expect(next.exercises.map((e) => [e.exerciseId, e.sets.length])).toEqual([
      ['barbell-bent-over-row', 2],
      ['barbell-bench-press', 4],
      ['dumbbell-bicep-curl', 1],
    ])
    const bench = next.exercises[1]!
    // Planned ranges, rest, notes and rules survive; the extra set copies the last planned one.
    expect(bench).toMatchObject({ restSec: 180, note: 'pause', progression: { kind: 'linear' } })
    expect(bench.sets.slice(0, 3).map((s) => s.id)).toEqual(benchSetIds)
    expect(bench.sets[3]).toMatchObject({ repsMin: 8, repsMax: 12 })
    expect(bench.sets[3]!.id).not.toBe(benchSetIds[2])
    expect(next.exercises[2]!.sets[0]).toMatchObject({ repsMin: 12, repsMax: 12, targetWeightKg: 14 })
    await expect(routinesRepo.updateFromWorkout('missing', workout)).rejects.toBeInstanceOf(RecordNotFoundError)
  })

  it('manages folders', async () => {
    const a = await foldersRepo.create('A')
    const b = await foldersRepo.create('B')
    expect([a.order, b.order]).toEqual([0, 1])
    await foldersRepo.rename(a.id, 'Alpha')
    await foldersRepo.setCollapsed(a.id, true)
    await foldersRepo.reorder([b.id, a.id])
    expect((await foldersRepo.list()).map((f) => [f.name, f.collapsed ?? false])).toEqual([
      ['B', false],
      ['Alpha', true],
    ])
    expect((await foldersRepo.get(a.id))?.name).toBe('Alpha')
  })

  it('moves or deletes routines with their folder', async () => {
    const keep = await foldersRepo.create('Keep routines')
    const drop = await foldersRepo.create('Drop routines')
    const kept = await routinesRepo.create({ name: 'Kept', folderId: keep.id })
    const dropped = await routinesRepo.create({ name: 'Dropped', folderId: drop.id })
    await foldersRepo.remove(keep.id)
    await foldersRepo.remove(drop.id, { deleteRoutines: true })
    expect((await routinesRepo.get(kept.id))?.folderId).toBeNull()
    expect(await routinesRepo.get(dropped.id)).toBeUndefined()
    expect(await foldersRepo.list()).toEqual([])
  })
})

describe('programsRepo', () => {
  it('installs every built-in template', async () => {
    for (const template of PROGRAM_TEMPLATES) {
      const program = await programsRepo.installTemplate(template.id)
      expect(program).toMatchObject({ name: template.name, templateId: template.id, level: template.level })
      expect(program.weeks).toHaveLength(template.weeks)
      const routines = await db.routines.where('programId').equals(program.id).toArray()
      expect(routines).toHaveLength(template.routines.length)
      const routineIds = new Set(routines.map((r) => r.id))
      for (const week of program.weeks) {
        expect(week.days).toHaveLength(template.daysPerWeek)
        for (const day of week.days) expect(routineIds.has(day.routineId), `${template.id} ${day.name}`).toBe(true)
      }
      // Every exercise of every template exists in the staple list.
      for (const [i, spec] of template.routines.entries()) {
        const routine = routines.find((r) => r.name === spec.name)!
        expect(routine.exercises.map((e) => e.exerciseId), `${template.id} routine ${i}`).toEqual(spec.exercises.map((e) => e.exerciseId))
      }
    }
    await expect(programsRepo.installTemplate('nope')).rejects.toBeInstanceOf(RecordNotFoundError)
  })

  it('builds routine entries from the template', async () => {
    const program = await programsRepo.installTemplate('upper-lower-4')
    const upperA = (await db.routines.where('programId').equals(program.id).toArray()).find((r) => r.name === 'Upper A')!
    const bench = upperA.exercises[0]!
    expect(bench).toMatchObject({ exerciseId: 'barbell-bench-press', restSec: 180 })
    expect(bench.sets.map((s) => s.type)).toEqual(['warmup', 'warmup', 'normal', 'normal', 'normal', 'normal'])
    expect(bench.sets[2]).toMatchObject({ repsMin: 6, repsMax: 8 })
    // Every fourth week is a lighter one.
    expect(program.weeks.map((w) => w.deload ?? false)).toEqual([false, false, false, true, false, false, false, true])
    expect(program.weeks[3]).toMatchObject({ name: 'Deload', intensity: 0.9, setDelta: -1 })

    const fullBody = await programsRepo.installTemplate('full-body-3')
    const plank = (await db.routines.where('programId').equals(fullBody.id).toArray())
      .flatMap((r) => r.exercises)
      .find((e) => e.exerciseId === 'plank')!
    // A timed exercise gets a duration, not a rep range.
    expect(plank.sets[0]).toMatchObject({ durationSec: 45 })
    expect(plank.sets[0]!.repsMin).toBeUndefined()

    const strength = await programsRepo.installTemplate('strength-5x5')
    const names = strength.weeks.slice(0, 2).map((w) => w.days.map((d) => d.name))
    expect(names).toEqual([
      ['Workout A', 'Workout B', 'Workout A'],
      ['Workout B', 'Workout A', 'Workout B'],
    ])
    const a = (await db.routines.where('programId').equals(strength.id).toArray()).find((r) => r.name === 'Workout A')!
    expect(a.exercises[0]!.progression).toEqual({ kind: 'linear' })
  })

  it('starts, reports the next session, skips and stops', async () => {
    const program = await programsRepo.installTemplate('upper-lower-4')
    expect(await programsRepo.next()).toBeUndefined()
    const active = await programsRepo.start(program.id)
    expect(active).toMatchObject({ id: 'active', programId: program.id, weekIndex: 0, dayIndex: 0, cycle: 0, completed: [] })
    const session = await programsRepo.next()
    expect(session).toMatchObject({ weekIndex: 0, dayIndex: 0, day: { name: 'Upper A' } })
    expect(session?.routine?.name).toBe('Upper A')

    await programsRepo.advance()
    expect(await programsRepo.getActive()).toMatchObject({ dayIndex: 1, completed: [] })
    expect((await programsRepo.next())?.day.name).toBe('Lower A')

    await programsRepo.setPosition(3, 3)
    expect((await programsRepo.next())?.week.deload).toBe(true)
    // An impossible position is ignored.
    expect(await programsRepo.setPosition(99, 0)).toMatchObject({ weekIndex: 3, dayIndex: 3 })

    await programsRepo.stop()
    expect(await programsRepo.getActive()).toBeUndefined()
    expect(await programsRepo.advance()).toBeUndefined()
    await expect(programsRepo.start('missing')).rejects.toBeInstanceOf(RecordNotFoundError)
  })

  it('wraps around and counts cycles', async () => {
    const routine = await routinesRepo.create({ name: 'Only' })
    const program = await programsRepo.create({ name: 'Tiny', weeks: [{ id: 'w', days: [{ id: 'd', name: 'Only', routineId: routine.id }] }] })
    await programsRepo.start(program.id)
    const next = await programsRepo.advance('workout-1', 123)
    expect(next).toMatchObject({ weekIndex: 0, dayIndex: 0, cycle: 1 })
    expect(next?.completed).toEqual([{ weekIndex: 0, dayIndex: 0, workoutId: 'workout-1', ts: 123 }])
  })

  it('reports a missing routine and keeps the position valid after edits', async () => {
    const a = await routinesRepo.create({ name: 'A' })
    const b = await routinesRepo.create({ name: 'B' })
    const day = (id: string, routineId: string) => ({ id, name: id, routineId })
    const program = await programsRepo.create({ name: 'P', weeks: [{ id: 'w1', days: [day('a', a.id)] }, { id: 'w2', days: [day('b', b.id)] }] })
    await programsRepo.start(program.id)
    await programsRepo.advance()
    await routinesRepo.remove(b.id)
    expect(await programsRepo.next()).toMatchObject({ weekIndex: 1, routine: undefined })
    // Removing the second week sends the running position back to the start.
    await programsRepo.update(program.id, { weeks: program.weeks.slice(0, 1) })
    expect(await programsRepo.getActive()).toMatchObject({ weekIndex: 0, dayIndex: 0 })
    await expect(programsRepo.update('missing', { name: 'x' })).rejects.toBeInstanceOf(RecordNotFoundError)
  })

  it('lists and removes programs with or without their routines', async () => {
    const first = await programsRepo.installTemplate('full-body-3')
    const second = await programsRepo.installTemplate('strength-5x5')
    expect((await programsRepo.list()).map((p) => p.id).sort()).toEqual([first.id, second.id].sort())
    await programsRepo.update(second.id, { archived: true })
    expect((await programsRepo.list()).map((p) => p.id)).toEqual([first.id])
    expect(await programsRepo.list({ includeArchived: true })).toHaveLength(2)

    await programsRepo.start(first.id)
    await programsRepo.remove(first.id)
    expect(await programsRepo.getActive()).toBeUndefined()
    expect(await db.routines.where('programId').equals(first.id).count()).toBe(0)

    await programsRepo.remove(second.id, { keepRoutines: true })
    const kept = await db.routines.toArray()
    expect(kept).toHaveLength(2)
    expect(kept.every((r) => r.programId === undefined)).toBe(true)
    expect(await programsRepo.get(second.id)).toBeUndefined()
  })
})

describe('bodyRepo and scansRepo', () => {
  it('adds, updates, lists and removes entries', async () => {
    const a = await bodyRepo.add({ day: '2026-03-01', ts: at(2026, 3, 1, 7), weightKg: 80.5 })
    const b = await bodyRepo.add({ day: '2026-03-03', ts: at(2026, 3, 3, 7), bodyFatPct: 17 })
    expect((await bodyRepo.list()).map((e) => e.id)).toEqual([a.id, b.id])
    expect((await bodyRepo.list({ from: '2026-03-02' })).map((e) => e.id)).toEqual([b.id])
    expect((await bodyRepo.update(a.id, { note: 'fasted' })).note).toBe('fasted')
    expect((await bodyRepo.latest())?.id).toBe(b.id)
    await bodyRepo.remove(a.id)
    expect(await bodyRepo.get(a.id)).toBeUndefined()
    await expect(bodyRepo.update('missing', {})).rejects.toBeInstanceOf(RecordNotFoundError)
  })

  it('defaults the day from the timestamp', async () => {
    const entry = await bodyRepo.add({ ts: at(2026, 3, 5, 23), weightKg: 80 })
    expect(entry.day).toBe('2026-03-05')
  })

  it('keeps one weight per day', async () => {
    const first = await bodyRepo.logWeight(80.5, { day: '2026-03-01' })
    const again = await bodyRepo.logWeight(80.2, { day: '2026-03-01' })
    expect(again.id).toBe(first.id)
    expect(again.weightKg).toBe(80.2)
    await bodyRepo.logWeight(79.8, { day: '2026-03-04' })
    expect(await db.bodyEntries.count()).toBe(2)
    expect(await bodyRepo.latestWeight()).toBe(79.8)
    expect(await bodyRepo.latestWeight('2026-03-02')).toBe(80.2)
    expect(await bodyRepo.latestWeight('2026-02-01')).toBeUndefined()
  })

  it('merges tape measurements for a day', async () => {
    const first = await bodyRepo.logMeasurements({ waist: 84, chest: 104 }, { day: '2026-03-01' })
    const second = await bodyRepo.logMeasurements({ waist: 83.5, bicepLeft: 38, chest: undefined }, { day: '2026-03-01' })
    expect(second.id).toBe(first.id)
    expect(second.measurementsCm).toEqual({ waist: 83.5, bicepLeft: 38 })
  })

  it('clears a weight without losing other data on the entry', async () => {
    const mixed = await bodyRepo.add({ day: '2026-03-01', weightKg: 80, bodyFatPct: 17 })
    const only = await bodyRepo.add({ day: '2026-03-02', weightKg: 80 })
    await bodyRepo.clearWeight(mixed.id)
    await bodyRepo.clearWeight(only.id)
    expect(await bodyRepo.get(mixed.id)).toMatchObject({ bodyFatPct: 17 })
    expect((await bodyRepo.get(mixed.id))?.weightKg).toBeUndefined()
    expect(await bodyRepo.get(only.id)).toBeUndefined()
  })

  it('stores scans newest first', async () => {
    const old = await scansRepo.add({ source: 'evolt', day: '2026-01-10', ts: at(2026, 1, 10), weightKg: 82, leanBodyMassKg: 66 })
    const recent = await scansRepo.add({
      source: 'dexa',
      day: '2026-03-10',
      ts: at(2026, 3, 10),
      weightKg: 81,
      dexa: { boneMineralContentKg: 3.1, tScore: 0.8, regions: [{ region: 'Arms', fatPct: 14 }] },
      segmentalLeanKg: { leftArm: 3.9, rightArm: 4 },
      referenceRanges: { bodyFatPct: { low: 10, high: 20 } },
    })
    expect((await scansRepo.list()).map((s) => s.id)).toEqual([recent.id, old.id])
    expect((await scansRepo.list({ to: '2026-02-01' })).map((s) => s.id)).toEqual([old.id])
    expect((await scansRepo.latest())?.id).toBe(recent.id)
    expect(await scansRepo.get(recent.id)).toEqual(recent)
    expect((await scansRepo.update(old.id, { notes: 'morning' })).notes).toBe('morning')
    await scansRepo.remove(old.id)
    expect(await scansRepo.get(old.id)).toBeUndefined()
    await expect(scansRepo.update('missing', {})).rejects.toBeInstanceOf(RecordNotFoundError)
  })
})

describe('labsRepo', () => {
  it('creates a report with results and reads them back', async () => {
    const { report, results } = await labsRepo.createReport({ day: '2026-02-01', lab: 'City Lab', fasting: true }, [
      { markerId: 'ldl_cholesterol', value: 3.1, unit: 'mmol/L' },
      { markerId: 'tsh', value: 1.8, unit: 'mU/L', refLow: 0.5, refHigh: 3.6 },
    ])
    expect(report).toMatchObject({ day: '2026-02-01', lab: 'City Lab', source: 'manual', fasting: true })
    expect(results).toHaveLength(2)
    expect(results.every((r) => r.reportId === report.id && r.day === '2026-02-01')).toBe(true)
    expect(await labsRepo.getReportWithResults(report.id)).toEqual({ report, results: expect.arrayContaining(results) })
    expect(await labsRepo.getReport(report.id)).toEqual(report)
    expect(await labsRepo.getReportWithResults('missing')).toBeUndefined()
    expect(await labsRepo.resultsForReport(report.id)).toHaveLength(2)
  })

  it('keeps result days in step with the report', async () => {
    const { report } = await labsRepo.createReport({ day: '2026-02-01' }, [{ markerId: 'tsh', value: 1.8, unit: 'mU/L' }])
    await labsRepo.updateReport(report.id, { day: '2026-02-03', note: 'redated' })
    expect((await labsRepo.resultsForReport(report.id))[0]?.day).toBe('2026-02-03')
    const added = await labsRepo.addResult(report.id, { markerId: 'ferritin', value: 90, unit: 'µg/L' })
    expect(added.day).toBe('2026-02-03')
    await labsRepo.updateResult(added.id, { value: 95, note: 'retest' })
    expect((await labsRepo.resultsForMarker('ferritin'))[0]).toMatchObject({ value: 95, note: 'retest' })
    await labsRepo.removeResult(added.id)
    expect(await labsRepo.resultsForMarker('ferritin')).toEqual([])
    await expect(labsRepo.addResult('missing', { markerId: 'tsh', value: 1, unit: 'mU/L' })).rejects.toBeInstanceOf(RecordNotFoundError)
    await expect(labsRepo.updateResult('missing', { value: 1 })).rejects.toBeInstanceOf(RecordNotFoundError)
    await expect(labsRepo.updateReport('missing', {})).rejects.toBeInstanceOf(RecordNotFoundError)
  })

  it('tracks a marker over time and finds the latest of each', async () => {
    await labsRepo.createReport({ day: '2026-06-01' }, [{ markerId: 'ldl_cholesterol', value: 2.7, unit: 'mmol/L' }])
    await labsRepo.createReport({ day: '2026-01-01' }, [
      { markerId: 'ldl_cholesterol', value: 3.3, unit: 'mmol/L' },
      { markerId: 'tsh', value: 2, unit: 'mU/L' },
    ])
    expect((await labsRepo.resultsForMarker('ldl_cholesterol')).map((r) => r.value)).toEqual([3.3, 2.7])
    const latest = await labsRepo.latest()
    expect(latest.get('ldl_cholesterol')?.value).toBe(2.7)
    expect(latest.get('tsh')?.value).toBe(2)
    expect((await labsRepo.listReports()).map((r) => r.day)).toEqual(['2026-06-01', '2026-01-01'])
    expect((await labsRepo.results({ from: '2026-05-01' })).map((r) => r.value)).toEqual([2.7])
  })

  it('removes a report with its results', async () => {
    const { report } = await labsRepo.createReport({}, [{ markerId: 'tsh', value: 1.8, unit: 'mU/L' }])
    expect(report.day).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    await labsRepo.removeReport(report.id)
    expect(await db.labReports.count()).toBe(0)
    expect(await db.biomarkerResults.count()).toBe(0)
  })
})

describe('foodsRepo and nutritionRepo', () => {
  const DAY = '2026-04-06' // a Monday

  it('installs the starter foods once', async () => {
    await foodsRepo.ensureStarter()
    const count = await db.foods.count()
    expect(count).toBeGreaterThanOrEqual(60)
    const chicken = await foodsRepo.get('food-chicken-breast-cooked')
    expect(chicken).toMatchObject({ name: 'Chicken breast, cooked', category: 'protein', per100: { kcal: 165, proteinG: 31 } })
    // Deleted starter foods stay deleted.
    await foodsRepo.remove('food-chicken-breast-cooked')
    await foodsRepo.ensureStarter()
    expect(await db.foods.count()).toBe(count - 1)
  })

  it('gives every starter food plausible values', async () => {
    await foodsRepo.ensureStarter()
    for (const food of await foodsRepo.list()) {
      const { kcal, proteinG, carbsG, fatG } = food.per100
      expect(kcal, food.name).toBeGreaterThan(0)
      expect(proteinG + carbsG + fatG, food.name).toBeLessThanOrEqual(101)
      // Energy should roughly follow from the macros (alcohol and fibre excepted).
      const fromMacros = proteinG * 4 + carbsG * 4 + fatG * 9
      if (food.id !== 'food-beer-lager') {
        expect(Math.abs(fromMacros - kcal), food.name).toBeLessThan(Math.max(kcal * 0.2, 15))
      }
      for (const serving of food.servings) expect(serving.grams, food.name).toBeGreaterThan(0)
    }
  })

  it('creates, searches, updates and finds foods', async () => {
    await foodsRepo.ensureStarter()
    const bar = await foodsRepo.create({ name: 'Oat bar', brand: 'Acme', barcode: '640000', per100: { kcal: 410, proteinG: 8, carbsG: 60, fatG: 14 } })
    expect(bar).toMatchObject({ isCustom: true, servings: [] })
    expect((await foodsRepo.search('oat')).map((f) => f.name).sort()).toEqual(['Oat bar', 'Oat drink', 'Rolled oats, dry'])
    expect((await foodsRepo.search('acme bar')).map((f) => f.name)).toEqual(['Oat bar'])
    expect((await foodsRepo.search('chick')).map((f) => f.name).sort()).toEqual(['Chicken breast, cooked', 'Chicken thigh, cooked', 'Chickpeas, cooked'])
    expect(await foodsRepo.search('zzz')).toEqual([])
    expect((await foodsRepo.search('', 5))).toHaveLength(5)
    expect((await foodsRepo.byBarcode('640000'))?.id).toBe(bar.id)
    expect(await foodsRepo.byBarcode('000')).toBeUndefined()
    expect((await foodsRepo.update(bar.id, { name: 'Oat bar XL' })).name).toBe('Oat bar XL')
    await foodsRepo.setFavorite(bar.id, true)
    expect((await foodsRepo.get(bar.id))?.favorite).toBe(true)
    await foodsRepo.update(bar.id, { archived: true })
    expect((await foodsRepo.list()).some((f) => f.id === bar.id)).toBe(false)
    expect((await foodsRepo.list({ includeArchived: true })).some((f) => f.id === bar.id)).toBe(true)
    await expect(foodsRepo.update('missing', {})).rejects.toBeInstanceOf(RecordNotFoundError)
  })

  it('logs food with a macro snapshot and ranks used foods first', async () => {
    await foodsRepo.ensureStarter()
    const chicken = (await foodsRepo.get('food-chicken-breast-cooked'))!
    const entry = await nutritionRepo.logFood({ food: chicken, amountG: 150, meal: 'lunch', day: DAY, servingLabel: '1 breast' })
    expect(entry).toMatchObject({ day: DAY, meal: 'lunch', foodId: chicken.id, name: 'Chicken breast, cooked', amountG: 150, servingLabel: '1 breast' })
    expect(entry.macros.kcal).toBeCloseTo(247.5, 6)
    expect(entry.macros.proteinG).toBeCloseTo(46.5, 6)
    expect(await foodsRepo.get(chicken.id)).toMatchObject({ useCount: 1 })
    expect((await foodsRepo.search(''))[0]?.id).toBe(chicken.id)
    expect((await foodsRepo.recent(3))[0]?.id).toBe(chicken.id)

    // Editing the food later does not rewrite the log.
    await foodsRepo.update(chicken.id, { per100: { kcal: 999, proteinG: 0, carbsG: 0, fatG: 0 } })
    expect((await nutritionRepo.entriesForDay(DAY))[0]?.macros.kcal).toBeCloseTo(247.5, 6)
  })

  it('rescales macros when the amount changes', async () => {
    await foodsRepo.ensureStarter()
    const rice = (await foodsRepo.get('food-rice-white-cooked'))!
    const entry = await nutritionRepo.logFood({ food: rice, amountG: 200, meal: 'dinner', day: DAY })
    const next = await nutritionRepo.updateEntry(entry.id, { amountG: 300 })
    expect(next.macros.kcal).toBeCloseTo(390, 6)
    expect(next.macros.fiberG).toBeCloseTo(1.2, 6)
    const moved = await nutritionRepo.updateEntry(entry.id, { meal: 'lunch' })
    expect(moved).toMatchObject({ meal: 'lunch', amountG: 300 })
    await expect(nutritionRepo.updateEntry('missing', {})).rejects.toBeInstanceOf(RecordNotFoundError)
  })

  it('assembles a day', async () => {
    await foodsRepo.ensureStarter()
    const oats = (await foodsRepo.get('food-oats-rolled'))!
    const chicken = (await foodsRepo.get('food-chicken-breast-cooked'))!
    await nutritionRepo.logFood({ food: oats, amountG: 80, meal: 'breakfast', day: DAY, ts: at(2026, 4, 6, 8) })
    await nutritionRepo.logFood({ food: chicken, amountG: 200, meal: 'lunch', day: DAY, ts: at(2026, 4, 6, 12) })
    await nutritionRepo.quickAdd({ name: '', macros: { kcal: 300, proteinG: 10, carbsG: 40, fatG: 10 }, meal: 'snack', day: DAY, ts: at(2026, 4, 6, 16) })
    await nutritionRepo.addWater(500, { day: DAY, ts: at(2026, 4, 6, 9) })
    await nutritionRepo.addWater(330, { day: DAY, ts: at(2026, 4, 6, 14) })
    await nutritionRepo.setTargets({ kcal: 2600, proteinG: 180, carbsG: 300, fatG: 75, effectiveFrom: '2026-01-01', goal: 'maintain' })
    const creatine = await nutritionRepo.createSupplement({ name: 'Creatine', doseAmount: 5, doseUnit: 'g' })
    const weekend = await nutritionRepo.createSupplement({ name: 'Weekend only', daysOfWeek: [0, 6] })
    await nutritionRepo.createSupplement({ name: 'Paused', active: false })
    await nutritionRepo.setSupplementTaken(creatine.id, true, DAY)

    const day = await nutritionRepo.day(DAY)
    expect(day.entries.map((e) => e.name)).toEqual(['Rolled oats, dry', 'Chicken breast, cooked', 'Quick add'])
    expect(day.totals.kcal).toBeCloseTo(303.2 + 330 + 300, 6)
    expect(day.totals.proteinG).toBeCloseTo(10.56 + 62 + 10, 6)
    expect(day.meals.breakfast.entries).toHaveLength(1)
    expect(day.meals.lunch.totals.kcal).toBeCloseTo(330, 6)
    expect(day.meals.dinner).toEqual({ entries: [], totals: { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 } })
    expect(day.waterMl).toBe(830)
    expect(day.water).toHaveLength(2)
    expect(day.targets).toMatchObject({ kcal: 2600, goal: 'maintain' })
    // Monday: the weekend-only and the paused supplement are not due.
    expect(day.supplements.map((s) => [s.supplement.name, s.taken])).toEqual([['Creatine', true]])
    expect(day.supplements[0]?.log?.supplementId).toBe(creatine.id)
    expect((await nutritionRepo.day('2026-04-11')).supplements.map((s) => s.supplement.id)).toEqual([creatine.id, weekend.id])

    // A day with nothing logged still lists the supplements that are due.
    const empty = await nutritionRepo.day('2025-01-01')
    expect(empty).toMatchObject({ entries: [], waterMl: 0, water: [] })
    expect(empty.supplements.map((s) => [s.supplement.name, s.taken])).toEqual([['Creatine', false]])
    expect(empty.targets).toBeUndefined()
    expect(empty.totals).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 })
  })

  it('keeps a history of targets', async () => {
    const first = await nutritionRepo.setTargets({ kcal: 2800, proteinG: 170, carbsG: 340, fatG: 80, effectiveFrom: '2026-01-01' })
    const second = await nutritionRepo.setTargets({ kcal: 2300, proteinG: 185, carbsG: 230, fatG: 70, effectiveFrom: '2026-03-01', goal: 'cut' })
    expect((await nutritionRepo.targetsFor('2026-02-15'))?.id).toBe(first.id)
    expect((await nutritionRepo.targetsFor('2026-03-01'))?.id).toBe(second.id)
    expect((await nutritionRepo.targetsFor('2026-12-31'))?.kcal).toBe(2300)
    expect(await nutritionRepo.targetsFor('2025-12-31')).toBeUndefined()
    // Setting targets again for the same day replaces them.
    const replaced = await nutritionRepo.setTargets({ kcal: 2250, proteinG: 185, carbsG: 220, fatG: 70, effectiveFrom: '2026-03-01' })
    expect(replaced.id).toBe(second.id)
    expect((await nutritionRepo.targetsHistory()).map((t) => t.kcal)).toEqual([2250, 2800])
    await nutritionRepo.removeTargets(second.id)
    expect((await nutritionRepo.targetsFor('2026-12-31'))?.id).toBe(first.id)
    expect((await nutritionRepo.setTargets({ kcal: 1, proteinG: 1, carbsG: 1, fatG: 1 })).effectiveFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('summarises intake and water per day', async () => {
    const macros = (kcal: number) => ({ kcal, proteinG: 10, carbsG: 10, fatG: 10 })
    await nutritionRepo.quickAdd({ name: 'a', macros: macros(500), meal: 'lunch', day: '2026-04-01' })
    await nutritionRepo.quickAdd({ name: 'b', macros: macros(700), meal: 'dinner', day: '2026-04-01' })
    await nutritionRepo.quickAdd({ name: 'c', macros: macros(900), meal: 'dinner', day: '2026-04-03' })
    expect(await nutritionRepo.dailyIntake()).toEqual([
      { day: '2026-04-01', totals: { kcal: 1200, proteinG: 20, carbsG: 20, fatG: 20 }, entries: 2 },
      { day: '2026-04-03', totals: { kcal: 900, proteinG: 10, carbsG: 10, fatG: 10 }, entries: 1 },
    ])
    expect(await nutritionRepo.dailyIntake({ from: '2026-04-02' })).toHaveLength(1)
    await nutritionRepo.addWater(250, { day: '2026-04-01' })
    await nutritionRepo.addWater(250, { day: '2026-04-01' })
    const last = await nutritionRepo.addWater(500, { day: '2026-04-03' })
    expect([...(await nutritionRepo.dailyWater()).entries()]).toEqual([['2026-04-01', 500], ['2026-04-03', 500]])
    expect((await nutritionRepo.undoLastWater('2026-04-03'))?.id).toBe(last.id)
    expect(await nutritionRepo.undoLastWater('2026-04-03')).toBeUndefined()
    const first = (await db.waterEntries.toArray())[0]!
    await nutritionRepo.removeWater(first.id)
    expect((await nutritionRepo.dailyWater()).get('2026-04-01')).toBe(250)
  })

  it('copies a meal or a whole day', async () => {
    const macros = { kcal: 100, proteinG: 5, carbsG: 10, fatG: 4 }
    await nutritionRepo.quickAdd({ name: 'toast', macros, meal: 'breakfast', day: '2026-04-01' })
    await nutritionRepo.quickAdd({ name: 'soup', macros, meal: 'lunch', day: '2026-04-01' })
    const breakfast = await nutritionRepo.copyEntries('2026-04-01', '2026-04-02', 'breakfast')
    expect(breakfast.map((e) => [e.name, e.day])).toEqual([['toast', '2026-04-02']])
    const all = await nutritionRepo.copyEntries('2026-04-01', '2026-04-03')
    expect(all).toHaveLength(2)
    expect(await db.mealEntries.count()).toBe(5)
    const removed = (await nutritionRepo.entriesForDay('2026-04-03'))[0]!
    await nutritionRepo.removeEntry(removed.id)
    expect(await nutritionRepo.entriesForDay('2026-04-03')).toHaveLength(1)
  })

  it('manages supplements and their log', async () => {
    const a = await nutritionRepo.createSupplement({ name: 'Creatine' })
    const b = await nutritionRepo.createSupplement({ name: 'Vitamin D', timing: 'morning' })
    expect(a).toMatchObject({ timing: 'any', active: true, order: 0 })
    expect(b.order).toBe(1)
    expect((await nutritionRepo.supplements()).map((s) => s.name)).toEqual(['Creatine', 'Vitamin D'])
    expect(await nutritionRepo.setSupplementTaken(a.id, true, DAY)).toBe(true)
    await nutritionRepo.setSupplementTaken(a.id, true, DAY)
    expect(await nutritionRepo.supplementLogs({ from: DAY, to: DAY })).toHaveLength(1)
    expect(await nutritionRepo.setSupplementTaken(a.id, false, DAY)).toBe(false)
    expect(await nutritionRepo.supplementLogs()).toEqual([])
    expect((await nutritionRepo.updateSupplement(b.id, { active: false })).active).toBe(false)
    await nutritionRepo.setSupplementTaken(a.id, true, DAY)
    await nutritionRepo.removeSupplement(a.id)
    expect(await nutritionRepo.supplementLogs()).toEqual([])
    expect((await nutritionRepo.supplements()).map((s) => s.name)).toEqual(['Vitamin D'])
    await expect(nutritionRepo.updateSupplement('missing', {})).rejects.toBeInstanceOf(RecordNotFoundError)
  })
})

describe('checkinsRepo, cardioRepo, goalsRepo, metaRepo', () => {
  it('keeps one check-in per day and merges patches', async () => {
    const first = await checkinsRepo.save({ sleepHours: 7.5, energy: 4 }, '2026-03-01')
    const second = await checkinsRepo.save({ soreness: 2, energy: undefined }, '2026-03-01')
    expect(second).toMatchObject({ day: '2026-03-01', sleepHours: 7.5, soreness: 2, createdAt: first.createdAt })
    expect('energy' in second).toBe(false)
    expect(await db.checkins.count()).toBe(1)
    await checkinsRepo.save({ mood: 5 }, '2026-03-03')
    expect((await checkinsRepo.list()).map((c) => c.day)).toEqual(['2026-03-01', '2026-03-03'])
    expect((await checkinsRepo.list({ from: '2026-03-02', to: '2026-03-05' })).map((c) => c.day)).toEqual(['2026-03-03'])
    expect((await checkinsRepo.get('2026-03-03'))?.mood).toBe(5)
    await checkinsRepo.remove('2026-03-03')
    expect(await checkinsRepo.get('2026-03-03')).toBeUndefined()
    expect((await checkinsRepo.save({ steps: 8000 })).day).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('stores cardio sessions', async () => {
    const run = await cardioRepo.add({ activity: 'run', durationSec: 1800, distanceM: 5000, startedAt: at(2026, 3, 1, 7) })
    const ride = await cardioRepo.add({ activity: 'cycle', durationSec: 3600, startedAt: at(2026, 3, 4, 17) })
    expect(run.day).toBe('2026-03-01')
    expect((await cardioRepo.list()).map((s) => s.id)).toEqual([ride.id, run.id])
    expect((await cardioRepo.list({ to: '2026-03-02' })).map((s) => s.id)).toEqual([run.id])
    const moved = await cardioRepo.update(run.id, { startedAt: at(2026, 3, 2, 7), avgHr: 150 })
    expect(moved).toMatchObject({ day: '2026-03-02', avgHr: 150 })
    await cardioRepo.remove(ride.id)
    expect(await cardioRepo.get(ride.id)).toBeUndefined()
    await expect(cardioRepo.update('missing', {})).rejects.toBeInstanceOf(RecordNotFoundError)
  })

  it('stores goals', async () => {
    const goal = await goalsRepo.create({ kind: 'lift', title: 'Bench 120', exerciseId: 'barbell-bench-press', targetValue: 120, startValue: 100 })
    expect(goal.startDay).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    await goalsRepo.setAchieved(goal.id, true)
    expect((await goalsRepo.get(goal.id))?.achievedAt).toBeGreaterThan(0)
    await goalsRepo.setAchieved(goal.id, false)
    expect((await goalsRepo.get(goal.id))?.achievedAt).toBeUndefined()
    await goalsRepo.update(goal.id, { archived: true })
    expect(await goalsRepo.list()).toEqual([])
    expect(await goalsRepo.list({ includeArchived: true })).toHaveLength(1)
    await goalsRepo.remove(goal.id)
    expect(await goalsRepo.get(goal.id)).toBeUndefined()
    await goalsRepo.setAchieved('missing', true)
    await expect(goalsRepo.update('missing', {})).rejects.toBeInstanceOf(RecordNotFoundError)
  })

  it('stores bookkeeping values', async () => {
    expect(await metaRepo.get('k')).toBeUndefined()
    await metaRepo.set('k', { n: 1 })
    expect(await metaRepo.get<{ n: number }>('k')).toEqual({ n: 1 })
    await metaRepo.remove('k')
    expect(await metaRepo.get('k')).toBeUndefined()
  })
})
