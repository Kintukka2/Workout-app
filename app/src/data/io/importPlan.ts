/**
 * Turning parsed CSV workouts into records the app can store.
 *
 * `buildImportPlan()` is pure. It matches every exercise name to the library
 * (by name or alias), invents a custom exercise for each name that has no
 * match, builds the workouts and infers a routine from the most recent
 * workout of each name. `commitImportPlan()` writes the plan.
 */
import { toDay } from '@/domain/dates'
import { summarizeWorkout } from '@/domain/volume'
import { db } from '../db'
import { newCustomExerciseId, newId } from '../id'
import { nameTokens } from '../library/names'
import { META_KEYS } from '../repos/meta'
import { workoutsRepo } from '../repos/workouts'
import type {
  EquipmentId,
  Exercise,
  MuscleId,
  Routine,
  RoutineExercise,
  SetTemplate,
  TrackingType,
  Ts,
  Workout,
  WorkoutExercise,
} from '../types'
import type { ImportedExercise, ImportedSet, ImportedWorkout, ImportSource, ParsedImport } from './csv'

export interface ImportPlanOptions {
  /** Finds the library exercise for a name. Use `matchExerciseByName` once the library has loaded. */
  match: (name: string) => Exercise | undefined
  /** Infer routines from the most recent workout of each name. Default true. */
  inferRoutines?: boolean
  /** Names of routines that already exist; none is inferred for these. */
  existingRoutineNames?: readonly string[]
  /** Timestamp for created rows. Default now. */
  now?: Ts
  /** Id generators, replaceable for deterministic tests. */
  newId?: () => string
  newCustomExerciseId?: () => string
}

export interface ResolvedExerciseName {
  /** The name in the file. */
  name: string
  exerciseId: string
  /** The exercise it was matched to, or the custom exercise created for it. */
  exerciseName: string
  /** True when no library exercise matched and a custom one will be created. */
  created: boolean
}

export interface ImportPlan {
  source: ImportSource
  workouts: Workout[]
  /** Custom exercises to create for names with no match. */
  customExercises: Exercise[]
  /** Routines inferred from the latest workout of each name. */
  routines: Routine[]
  /** How every distinct exercise name in the file was resolved. */
  exerciseNames: ResolvedExerciseName[]
  warnings: string[]
}

const EQUIPMENT_WORDS: [words: string[], equipment: EquipmentId][] = [
  [['barbell'], 'barbell'],
  [['dumbbell'], 'dumbbell'],
  [['kettlebell'], 'kettlebell'],
  [['smith'], 'smith'],
  [['cable'], 'cable'],
  [['machine', 'lever'], 'machine'],
  [['band'], 'band'],
  [['ez'], 'ez_bar'],
  [['trap', 'hex'], 'trap_bar'],
  [['plate'], 'plate'],
  [['bodyweight'], 'bodyweight'],
]

