/**
 * Programs as the Train tab shows them: one shape for a built-in template and
 * for a program the user has added, plus adding and removing one.
 */
import { defaultSetTargets } from '@/data/builders'
import type { ProgramTemplate } from '@/data/library/programs'
import { foldersRepo, programsRepo, routinesRepo } from '@/data/repos'
import type { Exercise, ExperienceLevel, Program, ProgramWeek, Routine, SetTemplate, TrainingGoal } from '@/data/types'
import { repRangeText, workingSetsText, type TargetFormatters } from './routineMath'

/** Exercises by id, for telling timed work from rep work. */
type ExerciseIndex = ReadonlyMap<string, Pick<Exercise, 'tracking' | 'mechanics'>>

/** One exercise of a program day, reduced to what the schedule shows. */
export interface ProgramExerciseView {
  exerciseId: string
  /** `4 × 6–8`. */
  text: string
  warmups: number
}

export interface ProgramRoutineView {
  /** Template routine key, or the stored routine's id. */
  key: string
  name: string
  /** The stored routine's id once the program has been added. */
  routineId?: string
  exercises: ProgramExerciseView[]
}

export interface ProgramWeekView {
  name?: string
  deload: boolean
  intensity: number
  setDelta: number
  /** Keys into `routines`, one per training day. */
  days: { name: string; key: string }[]
}

export interface ProgramView {
  name: string
  description?: string
  level?: ExperienceLevel
  goal?: TrainingGoal
  daysPerWeek: number
  weeks: ProgramWeekView[]
  routines: ProgramRoutineView[]
  sessions: number
}

/**
 * A program's name as it is shown. Names are set in capitals in places, where
 * the letter x of `5 x 5` (as a program added before the library wrote it with
 * a multiplication sign is still stored) reads as `5 X 5`: the sign is put in.
 */
export function programName(name: string): string {
  return name.replace(/(\d)\s*[xX]\s*(?=\d)/g, '$1 × ')
}

const workingText = (sets: number, min: number | undefined, max: number | undefined): string => {
  const range = repRangeText(min, max)
  return range ? `${sets} × ${range}` : `${sets} ${sets === 1 ? 'set' : 'sets'}`
}

/**
 * A built-in template, before it has been added.
 *
 * @param index the exercise library, so that timed exercises read in seconds; without it they read as a set count
 */
export function viewOfTemplate(template: ProgramTemplate, index?: ExerciseIndex, fmt?: TargetFormatters): ProgramView {
  const setsText = (count: number): string => `${count} ${count === 1 ? 'set' : 'sets'}`
  const timedText = (exerciseId: string, count: number): string => {
    // A template writes 0 reps for timed exercises: the hold comes from the library's defaults.
    const exercise = index?.get(exerciseId)
    const seconds = exercise ? defaultSetTargets(exercise).durationSec : undefined
    return seconds !== undefined && fmt ? `${count} × ${fmt.duration(seconds)}` : setsText(count)
  }
  const weeks: ProgramWeekView[] = []
  for (let index = 0; index < template.weeks; index++) {
    const pattern = template.schedule[index % template.schedule.length] ?? []
    const deload = template.deloadEvery !== undefined && (index + 1) % template.deloadEvery === 0
    weeks.push({
      ...(deload ? { name: 'Deload' } : {}),
      deload,
      intensity: deload ? 0.9 : 1,
      setDelta: deload ? -1 : 0,
      days: pattern.map((key) => ({ key, name: template.routines.find((routine) => routine.key === key)?.name ?? key })),
    })
  }
  return {
    name: programName(template.name),
    description: template.description,
    level: template.level,
    goal: template.goal,
    daysPerWeek: template.daysPerWeek,
    weeks,
    routines: template.routines.map((routine) => ({
      key: routine.key,
      name: routine.name,
      exercises: routine.exercises.map((item) => ({
        exerciseId: item.exerciseId,
        text: item.repsMax > 0 ? workingText(item.sets, item.repsMin, item.repsMax) : timedText(item.exerciseId, item.sets),
        warmups: item.warmups ?? 0,
      })),
    })),
    sessions: weeks.reduce((sum, week) => sum + week.days.length, 0),
  }
}

const isWarmup = (set: SetTemplate): boolean => set.type === 'warmup'

/**
 * A program the user has added, with its routines as they are now.
 *
 * @param index the exercise library, so that timed exercises read in seconds
 */
