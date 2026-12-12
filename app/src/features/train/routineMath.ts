/**
 * Numbers and short texts derived from a routine: how many sets it has, how
 * long it should take, which muscles it trains and how its targets read on
 * one line. Pure; the screens pass in settings and the exercise index.
 */
import type {
  Exercise,
  MuscleGroupId,
  MuscleId,
  Routine,
  RoutineExercise,
  SetTemplate,
  TrackingType,
  Workout,
} from '@/data/types'
import { MUSCLE_GROUP_IDS, MUSCLE_IDS, MUSCLES } from '@/data/types'

const isWarmup = (set: Pick<SetTemplate, 'type'>): boolean => set.type === 'warmup'

export interface SetCounts {
  /** Every planned set that is not a warm-up. */
  working: number
  warmups: number
}

export function countSets(exercises: readonly Pick<RoutineExercise, 'sets'>[]): SetCounts {
  let working = 0
  let warmups = 0
  for (const entry of exercises) {
    for (const set of entry.sets) {
      if (isWarmup(set)) warmups += 1
      else working += 1
    }
  }
  return { working, warmups }
}

// --- duration ----------------------------------------------------------------

export interface DurationPrefs {
  /** Rest after a working set when neither the set nor the exercise says, seconds. */
  defaultRestSec: number
  /** Rest after a warm-up set, seconds. */
  warmupRestSec: number
}

/** Seconds a rep takes, plus getting into position. */
const SECONDS_PER_REP = 3.5
const SETUP_SEC = 12
/** Time to move between exercises and load the next one. */
const CHANGEOVER_SEC = 75
/** Pause between the exercises of a superset. */
const SUPERSET_GAP_SEC = 15

function workSeconds(set: SetTemplate): number {
  if (set.durationSec !== undefined && set.durationSec > 0) return set.durationSec + SETUP_SEC
  const min = set.repsMin ?? set.repsMax
  const max = set.repsMax ?? set.repsMin
  const reps = min !== undefined && max !== undefined ? (min + max) / 2 : 10
  return reps * SECONDS_PER_REP + SETUP_SEC
}

/**
 * How long a routine should take from the plan alone: time under the bar plus
 * the planned rests, with a changeover between exercises. Exercises in a
 * superset share one rest per round.
 */
export function estimateDurationSec(exercises: readonly RoutineExercise[], prefs: DurationPrefs): number {
  let total = 0
  exercises.forEach((entry, index) => {
    if (entry.sets.length === 0) return
    const next = exercises[index + 1]
    // Every member of a superset but its last rests only for the walk to the next one.
    const leadsIntoPartner = entry.supersetId !== undefined && next?.supersetId === entry.supersetId
    entry.sets.forEach((set, setIndex) => {
      total += workSeconds(set)
      const isLastSet = setIndex === entry.sets.length - 1
      if (leadsIntoPartner) {
        total += SUPERSET_GAP_SEC
      } else if (!isLastSet) {
        total += set.restSec ?? (isWarmup(set) ? prefs.warmupRestSec : (entry.restSec ?? prefs.defaultRestSec))
      }
    })
    if (!leadsIntoPartner && index < exercises.length - 1) total += CHANGEOVER_SEC
  })
  return Math.round(total)
}

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? (sorted[middle] as number) : ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2
}

/**
 * How long a routine usually takes, from its recent sessions: the median of
 * the last five (lighter sessions left out). `undefined` with fewer than two
 * to go on, when the plan-based estimate is the better guess.
 */
export function typicalDurationSec(
  workouts: readonly Pick<Workout, 'routineId' | 'durationSec' | 'deload' | 'startedAt'>[],
  routineId: string,
): number | undefined {
  const durations = workouts
    .filter((workout) => workout.routineId === routineId && !workout.deload && workout.durationSec > 0)
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, 5)
    .map((workout) => workout.durationSec)
  return durations.length >= 2 ? Math.round(median(durations)) : undefined
}

// --- muscles -----------------------------------------------------------------

type ExerciseIndex = ReadonlyMap<string, Pick<Exercise, 'primary' | 'secondary'>>

/** Working sets per muscle: a full set for each primary muscle, half for each secondary. */
export function routineMuscleSets(exercises: readonly RoutineExercise[], index: ExerciseIndex): Record<MuscleId, number> {
  const sets = Object.fromEntries(MUSCLE_IDS.map((muscle) => [muscle, 0])) as Record<MuscleId, number>
  for (const entry of exercises) {
    const exercise = index.get(entry.exerciseId)
    if (!exercise) continue
    const working = entry.sets.filter((set) => !isWarmup(set)).length
    for (const muscle of exercise.primary) sets[muscle] += working
    for (const muscle of exercise.secondary) sets[muscle] += working * 0.5
  }
  return sets
}

/** The same, scaled so the most trained muscle is 1: the shape a body figure takes. */
export function muscleLevels(sets: Record<MuscleId, number>): Partial<Record<MuscleId, number>> {
  const max = Math.max(0, ...Object.values(sets))
  if (!(max > 0)) return {}
  const levels: Partial<Record<MuscleId, number>> = {}
  for (const muscle of MUSCLE_IDS) if (sets[muscle] > 0) levels[muscle] = sets[muscle] / max
  return levels
}

