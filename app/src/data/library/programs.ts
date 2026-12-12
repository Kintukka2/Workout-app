/**
 * Built-in program templates. `programsRepo.installTemplate(id)` turns one
 * into real routines and a program the user can then edit freely.
 *
 * Every exercise id here exists in both the generated library and the staple
 * fallback list.
 */
import { defaultSetTargets } from '../builders'
import type {
  Exercise,
  ExperienceLevel,
  Program,
  ProgramWeek,
  ProgressionRule,
  Routine,
  RoutineExercise,
  SetTemplate,
  TrainingGoal,
} from '../types'

export interface ProgramTemplateExercise {
  exerciseId: string
  /** Working sets. */
  sets: number
  repsMin: number
  repsMax: number
  /** Warm-up sets before the working sets. Default 0. */
  warmups?: number
  restSec?: number
  /** Default: the user's default progression rule. */
  progression?: ProgressionRule
}

export interface ProgramTemplateRoutine {
  /** Referenced by `schedule`. */
  key: string
  name: string
  exercises: ProgramTemplateExercise[]
}

export interface ProgramTemplate {
  id: string
  name: string
  description: string
  level: ExperienceLevel
  goal: TrainingGoal
  daysPerWeek: number
  /** Length of one run, weeks. */
  weeks: number
  routines: ProgramTemplateRoutine[]
  /** Routine keys for the training days of a week. With several patterns, weeks cycle through them. */
  schedule: string[][]
  /** Make every n-th week lighter: weights at 90% and one working set fewer. */
  deloadEvery?: number
}

const ex = (
  exerciseId: string,
  sets: number,
  repsMin: number,
  repsMax: number,
  extra: Partial<ProgramTemplateExercise> = {},
): ProgramTemplateExercise => ({ exerciseId, sets, repsMin, repsMax, ...extra })

const HEAVY = { warmups: 2, restSec: 180 }
const LINEAR: ProgressionRule = { kind: 'linear' }

