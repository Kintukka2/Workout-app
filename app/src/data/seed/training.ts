/**
 * Demo training history: an upper / lower split run for about nine months with
 * progressive overload, realistic noise, missed sessions, a week off and a
 * lighter week every fourth.
 */
import { addDays, dayAt, diffDays, toDay } from '@/domain/dates'
import { nextPosition } from '@/domain/program'
import { defaultIncrementKg } from '@/domain/progression'
import { roundToStep } from '@/domain/units'
import { summarizeWorkout } from '@/domain/volume'
import { generateWarmupSets } from '@/domain/warmup'
import { buildProgramFromTemplate, getProgramTemplate } from '../library/programs'
import type {
  ActiveProgram,
  Day,
  Exercise,
  Folder,
  Program,
  Routine,
  RoutineExercise,
  SetTemplate,
  Ts,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '../types'
import type { Rng } from './rng'

export interface TrainingSeed {
  folders: Folder[]
  routines: Routine[]
  programs: Program[]
  activeProgram: ActiveProgram[]
  workouts: Workout[]
  customExercises: Exercise[]
  /** Days with a lower-body session and with any session, for the check-in model. */
  legDays: Set<Day>
  trainingDays: Set<Day>
}

/** Id of the demo's custom exercise. */
const LANDMINE_ID = 'custom_demo_landmine_press'

/** Starting estimated 1RM (kg) and the share gained over the whole period, per exercise. */
const LIFTS: Record<string, { start: number; gain: number }> = {
  'barbell-bench-press': { start: 96, gain: 0.14 },
  'barbell-bent-over-row': { start: 88, gain: 0.14 },
  'barbell-overhead-press': { start: 60, gain: 0.17 },
  'cable-lat-pulldown': { start: 78, gain: 0.16 },
  'dumbbell-lateral-raise': { start: 15, gain: 0.2 },
  'cable-triceps-pushdown': { start: 40, gain: 0.18 },
  'dumbbell-bicep-curl': { start: 19, gain: 0.16 },
  'barbell-squat': { start: 128, gain: 0.16 },
  'barbell-romanian-deadlift': { start: 118, gain: 0.16 },
  'machine-leg-press': { start: 230, gain: 0.2 },
  'machine-lying-leg-curl': { start: 58, gain: 0.16 },
  'machine-standing-calf-raise': { start: 115, gain: 0.18 },
  'dumbbell-incline-bench-press': { start: 36, gain: 0.15 },
  'dumbbell-seated-overhead-press': { start: 27, gain: 0.14 },
  'cable-seated-row': { start: 82, gain: 0.15 },
  'cable-face-pull': { start: 30, gain: 0.2 },
  'ez-bar-skullcrusher': { start: 36, gain: 0.16 },
  'dumbbell-hammer-curl': { start: 20, gain: 0.15 },
  'barbell-deadlift': { start: 155, gain: 0.15 },
  'dumbbell-bulgarian-split-squat': { start: 26, gain: 0.2 },
  'machine-leg-extension': { start: 75, gain: 0.18 },
  'machine-seated-leg-curl': { start: 62, gain: 0.16 },
  'machine-seated-calf-raise': { start: 62, gain: 0.18 },
  'cable-crunch': { start: 52, gain: 0.2 },
  [LANDMINE_ID]: { start: 44, gain: 0.15 },
}

/** Reps to failure at the start and end of the period for bodyweight exercises. */
const BODYWEIGHT: Record<string, { start: number; end: number }> = {
  'pull-up': { start: 8.5, end: 13 },
  'hanging-leg-raise': { start: 10, end: 16 },
  'push-up': { start: 22, end: 30 },
}

const WEEKS = 39
/** Share of strength lost from one set to the next within an exercise. */
const SET_FATIGUE = 0.02
/** Training days as offsets from Monday: Mon, Tue, Thu, Fri. */
const DAY_OFFSETS = [0, 1, 3, 4]
const TIME_CONSTANT = 22

/** Progress through the period, 0 at the start and 1 at the end, fast early and slowing down. */
function progress(week: number): number {
  return (1 - Math.exp(-week / TIME_CONSTANT)) / (1 - Math.exp(-WEEKS / TIME_CONSTANT))
}

interface Ctx {
  rng: Rng
  id: () => string
  library: ReadonlyMap<string, Exercise>
  now: Ts
  /** Current working weight per exercise. */
  weights: Map<string, number>
}

const isWorkingTemplate = (t: SetTemplate): boolean => t.type !== 'warmup'

function simulateExercise(
  ctx: Ctx,
  entry: RoutineExercise,
  week: number,
  deload: boolean,
  startAt: Ts,
): { exercise: WorkoutExercise; endAt: Ts } {
  const { rng } = ctx
  const exercise = ctx.library.get(entry.exerciseId)
  const tracking = exercise?.tracking ?? 'weight_reps'
  const working = entry.sets.filter(isWorkingTemplate)
  const warmups = entry.sets.length - working.length
  const rest = entry.restSec ?? 120
  const sets: WorkoutSet[] = []
  let clock = startAt + 90_000
  const push = (set: Omit<WorkoutSet, 'id' | 'done' | 'completedAt'>, after: number): void => {
    clock += after * 1000
    sets.push({ id: ctx.id(), done: true, completedAt: clock, ...set })
  }
  const dayForm = rng.normal(1, 0.018)
  const plannedSets = deload ? Math.max(1, working.length - 1) : working.length

  const body = BODYWEIGHT[entry.exerciseId]
  if (tracking === 'duration') {
    // Timed holds: a few seconds longer as the months go by.
    for (let k = 0; k < plannedSets; k++) {
      const planned = (working[k] as SetTemplate).durationSec ?? 45
      const held = Math.round((planned + 25 * progress(week) - 6 * k + rng.normal(0, 4)) / 5) * 5
      push({ type: 'normal', durationSec: Math.max(20, held) }, k === 0 ? 30 : rest)
    }
  } else if (body) {
    const capacity = (body.start + (body.end - body.start) * progress(week)) * dayForm
    for (let k = 0; k < plannedSets; k++) {
      const template = working[k] as SetTemplate
      const max = template.repsMax ?? 12
      const toFailure = capacity * (1 - 0.09 * k)
      const reps = Math.max(1, Math.min(max, Math.floor(toFailure - (deload ? 3 : rng.range(0.2, 1.4)))))
      push({ type: 'normal', reps }, k === 0 ? 40 : rest + rng.int(-10, 20))
    }
  } else {
    const lift = LIFTS[entry.exerciseId] ?? { start: 40, gain: 0.15 }
    const e1rm = lift.start * (1 + lift.gain * progress(week)) * dayForm
    const step = defaultIncrementKg(exercise?.equipment ?? 'other')
    const first = working[0] as SetTemplate
    const min = first.repsMin ?? 8
    const max = first.repsMax ?? 12
    let weight = ctx.weights.get(entry.exerciseId)
    if (weight === undefined) {
      // Start where the last set still lands just inside the rep range with a rep in reserve.
      const lastSet = e1rm * (1 - SET_FATIGUE * (working.length - 1))
      weight = Math.max(step, roundToStep(lastSet / (1 + (min + 1.5) / 30), step))
    }
    const load = deload ? Math.max(step, roundToStep(weight * 0.9, step)) : weight

    const ramp = generateWarmupSets(load, {
      barKg: exercise?.equipment === 'barbell' ? 20 : 0,
      incrementKg: step,
      count: Math.max(1, warmups),
    })
    for (let i = 0; i < warmups; i++) {
      const stage = ramp[i]
      if (!stage) break
      push({ type: 'warmup', weightKg: stage.weightKg, reps: stage.reps }, i === 0 ? 30 : 75)
    }

    const reps: number[] = []
    for (let k = 0; k < plannedSets; k++) {
      const toFailure = 30 * ((e1rm * (1 - SET_FATIGUE * k)) / load - 1)
      const reserve = k === plannedSets - 1 ? rng.range(0, 0.8) : rng.range(0.6, 1.6)
      const done = deload ? min : Math.max(1, Math.min(max, Math.floor(toFailure - reserve)))
      reps.push(done)
      const set: Omit<WorkoutSet, 'id' | 'done' | 'completedAt'> = { type: 'normal', weightKg: load, reps: done }
      if (rng.chance(exercise?.mechanics === 'compound' ? 0.7 : 0.35)) {
        set.rpe = Math.min(10, Math.max(6, Math.round((10 - (toFailure - done)) * 2) / 2))
      }
      push(set, k === 0 && warmups === 0 ? 40 : rest + rng.int(-15, 25))
    }

    if (!deload) {
      // Double progression: up when every set reached the top, down when the first set missed the bottom.
      if (reps.every((r) => r >= max)) weight += step
      else if ((reps[0] as number) < min) weight = Math.max(step, weight - step)
      ctx.weights.set(entry.exerciseId, weight)
    }
  }

  const out: WorkoutExercise = { id: ctx.id(), exerciseId: entry.exerciseId, sets }
  if (entry.restSec !== undefined) out.restSec = entry.restSec
  if (entry.supersetId !== undefined) out.supersetId = entry.supersetId
  return { exercise: out, endAt: clock }
}

function toWorkout(
  ctx: Ctx,
  name: string,
  startedAt: Ts,
  exercises: WorkoutExercise[],
  endedAt: Ts,
  extra: Partial<Workout> = {},
): Workout {
  return {
    id: ctx.id(),
    name,
    startedAt,
    endedAt,
    day: toDay(startedAt),
    durationSec: Math.round((endedAt - startedAt) / 1000),
    exercises,
    exerciseIds: [...new Set(exercises.map((e) => e.exerciseId))],
    totals: summarizeWorkout(exercises, ctx.library),
    source: 'demo',
    createdAt: endedAt,
    updatedAt: endedAt,
    ...extra,
  }
}

const NOTES = [
  'Bar speed was good today.',
  'Short on sleep, kept a rep in reserve.',
  'Gym was packed, swapped the order around.',
  'Felt strong after the rest day.',
  'Lower back a bit tight, extra warm-up.',
]

/**
 * Build the training side of the demo data. `monday` is the first day of the
 * first week; nothing is generated after `now`.
 */
export function buildTraining(options: {
  rng: Rng
  id: () => string
  library: ReadonlyMap<string, Exercise>
  monday: Day
  now: Ts
}): TrainingSeed {
  const { rng, id, monday, now } = options
  const createdAt = dayAt(monday, 9)

  // A custom exercise, to show how they sit beside the built-in ones.
  const landmine: Exercise = {
    id: LANDMINE_ID,
    name: 'Landmine Press',
    category: 'strength',
    equipment: 'barbell',
    primary: ['front_delts'],
    secondary: ['chest', 'triceps'],
    mechanics: 'compound',
    force: 'push',
    tracking: 'weight_reps',
    instructions: ['Wedge one end of a bar into a corner.', 'Press the free end up and forward from shoulder height.', 'Lower it under control.'],
    isCustom: true,
  }
  const library = new Map(options.library)
  library.set(landmine.id, landmine)
  const ctx: Ctx = { rng, id, library, now, weights: new Map() }

  const template = getProgramTemplate('upper-lower-4')
  if (!template) throw new Error('The upper-lower-4 program template is missing')
  const built = buildProgramFromTemplate(template, library, id, createdAt)
  const program = built.program
  const programRoutines = built.routines

  const programFolder: Folder = { id: id(), name: 'Upper / Lower', order: 0, createdAt, updatedAt: createdAt }
  const extrasFolder: Folder = { id: id(), name: 'Extras', order: 1, createdAt, updatedAt: createdAt }
  for (const routine of programRoutines) routine.folderId = programFolder.id

  const entry = (exerciseId: string, sets: number, repsMin: number, repsMax: number, extra: Partial<RoutineExercise> = {}): RoutineExercise => ({
    id: id(),
    exerciseId,
    sets: Array.from({ length: sets }, () => ({ id: id(), type: 'normal' as const, repsMin, repsMax })),
    ...extra,
  })
  const extras: Routine = {
    id: id(),
    name: 'Weekend extras',
    folderId: extrasFolder.id,
    order: 0,
    exercises: [
      entry(landmine.id, 3, 8, 12, { restSec: 120 }),
      entry('push-up', 3, 12, 25, { restSec: 75, supersetId: 'demo-superset-1' }),
      entry('hanging-leg-raise', 3, 8, 15, { restSec: 75, supersetId: 'demo-superset-1' }),
      { id: id(), exerciseId: 'plank', restSec: 60, sets: [1, 2].map(() => ({ id: id(), type: 'normal' as const, durationSec: 45 })) },
    ].filter((e) => library.has(e.exerciseId)),
    createdAt,
    updatedAt: createdAt,
  }
  const arms: Routine = {
    id: id(),
    name: 'Arms and abs',
    folderId: extrasFolder.id,
    order: 1,
    note: 'Quick session for busy days.',
    exercises: [
      entry('dumbbell-bicep-curl', 3, 10, 12, { restSec: 75 }),
      entry('cable-triceps-pushdown', 3, 10, 12, { restSec: 75 }),
      entry('dumbbell-hammer-curl', 2, 10, 15, { restSec: 60 }),
      entry('cable-crunch', 3, 10, 15, { restSec: 60 }),
    ].filter((e) => library.has(e.exerciseId)),
    createdAt,
    updatedAt: createdAt,
  }

  const workouts: Workout[] = []
  const legDays = new Set<Day>()
  const trainingDays = new Set<Day>()
  const lastPerformed = new Map<string, Ts>()
  const today = toDay(now)
  const totalWeeks = Math.floor(diffDays(monday, today) / 7) + 1
  let lastSlot: { weekIndex: number; dayIndex: number } | undefined
  let cycle = 0
  const completed: ActiveProgram['completed'] = []

  for (let week = 0; week < totalWeeks; week++) {
    const weekStart = addDays(monday, week * 7)
    const programWeekIndex = week % program.weeks.length
    const programWeek = program.weeks[programWeekIndex] as Program['weeks'][number]
    const weekOff = week === 21
    if (programWeekIndex === 0 && week > 0) {
      cycle += 1
      completed.length = 0
    }

    programWeek.days.forEach((slot, dayIndex) => {
      let day = addDays(weekStart, DAY_OFFSETS[dayIndex] ?? dayIndex)
      // Now and then a session slips to the next day.
      if ((dayIndex === 1 || dayIndex === 3) && rng.chance(0.1)) day = addDays(day, 1)
      const morning = rng.chance(0.12)
      const startedAt = morning ? dayAt(day, 6, rng.int(30, 55)) : dayAt(day, 17, rng.int(10, 59)) + rng.int(0, 40) * 60_000
      const skipped = weekOff || rng.chance(0.07)
      const routine = programRoutines.find((r) => r.id === slot.routineId)
      if (!routine || startedAt > now) return
      lastSlot = { weekIndex: programWeekIndex, dayIndex }
      if (skipped) return

      let clock = startedAt
      const exercises: WorkoutExercise[] = []
      for (const item of routine.exercises) {
        const result = simulateExercise(ctx, item, week, programWeek.deload === true, clock)
        exercises.push(result.exercise)
        clock = result.endAt + 60_000
      }
      if (clock > now) return
      const extra: Partial<Workout> = {
        routineId: routine.id,
        program: { programId: program.id, weekIndex: programWeekIndex, dayIndex },
      }
      if (programWeek.deload) extra.deload = true
      if (rng.chance(0.12)) extra.note = rng.pick(NOTES)
      const workout = toWorkout(ctx, routine.name, startedAt, exercises, clock, extra)
      workouts.push(workout)
      completed.push({ weekIndex: programWeekIndex, dayIndex, workoutId: workout.id, ts: workout.endedAt })
      lastPerformed.set(routine.id, startedAt)
      trainingDays.add(workout.day)
      if (routine.name.startsWith('Lower')) legDays.add(workout.day)
    })

    // Every few weeks, a short Saturday session outside the program.
    if (!weekOff && week % 5 === 2) {
      const day = addDays(weekStart, 5)
      const startedAt = dayAt(day, 10, rng.int(0, 45))
      let clock = startedAt
      const exercises: WorkoutExercise[] = []
      for (const item of extras.exercises) {
        const result = simulateExercise(ctx, item, week, false, clock)
        exercises.push(result.exercise)
        clock = result.endAt + 45_000
      }
      if (clock <= now) {
        workouts.push(toWorkout(ctx, extras.name, startedAt, exercises, clock, { routineId: extras.id }))
        lastPerformed.set(extras.id, startedAt)
        trainingDays.add(day)
      }
    }
  }

  const routines = [...programRoutines, extras, arms]
  for (const routine of routines) {
    const ts = lastPerformed.get(routine.id)
    if (ts !== undefined) routine.lastPerformedAt = ts
  }

  const position = lastSlot ? nextPosition(program, lastSlot) : { weekIndex: 0, dayIndex: 0, wrapped: false }
  const activeProgram: ActiveProgram = {
    id: 'active',
    programId: program.id,
    startedAt: createdAt,
    weekIndex: position.weekIndex,
    dayIndex: position.dayIndex,
    cycle: cycle + (position.wrapped ? 1 : 0),
    completed: position.wrapped ? [] : [...completed],
  }

  return {
    folders: [programFolder, extrasFolder],
    routines,
    programs: [program],
    activeProgram: [activeProgram],
    workouts,
    customExercises: [landmine],
    legDays,
    trainingDays,
  }
}