export interface GroupLoad {
  group: MuscleGroupId
  sets: number
}

/** Muscle groups by sets, most trained first, groups with nothing left out. */
export function groupLoads(sets: Record<MuscleId, number>): GroupLoad[] {
  return MUSCLE_GROUP_IDS.map((group) => ({
    group,
    sets: MUSCLE_IDS.filter((muscle) => MUSCLES[muscle].group === group).reduce((sum, muscle) => sum + sets[muscle], 0),
  }))
    .filter((load) => load.sets > 0)
    .sort((a, b) => b.sets - a.sets)
}

export interface MuscleLoad {
  muscle: MuscleId
  sets: number
}

/** Muscles by sets, most trained first, muscles with nothing left out. */
export function muscleLoads(sets: Record<MuscleId, number>): MuscleLoad[] {
  return MUSCLE_IDS.map((muscle) => ({ muscle, sets: sets[muscle] }))
    .filter((load) => load.sets > 0)
    .sort((a, b) => b.sets - a.sets)
}

// --- one-line targets ----------------------------------------------------------

/** `6–8`, `5`, or `undefined` when no rep target is set. */
export function repRangeText(min: number | undefined, max: number | undefined): string | undefined {
  const low = min ?? max
  const high = max ?? min
  if (low === undefined || high === undefined) return undefined
  return low === high ? String(high) : `${low}–${high}`
}

export interface TargetFormatters {
  /** `80 kg`. */
  weight: (kg: number) => string
  /** `45s`, `1m 30s`. */
  duration: (sec: number) => string
  /** `400 m`, `2 km`. */
  distance: (m: number) => string
}

/** What one planned set asks for, without its load: `6–8`, `45s`, `400 m`. */
export function setTargetText(set: SetTemplate, tracking: TrackingType, fmt: TargetFormatters): string | undefined {
  switch (tracking) {
    case 'duration':
      return set.durationSec !== undefined ? fmt.duration(set.durationSec) : undefined
    case 'distance_duration': {
      const parts = [
        set.distanceM !== undefined ? fmt.distance(set.distanceM) : undefined,
        set.durationSec !== undefined ? fmt.duration(set.durationSec) : undefined,
      ].filter((part): part is string => part !== undefined)
      return parts.length > 0 ? parts.join(' in ') : undefined
    }
    case 'weight_distance':
      return set.distanceM !== undefined ? fmt.distance(set.distanceM) : undefined
    default:
      return repRangeText(set.repsMin, set.repsMax)
  }
}

/**
 * The working sets of an exercise on one line: `4 × 6–8` when they all ask
 * the same, otherwise each in turn (`8–10, 6–8, 4–6`). Warm-ups are counted
 * separately.
 */
export function workingSetsText(sets: readonly SetTemplate[], tracking: TrackingType, fmt: TargetFormatters): string {
  const working = sets.filter((set) => !isWarmup(set))
  if (working.length === 0) return 'No working sets'
  const targets = working.map((set) => setTargetText(set, tracking, fmt))
  const first = targets[0]
  const uniform = targets.every((target) => target === first)
  if (uniform) return first === undefined ? `${working.length} ${working.length === 1 ? 'set' : 'sets'}` : `${working.length} × ${first}`
  return targets.map((target) => target ?? '–').join(', ')
}

/**
 * An exercise's plan on one line: `2 warm-up · 4 × 6–8 · rest 3:00`.
 *
 * @param rest the rest already formatted, or `undefined` to leave it out
 */
export function entryPlanText(
  sets: readonly SetTemplate[],
  tracking: TrackingType,
  fmt: TargetFormatters,
  rest?: string,
): string {
  const warmups = sets.filter(isWarmup).length
  return [warmups > 0 ? `${warmups} warm-up` : undefined, workingSetsText(sets, tracking, fmt), rest ? `rest ${rest}` : undefined]
    .filter((part): part is string => part !== undefined)
    .join(' · ')
}

/** The planned load of the working sets, when one is set and it is the same on all of them. */
export function uniformTargetWeightKg(sets: readonly SetTemplate[]): number | undefined {
  const working = sets.filter((set) => !isWarmup(set))
  const first = working[0]?.targetWeightKg
  if (first === undefined || !(first > 0)) return undefined
  return working.every((set) => set.targetWeightKg === first) ? first : undefined
}

/** `Bench Press (Barbell)` without its equipment: `Bench Press`. For previews, where room is short. */
export function shortExerciseName(name: string): string {
  const short = name.replace(/\s*\([^)]*\)\s*$/, '').trim()
  return short || name
}

/** Names of a routine's exercises for a preview line: in order, without repeats, equipment left off. */
export function exerciseNames(routine: Pick<Routine, 'exercises'>, index: ReadonlyMap<string, Pick<Exercise, 'name'>>): string[] {
  const seen = new Set<string>()
  const names: string[] = []
  for (const entry of routine.exercises) {
    if (seen.has(entry.exerciseId)) continue
    seen.add(entry.exerciseId)
    names.push(shortExerciseName(index.get(entry.exerciseId)?.name ?? 'Unknown exercise'))
  }
  return names
}