export const PROGRAM_TEMPLATES: readonly ProgramTemplate[] = [
  {
    id: 'upper-lower-4',
    name: 'Upper / Lower',
    description:
      'Four days a week, each half of the body twice. A heavier and a lighter day for each, with a lighter week every fourth.',
    level: 'intermediate',
    goal: 'hypertrophy',
    daysPerWeek: 4,
    weeks: 8,
    deloadEvery: 4,
    schedule: [['upper-a', 'lower-a', 'upper-b', 'lower-b']],
    routines: [
      {
        key: 'upper-a',
        name: 'Upper A',
        exercises: [
          ex('barbell-bench-press', 4, 6, 8, HEAVY),
          ex('barbell-bent-over-row', 4, 6, 8, { restSec: 150 }),
          ex('barbell-overhead-press', 3, 8, 10, { restSec: 150 }),
          ex('cable-lat-pulldown', 3, 8, 12),
          ex('dumbbell-lateral-raise', 3, 12, 20, { restSec: 75 }),
          ex('cable-triceps-pushdown', 3, 10, 15, { restSec: 75 }),
          ex('dumbbell-bicep-curl', 3, 8, 12, { restSec: 75 }),
        ],
      },
      {
        key: 'lower-a',
        name: 'Lower A',
        exercises: [
          ex('barbell-squat', 4, 5, 8, HEAVY),
          ex('barbell-romanian-deadlift', 3, 8, 10, { restSec: 150 }),
          ex('machine-leg-press', 3, 10, 12),
          ex('machine-lying-leg-curl', 3, 8, 12, { restSec: 90 }),
          ex('machine-standing-calf-raise', 3, 10, 15, { restSec: 75 }),
          ex('hanging-leg-raise', 3, 8, 15, { restSec: 75 }),
        ],
      },
      {
        key: 'upper-b',
        name: 'Upper B',
        exercises: [
          ex('dumbbell-incline-bench-press', 4, 8, 10, { warmups: 1, restSec: 150 }),
          ex('pull-up', 4, 6, 10, { restSec: 150 }),
          ex('dumbbell-seated-overhead-press', 3, 8, 10),
          ex('cable-seated-row', 3, 8, 12),
          ex('cable-face-pull', 3, 12, 20, { restSec: 75 }),
          ex('ez-bar-skullcrusher', 3, 8, 12, { restSec: 75 }),
          ex('dumbbell-hammer-curl', 3, 8, 12, { restSec: 75 }),
        ],
      },
      {
        key: 'lower-b',
        name: 'Lower B',
        exercises: [
          ex('barbell-deadlift', 3, 4, 6, HEAVY),
          ex('dumbbell-bulgarian-split-squat', 3, 8, 10),
          ex('machine-leg-extension', 3, 10, 15, { restSec: 90 }),
          ex('machine-seated-leg-curl', 3, 8, 12, { restSec: 90 }),
          ex('machine-seated-calf-raise', 3, 10, 15, { restSec: 75 }),
          ex('cable-crunch', 3, 10, 15, { restSec: 75 }),
        ],
      },
    ],
  },
  {
    id: 'full-body-3',
    name: 'Full Body',
    description: 'Three sessions a week that each train the whole body. A good base when time is short.',
    level: 'beginner',
    goal: 'general_health',
    daysPerWeek: 3,
    weeks: 8,
    schedule: [['full-a', 'full-b', 'full-c']],
    routines: [
      {
        key: 'full-a',
        name: 'Full Body A',
        exercises: [
          ex('barbell-squat', 3, 6, 10, HEAVY),
          ex('barbell-bench-press', 3, 6, 10, { warmups: 1, restSec: 150 }),
          ex('cable-seated-row', 3, 8, 12),
          ex('dumbbell-lateral-raise', 2, 12, 20, { restSec: 75 }),
          ex('plank', 3, 0, 0, { restSec: 60 }),
        ],
      },
      {
        key: 'full-b',
        name: 'Full Body B',
        exercises: [
          ex('barbell-deadlift', 3, 5, 8, HEAVY),
          ex('barbell-overhead-press', 3, 6, 10, { warmups: 1, restSec: 150 }),
          ex('cable-lat-pulldown', 3, 8, 12),
          ex('machine-leg-press', 2, 10, 15),
          ex('dumbbell-bicep-curl', 2, 8, 12, { restSec: 75 }),
        ],
      },
      {
        key: 'full-c',
        name: 'Full Body C',
        exercises: [
          ex('dumbbell-bulgarian-split-squat', 3, 8, 12),
          ex('dumbbell-incline-bench-press', 3, 8, 12),
          ex('dumbbell-single-arm-row', 3, 8, 12),
          ex('barbell-romanian-deadlift', 3, 8, 12, { restSec: 150 }),
          ex('cable-triceps-pushdown', 2, 10, 15, { restSec: 75 }),
        ],
      },
    ],
  },
  {
    id: 'push-pull-legs-6',
    name: 'Push / Pull / Legs',
    description: 'Six days a week: pushing muscles, pulling muscles and legs, each twice. High volume for experienced lifters.',
    level: 'advanced',
    goal: 'hypertrophy',
    daysPerWeek: 6,
    weeks: 8,
    deloadEvery: 4,
    schedule: [['push', 'pull', 'legs', 'push', 'pull', 'legs']],
    routines: [
      {
        key: 'push',
        name: 'Push',
        exercises: [
          ex('barbell-bench-press', 4, 6, 8, HEAVY),
          ex('dumbbell-seated-overhead-press', 3, 8, 10, { restSec: 150 }),
          ex('dumbbell-incline-bench-press', 3, 8, 12),
          ex('dumbbell-lateral-raise', 4, 12, 20, { restSec: 75 }),
          ex('cable-triceps-pushdown', 3, 10, 15, { restSec: 75 }),
          ex('cable-overhead-triceps-extension', 3, 10, 15, { restSec: 75 }),
        ],
      },
      {
        key: 'pull',
        name: 'Pull',
        exercises: [
          ex('barbell-deadlift', 3, 4, 6, HEAVY),
          ex('pull-up', 3, 6, 10, { restSec: 150 }),
          ex('cable-seated-row', 3, 8, 12),
          ex('cable-face-pull', 3, 12, 20, { restSec: 75 }),
          ex('barbell-bicep-curl', 3, 8, 12, { restSec: 75 }),
          ex('dumbbell-hammer-curl', 3, 8, 12, { restSec: 75 }),
        ],
      },
      {
        key: 'legs',
        name: 'Legs',
        exercises: [
          ex('barbell-squat', 4, 5, 8, HEAVY),
          ex('barbell-romanian-deadlift', 3, 8, 10, { restSec: 150 }),
          ex('machine-leg-press', 3, 10, 12),
          ex('machine-lying-leg-curl', 3, 8, 12, { restSec: 90 }),
          ex('machine-leg-extension', 3, 10, 15, { restSec: 90 }),
          ex('machine-standing-calf-raise', 4, 10, 15, { restSec: 75 }),
        ],
      },
    ],
  },
  {
    id: 'strength-5x5',
    // A multiplication sign, not the letter: the name is set in capitals in places.
    name: '5 × 5 Strength',
    description:
      'Three days a week, two alternating sessions of the big barbell lifts for five sets of five, adding weight every session.',
    level: 'beginner',
    goal: 'strength',
    daysPerWeek: 3,
    weeks: 12,
    schedule: [
      ['a', 'b', 'a'],
      ['b', 'a', 'b'],
    ],
    routines: [
      {
        key: 'a',
        name: 'Workout A',
        exercises: [
          ex('barbell-squat', 5, 5, 5, { warmups: 2, restSec: 180, progression: LINEAR }),
          ex('barbell-bench-press', 5, 5, 5, { warmups: 2, restSec: 180, progression: LINEAR }),
          ex('barbell-bent-over-row', 5, 5, 5, { warmups: 1, restSec: 180, progression: LINEAR }),
        ],
      },
      {
        key: 'b',
        name: 'Workout B',
        exercises: [
          ex('barbell-squat', 5, 5, 5, { warmups: 2, restSec: 180, progression: LINEAR }),
          ex('barbell-overhead-press', 5, 5, 5, { warmups: 2, restSec: 180, progression: LINEAR }),
          ex('barbell-deadlift', 1, 5, 5, { warmups: 2, restSec: 180, progression: LINEAR }),
        ],
      },
    ],
  },
]