/** Rough guess at the muscles of an unknown exercise from words in its name. The user can correct it later. */
const MUSCLE_HINTS: [pattern: RegExp, primary: MuscleId[], secondary: MuscleId[]][] = [
  // Order matters: the first pattern that matches wins, so the specific ones come first.
  [/\b(tricep|pushdown|skull|close grip)\b/, ['triceps'], []],
  [/\b(rear delt|face pull|reverse fly)\b/, ['rear_delts'], ['upper_back']],
  [/\b(upright row)\b/, ['side_delts', 'traps'], []],
  [/\b(lateral raise|side raise)\b/, ['side_delts'], []],
  [/\b(bench|chest|pec|push up|pushup|fly)\b/, ['chest'], ['triceps', 'front_delts']],
  [/\b(dip)\b/, ['chest', 'triceps'], ['front_delts']],
  [/\b(overhead press|shoulder press|military press|shoulder|delt)\b/, ['front_delts'], ['side_delts', 'triceps']],
  [/\b(pulldown|pull down|pull up|pullup|chin up|chinup|lat)\b/, ['lats'], ['biceps', 'upper_back']],
  [/\b(row)\b/, ['upper_back', 'lats'], ['biceps', 'rear_delts']],
  [/\b(shrug)\b/, ['traps'], []],
  [/\b(leg curl|hamstring|good morning)\b/, ['hamstrings'], ['glutes']],
  [/\b(romanian|stiff leg|rdl)\b/, ['hamstrings', 'glutes'], ['lower_back']],
  [/\b(deadlift)\b/, ['lower_back', 'glutes'], ['hamstrings', 'quads', 'traps']],
  [/\b(adduct)/, ['adductors'], []],
  [/\b(abduct)/, ['abductors'], ['glutes']],
  [/\b(hip thrust|glute|kickback)\b/, ['glutes'], ['hamstrings']],
  [/\b(squat|leg press|lunge|leg extension|step up|quad)\b/, ['quads', 'glutes'], ['hamstrings']],
  [/\b(calf)\b/, ['calves'], []],
  [/\b(curl|bicep)\b/, ['biceps'], ['forearms']],
  [/\b(wrist|forearm|grip)\b/, ['forearms'], []],
  [/\b(crunch|sit up|situp|plank|ab|leg raise|knee raise|rollout)\b/, ['abs'], ['obliques']],
  [/\b(twist|oblique|side bend|woodchop)\b/, ['obliques'], ['abs']],
  [/\b(back extension|hyperextension|superman)\b/, ['lower_back'], ['glutes']],
  [/\b(run|jog|treadmill|cycle|bike|elliptical|stair|walk)/, ['quads'], ['calves', 'hamstrings']],
]

function trackingFrom(sets: readonly ImportedSet[]): TrackingType {
  const has = (pick: (s: ImportedSet) => number | undefined): boolean => sets.some((s) => pick(s) !== undefined)
  const weight = has((s) => s.weightKg)
  const reps = has((s) => s.reps)
  const duration = has((s) => s.durationSec)
  const distance = has((s) => s.distanceM)
  if (weight && reps) return 'weight_reps'
  if (weight && distance) return 'weight_distance'
  if (reps) return 'bodyweight_reps'
  if (distance) return 'distance_duration'
  if (duration) return 'duration'
  return 'weight_reps'
}

/**
 * A custom exercise for a name the library does not know. Equipment is read
 * from the name, how it is tracked from the sets that were logged, and the
 * muscles are a best guess from words in the name (possibly none).
 */
export function inferCustomExercise(name: string, sets: readonly ImportedSet[], id: string): Exercise {
  const tokens = nameTokens(name)
  const equipment = EQUIPMENT_WORDS.find(([words]) => words.some((w) => tokens.includes(w)))?.[1] ?? 'other'
  const text = ` ${tokens.join(' ')} `
  const hint = MUSCLE_HINTS.find(([pattern]) => pattern.test(text))
  const tracking = trackingFrom(sets)
  return {
    id,
    name: name.trim(),
    category: tracking === 'distance_duration' ? 'cardio' : 'strength',
    equipment,
    primary: hint ? hint[1] : [],
    secondary: hint ? hint[2] : [],
    tracking,
    instructions: [],
    isCustom: true,
    source: 'import',
  }
}

/** Workout names the source apps give to sessions started without a routine. Not worth a routine. */
const GENERIC_WORKOUT_NAMES = /^((morning|midday|afternoon|evening|night|late night|early morning) )?workout$/i