export function viewOfProgram(program: Program, routines: readonly Routine[], index?: ExerciseIndex, fmt?: TargetFormatters): ProgramView {
  const byId = new Map(routines.map((routine) => [routine.id, routine]))
  const used: string[] = []
  for (const week of program.weeks) for (const day of week.days) if (!used.includes(day.routineId)) used.push(day.routineId)

  const routineViews: ProgramRoutineView[] = used.map((id) => {
    const routine = byId.get(id)
    const dayName = program.weeks.flatMap((week) => week.days).find((day) => day.routineId === id)?.name
    return {
      key: id,
      name: routine?.name ?? dayName ?? 'Deleted routine',
      ...(routine ? { routineId: id } : {}),
      exercises: (routine?.exercises ?? []).map((entry) => {
        const working = entry.sets.filter((set) => !isWarmup(set))
        const first = working[0]
        const exercise = index?.get(entry.exerciseId)
        return {
          exerciseId: entry.exerciseId,
          text: exercise && fmt ? workingSetsText(entry.sets, exercise.tracking, fmt) : workingText(working.length, first?.repsMin, first?.repsMax),
          warmups: entry.sets.length - working.length,
        }
      }),
    }
  })

  const weeks: ProgramWeekView[] = program.weeks.map((week: ProgramWeek) => ({
    ...(week.name ? { name: week.name } : {}),
    deload: week.deload === true,
    intensity: week.intensity ?? 1,
    setDelta: week.setDelta ?? 0,
    days: week.days.map((day) => ({ key: day.routineId, name: day.name })),
  }))

  return {
    name: programName(program.name),
    ...(program.description ? { description: program.description } : {}),
    ...(program.level ? { level: program.level } : {}),
    ...(program.goal ? { goal: program.goal } : {}),
    daysPerWeek: Math.max(0, ...program.weeks.map((week) => week.days.length)),
    weeks,
    routines: routineViews,
    sessions: weeks.reduce((sum, week) => sum + week.days.length, 0),
  }
}

/** What a lighter or heavier week changes, in a few words. `undefined` for an ordinary week. */
export function weekNote(week: Pick<ProgramWeekView, 'intensity' | 'setDelta'>): string | undefined {
  const parts: string[] = []
  if (week.intensity !== 1) parts.push(`weights at ${Math.round(week.intensity * 100)}%`)
  if (week.setDelta !== 0) {
    const sets = Math.abs(week.setDelta)
    parts.push(`${sets} set${sets === 1 ? '' : 's'} ${week.setDelta < 0 ? 'fewer' : 'more'} per exercise`)
  }
  if (parts.length === 0) return undefined
  const text = parts.join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export const LEVEL_LABELS: Record<ExperienceLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

/** Who each built-in program suits, written for the templates in `@/data/library/programs`. */
const SUITS: Record<string, string> = {
  'upper-lower-4':
    'Lifters past their first months who can train four days a week and want size with strength. Each muscle is trained twice a week, with a day between.',
  'full-body-3':
    'Anyone starting out or short on time. Three sessions a week cover everything, and a missed day costs little.',
  'push-pull-legs-6':
    'Experienced lifters who recover well and like being in the gym most days. A lot of volume: not the place to start.',
  'strength-5x5':
    'Beginners who want to get strong on the barbell lifts. Few exercises, heavy sets of five, and a little more weight every session.',
}

/** One or two sentences on who a program suits. */
export function programSuits(view: Pick<ProgramView, 'level' | 'daysPerWeek'>, templateId: string | undefined): string {
  const written = templateId ? SUITS[templateId] : undefined
  if (written) return written
  const who = view.level ? `${LEVEL_LABELS[view.level]} lifters` : 'Lifters'
  return `${who} who can train ${view.daysPerWeek} ${view.daysPerWeek === 1 ? 'day' : 'days'} a week.`
}

/** The added program for a template, newest first, if there is one. */
export function findAdded(programs: readonly Program[], templateId: string): Program | undefined {
  return programs.find((program) => program.templateId === templateId)
}

/**
 * Add a built-in program: create it and its routines, gather the routines in
 * a folder named after it, and make it the running program from day one.
 */
export async function addProgram(templateId: string): Promise<Program> {
  const program = await programsRepo.installTemplate(templateId)
  const existing = new Set((await foldersRepo.list()).map((folder) => folder.name))
  let name = program.name
  for (let n = 2; existing.has(name); n++) name = `${program.name} ${n}`
  const folder = await foldersRepo.create(name)
  const routines = (await routinesRepo.list()).filter((routine) => routine.programId === program.id)
  for (const routine of routines) await routinesRepo.update(routine.id, { folderId: folder.id })
  await programsRepo.start(program.id)
  return program
}

/**
 * Remove a program. Its routines go with it unless `keepRoutines` is set, and
 * so do folders that only held them. Workouts are never touched.
 */
export async function removeProgram(program: Program, options: { keepRoutines?: boolean } = {}): Promise<void> {
  const mine = (await routinesRepo.list({ includeArchived: true })).filter((routine) => routine.programId === program.id)
  const folderIds = new Set(mine.map((routine) => routine.folderId).filter((id): id is string => typeof id === 'string'))
  await programsRepo.remove(program.id, options)
  if (options.keepRoutines) return
  const left = await routinesRepo.list({ includeArchived: true })
  for (const folderId of folderIds) {
    if (!left.some((routine) => routine.folderId === folderId)) await foldersRepo.remove(folderId)
  }
}