export function getProgramTemplate(id: string): ProgramTemplate | undefined {
  return PROGRAM_TEMPLATES.find((t) => t.id === id)
}

export interface BuiltProgram {
  program: Program
  /** The routines the program's days point at, one per template routine, in template order. */
  routines: Routine[]
}

/**
 * Turn a template into a program and its routines, ready to store. Pure:
 * pass the exercises by id, an id generator and a timestamp. Exercises the
 * library does not have are left out of the routines.
 */
export function buildProgramFromTemplate(
  template: ProgramTemplate,
  library: ReadonlyMap<string, Exercise>,
  makeId: () => string,
  now: number,
): BuiltProgram {
  const programId = makeId()
  const routineIds = new Map<string, string>()
  const routines: Routine[] = template.routines.map((spec, order) => {
    const exercises: RoutineExercise[] = []
    for (const item of spec.exercises) {
      const exercise = library.get(item.exerciseId)
      if (!exercise) continue
      const targets = defaultSetTargets(exercise)
      const usesReps = exercise.tracking !== 'duration' && exercise.tracking !== 'distance_duration'
      if (usesReps && item.repsMax > 0) {
        targets.repsMin = item.repsMin
        targets.repsMax = item.repsMax
      }
      const sets: SetTemplate[] = []
      for (let i = 0; i < (item.warmups ?? 0); i++) sets.push({ id: makeId(), type: 'warmup' })
      for (let i = 0; i < Math.max(1, item.sets); i++) sets.push({ id: makeId(), type: 'normal', ...targets })
      const entry: RoutineExercise = { id: makeId(), exerciseId: exercise.id, sets }
      if (item.restSec !== undefined) entry.restSec = item.restSec
      if (item.progression) entry.progression = item.progression
      exercises.push(entry)
    }
    const id = makeId()
    routineIds.set(spec.key, id)
    return { id, name: spec.name, exercises, order, programId, createdAt: now, updatedAt: now }
  })

  const weeks: ProgramWeek[] = []
  for (let w = 0; w < template.weeks; w++) {
    const pattern = template.schedule[w % template.schedule.length] as string[]
    const week: ProgramWeek = {
      id: makeId(),
      days: pattern.map((key) => ({
        id: makeId(),
        name: template.routines.find((r) => r.key === key)?.name ?? key,
        routineId: routineIds.get(key) as string,
      })),
    }
    if (template.deloadEvery !== undefined && (w + 1) % template.deloadEvery === 0) {
      Object.assign(week, { name: 'Deload', deload: true, intensity: 0.9, setDelta: -1 })
    }
    weeks.push(week)
  }

  const program: Program = {
    id: programId,
    name: template.name,
    description: template.description,
    level: template.level,
    goal: template.goal,
    weeks,
    templateId: template.id,
    createdAt: now,
    updatedAt: now,
  }
  return { program, routines }
}