function rangeTemplates(exercise: WorkoutExercise, newIdFn: () => string): SetTemplate[] {
  const working = exercise.sets.filter((s) => s.type === 'normal' || s.type === 'failure')
  const reps = working.map((s) => s.reps).filter((r): r is number => r !== undefined)
  const min = reps.length > 0 ? Math.min(...reps) : undefined
  const max = reps.length > 0 ? Math.max(...reps) : undefined
  return exercise.sets.map((set) => {
    const template: SetTemplate = { id: newIdFn(), type: set.type }
    if (set.type === 'warmup') {
      // No weight: warm-ups are scaled to the working weight when the routine is started.
      if (set.reps !== undefined) {
        template.repsMin = set.reps
        template.repsMax = set.reps
      }
    } else if (set.type === 'drop') {
      if (set.reps !== undefined) {
        template.repsMin = set.reps
        template.repsMax = set.reps
      }
    } else if (min !== undefined && max !== undefined) {
      template.repsMin = min
      template.repsMax = max
    }
    if (set.durationSec !== undefined && set.reps === undefined) template.durationSec = set.durationSec
    if (set.distanceM !== undefined) template.distanceM = set.distanceM
    return template
  })
}

/** Build everything an import will write, without writing it. */
export function buildImportPlan(parsed: ParsedImport, options: ImportPlanOptions): ImportPlan {
  const makeId = options.newId ?? newId
  const makeCustomId = options.newCustomExerciseId ?? newCustomExerciseId
  const now = options.now ?? Date.now()
  const warnings = [...parsed.warnings]

  // Resolve every distinct name once, collecting the sets seen under it to infer tracking for new exercises.
  const setsByName = new Map<string, ImportedSet[]>()
  for (const workout of parsed.workouts) {
    for (const exercise of workout.exercises) {
      const list = setsByName.get(exercise.name)
      if (list) list.push(...exercise.sets)
      else setsByName.set(exercise.name, [...exercise.sets])
    }
  }
  const resolved = new Map<string, Exercise>()
  const customExercises: Exercise[] = []
  const customByKey = new Map<string, Exercise>()
  const exerciseNames: ResolvedExerciseName[] = []
  for (const [name, sets] of setsByName) {
    let exercise = options.match(name)
    let created = false
    if (!exercise) {
      // Two spellings of one unknown name share a single custom exercise.
      const key = nameTokens(name).sort().join(' ')
      exercise = customByKey.get(key)
      if (!exercise) {
        exercise = inferCustomExercise(name, sets, makeCustomId())
        customByKey.set(key, exercise)
        customExercises.push(exercise)
      }
      created = true
    }
    resolved.set(name, exercise)
    exerciseNames.push({ name, exerciseId: exercise.id, exerciseName: exercise.name, created })
  }

  const index = new Map<string, Exercise>()
  for (const exercise of resolved.values()) index.set(exercise.id, exercise)

  const toWorkout = (source: ImportedWorkout): Workout => {
    const supersets = new Map<string, string>()
    const exercises: WorkoutExercise[] = source.exercises.map((item: ImportedExercise) => {
      const exercise = resolved.get(item.name) as Exercise
      const entry: WorkoutExercise = {
        id: makeId(),
        exerciseId: exercise.id,
        sets: item.sets.map((set) => ({ ...set, id: makeId(), done: true })),
      }
      if (item.note) entry.note = item.note
      if (item.restSec !== undefined) entry.restSec = item.restSec
      if (item.supersetKey !== undefined) {
        const supersetId = supersets.get(item.supersetKey) ?? makeId()
        supersets.set(item.supersetKey, supersetId)
        entry.supersetId = supersetId
      }
      return entry
    })
    const workout: Workout = {
      id: makeId(),
      name: source.name,
      startedAt: source.startedAt,
      endedAt: source.endedAt,
      day: toDay(source.startedAt),
      durationSec: Math.max(0, Math.round((source.endedAt - source.startedAt) / 1000)),
      exercises,
      exerciseIds: [...new Set(exercises.map((e) => e.exerciseId))],
      totals: summarizeWorkout(exercises, index),
      source: parsed.source,
      createdAt: now,
      updatedAt: now,
    }
    if (source.note) workout.note = source.note
    return workout
  }
  const workouts = parsed.workouts.map(toWorkout)

  const routines: Routine[] = []
  if (options.inferRoutines ?? true) {
    const taken = new Set((options.existingRoutineNames ?? []).map((n) => n.trim().toLowerCase()))
    const latest = new Map<string, Workout>()
    for (const workout of workouts) {
      const key = workout.name.trim().toLowerCase()
      if (!key || GENERIC_WORKOUT_NAMES.test(workout.name.trim()) || taken.has(key)) continue
      const current = latest.get(key)
      if (!current || workout.startedAt > current.startedAt) latest.set(key, workout)
    }
    const ordered = [...latest.values()].sort((a, b) => b.startedAt - a.startedAt)
    ordered.forEach((workout, order) => {
      const supersets = new Map<string, string>()
      const exercises: RoutineExercise[] = workout.exercises.map((entry) => {
        const item: RoutineExercise = { id: makeId(), exerciseId: entry.exerciseId, sets: rangeTemplates(entry, makeId) }
        if (entry.restSec !== undefined) item.restSec = entry.restSec
        if (entry.supersetId !== undefined) {
          const supersetId = supersets.get(entry.supersetId) ?? makeId()
          supersets.set(entry.supersetId, supersetId)
          item.supersetId = supersetId
        }
        return item
      })
      routines.push({
        id: makeId(),
        name: workout.name.trim(),
        exercises,
        order,
        lastPerformedAt: workout.startedAt,
        createdAt: now,
        updatedAt: now,
      })
    })
  }

  if (customExercises.length > 0) {
    warnings.push(
      `${customExercises.length} exercise${customExercises.length === 1 ? ' was' : 's were'} not in the library and will be added as custom: ${customExercises
        .slice(0, 8)
        .map((e) => e.name)
        .join(', ')}${customExercises.length > 8 ? ', ...' : ''}.`,
    )
  }

  return { source: parsed.source, workouts, customExercises, routines, exerciseNames, warnings }
}

export interface ImportResult {
  source: ImportSource
  /** Workouts written. */
  workouts: number
  /** Workouts left out because the same workout (name and start time) was already stored. */
  duplicates: number
  customExercises: number
  routines: number
  warnings: string[]
}

/**
 * Write an import plan: custom exercises, workouts (with records rebuilt) and
 * inferred routines. Importing the same file twice adds nothing the second
 * time.
 */
export async function commitImportPlan(plan: ImportPlan): Promise<ImportResult> {
  const existing = new Set<string>()
  await db.workouts.each((w) => existing.add(`${w.startedAt}|${w.name}`))
  const fresh = plan.workouts.filter((w) => !existing.has(`${w.startedAt}|${w.name}`))

  // Only create the custom exercises and routines that the new workouts actually use.
  const usedExercises = new Set(fresh.flatMap((w) => w.exerciseIds))
  const customExercises = plan.customExercises.filter((e) => usedExercises.has(e.id))
  const routineNames = new Set((await db.routines.toArray()).map((r) => r.name.trim().toLowerCase()))
  const freshNames = new Set(fresh.map((w) => w.name.trim().toLowerCase()))
  const offset = routineNames.size
  const routines = plan.routines
    .filter((r) => freshNames.has(r.name.trim().toLowerCase()) && !routineNames.has(r.name.trim().toLowerCase()))
    .map((r, i) => ({ ...r, order: offset + i }))

  if (customExercises.length > 0) await db.exercises.bulkPut(customExercises)
  if (fresh.length > 0) await workoutsRepo.bulkImport(fresh)
  if (routines.length > 0) await db.routines.bulkPut(routines)
  await db.meta.put({ key: META_KEYS.lastImportAt, value: Date.now() })

  return {
    source: plan.source,
    workouts: fresh.length,
    duplicates: plan.workouts.length - fresh.length,
    customExercises: customExercises.length,
    routines: routines.length,
    warnings: plan.warnings,
  }
}
