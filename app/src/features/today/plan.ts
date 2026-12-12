/**
 * What to do today: pure rules that turn stored training data into the one
 * suggestion the Today card shows. No storage, no clock: everything the rules
 * need is passed in, so they can be unit tested.
 *
 * The card has five states, decided in this order:
 *
 *   resume  a session is being logged right now
 *   done    a workout was already finished today
 *   empty   there is nothing to suggest (no running program, no routines)
 *   rest    a session is lined up, but one of the rest rules applies
 *   train   start the next session
 *
 * Rest rules, first match wins:
 *
 *   goal_met       this week's training days have reached the weekly goal
 *   low_readiness  today's check-in scored readiness as low (under 40)
 *   not_recovered  the muscles the session leans on average under 50% fresh
 *
 * A rest day is a suggestion: the card still names the next session and lets
 * the owner start it.
 */
import type { MuscleId, Routine, RoutineExercise, SetTemplate, Workout } from '@/data/types'
import type { ReadinessLevel } from '@/domain/readiness'
import type { MuscleRecovery } from '@/domain/recovery'
import { lookupExercise, PRIMARY_SET_WEIGHT, SECONDARY_SET_WEIGHT, type ExerciseIndex } from '@/domain/volume'

// ── The next session ───────────────────────────────────────────────────────

/** The session of the running program that comes next, in the shape the card needs. */
export interface ProgramContext {
  programId: string
  programName: string
  /** Name of the program day, e.g. `Upper A`. */
  dayName: string
  /** 1-based week of the program the session belongs to. */
  week: number
  weeks: number
  /** The week is a planned lighter one. */
  deload: boolean
  /** Multiplier on suggested weights this week, when the week sets one. */
  intensity?: number
  /** Working sets added to or removed from every exercise this week. */
  setDelta?: number
}

export interface NextSession {
  /** `program`: the running program's next day. `rotation`: the routine whose turn it is. */
  source: 'program' | 'rotation'
  routine: Routine
  program?: ProgramContext
}

/**
 * The routine whose turn it is when no program is running: the one after the
 * most recently performed routine in display order, wrapping round. With no
 * history at all it is the first routine.
 */
export function nextInRotation(routines: readonly Routine[]): Routine | undefined {
  const usable = routines.filter((routine) => !routine.archived && routine.exercises.length > 0)
  if (usable.length === 0) return undefined
  let latest = -1
  usable.forEach((routine, index) => {
    const at = routine.lastPerformedAt
    if (at === undefined) return
    const best = latest === -1 ? undefined : (usable[latest] as Routine).lastPerformedAt
    if (best === undefined || at > best) latest = index
  })
  if (latest === -1) return usable[0]
  return usable[(latest + 1) % usable.length]
}

// ── What a routine contains ────────────────────────────────────────────────

const isWorkingTemplate = (set: SetTemplate): boolean => set.type !== 'warmup'

export interface ExercisePreview {
  /** Id of the routine entry. */
  id: string
  exerciseId: string
  name: string
  /** Planned working sets. */
  sets: number
  /** `6–8`, `5`, `45 s`, `400 m`, or empty when the sets have no shared target. */
  target: string
}

const EN_DASH = '–'

function sharedValue(sets: readonly SetTemplate[], pick: (set: SetTemplate) => number | undefined): number | undefined {
  const first = sets[0] ? pick(sets[0]) : undefined
  if (first === undefined) return undefined
  return sets.every((set) => pick(set) === first) ? first : undefined
}

/** The target the working sets of an entry share, as short text. */
export function formatSetTarget(sets: readonly SetTemplate[]): string {
  const working = sets.filter(isWorkingTemplate)
  if (working.length === 0) return ''
  const seconds = sharedValue(working, (set) => set.durationSec)
  const metres = sharedValue(working, (set) => set.distanceM)
  if (metres !== undefined && metres > 0) return metres >= 1000 ? `${Math.round(metres / 100) / 10} km` : `${metres} m`
  if (seconds !== undefined && seconds > 0) return seconds >= 120 && seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} s`
  const min = sharedValue(working, (set) => set.repsMin)
  const max = sharedValue(working, (set) => set.repsMax)
  const low = min ?? max
  const high = max ?? min
  if (low === undefined || high === undefined || high <= 0) return ''
  return low === high || low <= 0 ? String(high) : `${low}${EN_DASH}${high}`
}

/**
 * Working sets of one entry once a program week's change is applied, the way
 * the progression engine applies it: sets are added or taken away, but an
 * exercise never drops below one set.
 */
function workingSets(entry: RoutineExercise, setDelta: number): number {
  const planned = entry.sets.filter(isWorkingTemplate).length
  return planned === 0 ? 0 : Math.max(1, planned + Math.round(setDelta))
}

/**
 * Every exercise of a routine with its planned sets, for the preview list.
 *
 * @param setDelta working sets a program week adds to (or, negative, takes from) every exercise
 */
export function previewExercises(routine: Pick<Routine, 'exercises'>, index: ExerciseIndex, setDelta = 0): ExercisePreview[] {
  return routine.exercises.map((entry) => ({
    id: entry.id,
    exerciseId: entry.exerciseId,
    name: lookupExercise(index, entry.exerciseId)?.name ?? 'Unknown exercise',
    sets: workingSets(entry, setDelta),
    target: formatSetTarget(entry.sets),
  }))
}

/** Planned working sets in a routine, with a program week's change applied. */
export function plannedSets(routine: Pick<Routine, 'exercises'>, setDelta = 0): number {
  return routine.exercises.reduce((sum, entry) => sum + workingSets(entry, setDelta), 0)
}

/**
 * What a program's lighter (or heavier) week changes, in words:
 * `weights at 90%, one set fewer per exercise`. Empty when the week changes nothing.
 */
export function weekAdjustment(program: Pick<ProgramContext, 'intensity' | 'setDelta'>): string {
  const parts: string[] = []
  if (program.intensity !== undefined && Math.abs(program.intensity - 1) > 0.001) {
    parts.push(`weights at ${Math.round(program.intensity * 100)}%`)
  }
  const delta = Math.round(program.setDelta ?? 0)
  if (delta !== 0) {
    const count = Math.abs(delta)
    parts.push(`${count === 1 ? 'one set' : `${count} sets`} ${delta < 0 ? 'fewer' : 'more'} per exercise`)
  }
  return parts.join(', ')
}

export interface MuscleLoad {
  muscle: MuscleId
  /** Planned working sets of exercises that train the muscle as a primary one. */
  direct: number
  /** Planned set-equivalents: a working set counts 1 for a primary muscle and 0.5 for a secondary one. */
  sets: number
}

/**
 * The muscles a routine trains. Direct work leads: the muscles with the most
 * sets as a primary mover come first, and assisting work only settles ties.
 * That keeps "bench, row, press" reading as chest, back and shoulders rather
 * than as the triceps that assist all three.
 */
export function routineMuscles(routine: Pick<Routine, 'exercises'>, index: ExerciseIndex): MuscleLoad[] {
  const load = new Map<MuscleId, MuscleLoad>()
  const add = (muscle: MuscleId, working: number, primary: boolean): void => {
    const row = load.get(muscle) ?? { muscle, direct: 0, sets: 0 }
    row.sets += working * (primary ? PRIMARY_SET_WEIGHT : SECONDARY_SET_WEIGHT)
    if (primary) row.direct += working
    load.set(muscle, row)
  }
  for (const entry of routine.exercises) {
    const exercise = lookupExercise(index, entry.exerciseId)
    if (!exercise) continue
    const working = entry.sets.filter(isWorkingTemplate).length
    if (working === 0) continue
    const primary = new Set(exercise.primary)
    for (const muscle of primary) add(muscle, working, true)
    for (const muscle of new Set(exercise.secondary)) {
      if (!primary.has(muscle)) add(muscle, working, false)
    }
  }
  return [...load.values()].sort((a, b) => b.direct - a.direct || b.sets - a.sets)
}

/** The muscles a session is "about": those with at least three direct sets, or failing that the ones trained directly. */
export function targetMuscles(routine: Pick<Routine, 'exercises'>, index: ExerciseIndex, limit = 3): MuscleLoad[] {
  const direct = routineMuscles(routine, index).filter((row) => row.direct > 0)
  const main = direct.filter((row) => row.direct >= 3)
  return (main.length > 0 ? main : direct).slice(0, limit)
}

// ── How long it takes ──────────────────────────────────────────────────────

export interface DurationPrefs {
  /** Rest after a working set when neither the set nor the exercise sets one, seconds. */
  defaultRestSec: number
  /** Rest after a warm-up set, seconds. */
  warmupRestSec: number
}

/** Seconds under the bar for a set that is not timed. */
const WORK_SEC = { warmup: 30, working: 45 }
/** Changing station, loading the bar. */
const SETUP_SEC = 75

function entrySeconds(entry: RoutineExercise, prefs: DurationPrefs): number {
  let total = SETUP_SEC
  for (const set of entry.sets) {
    const warmup = set.type === 'warmup'
    const work = set.durationSec ?? (warmup ? WORK_SEC.warmup : WORK_SEC.working)
    // A drop set follows straight on from the set before it.
    const rest = set.type === 'drop' ? 0 : (set.restSec ?? (warmup ? prefs.warmupRestSec : (entry.restSec ?? prefs.defaultRestSec)))
    total += work + rest
  }
  return total
}

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2
}

export interface DurationEstimate {
  seconds: number
  /** `history`: the median of recent sessions of this routine. `plan`: sets, rests and changeovers added up. */
  basis: 'history' | 'plan'
}

/**
 * How long a routine is likely to take. Two or more past sessions of the
 * routine beat any model, so their median is used (the latest five); without
 * them the planned sets, their rests and a changeover per exercise are added
 * up. Supersets are counted as if done one after the other, which
 * overestimates them a little.
 *
 * @param pastDurationsSec durations of earlier sessions of this routine, newest first
 */
export function estimateDuration(
  routine: Pick<Routine, 'exercises'>,
  prefs: DurationPrefs,
  pastDurationsSec: readonly number[] = [],
): DurationEstimate {
  const past = pastDurationsSec.filter((seconds) => seconds > 0).slice(0, 5)
  if (past.length >= 2) return { seconds: Math.round(median(past)), basis: 'history' }
  if (routine.exercises.length === 0) return { seconds: 0, basis: 'plan' }
  const planned = routine.exercises.reduce((sum, entry) => sum + entrySeconds(entry, prefs), 0)
  // No rest is taken after the very last set.
  const lastEntry = routine.exercises[routine.exercises.length - 1] as RoutineExercise
  const lastSet = lastEntry.sets[lastEntry.sets.length - 1]
  const trailing = lastSet
    ? lastSet.type === 'drop'
      ? 0
      : (lastSet.restSec ?? (lastSet.type === 'warmup' ? prefs.warmupRestSec : (lastEntry.restSec ?? prefs.defaultRestSec)))
    : 0
  return { seconds: Math.max(0, Math.round(planned - trailing)), basis: 'plan' }
}

/** Minutes rounded to the nearest five, never under five: an estimate should not look exact. */
export function roundedMinutes(seconds: number): number {
  return Math.max(5, Math.round(seconds / 300) * 5)
}

// ── The plan ───────────────────────────────────────────────────────────────

export type RestReason =
  | { kind: 'goal_met'; sessions: number; target: number }
  | { kind: 'low_readiness'; score: number }
  | {
      kind: 'not_recovered'
      /** The least recovered target muscles, worst first (two at most). */
      muscles: MuscleId[]
      /** Mean freshness of the session's target muscles, 0-1. */
      freshness: number
      /** Hours until the slowest of them is fresh again. */
      hoursToFresh: number
    }

export type TodayWorkout = Pick<Workout, 'id' | 'name' | 'durationSec' | 'totals' | 'endedAt'>

export type TodayPlan =
  | { kind: 'resume' }
  | { kind: 'done'; workout: TodayWorkout; next?: NextSession }
  | { kind: 'empty' }
  | { kind: 'rest'; reason: RestReason; next: NextSession }
  | { kind: 'train'; next: NextSession }

export interface PlanInput {
  /** A workout is being logged right now. */
  active: boolean
  /** Workouts finished today, in any order. */
  todayWorkouts: readonly TodayWorkout[]
  /** The running program's next session; absent when no program is running or its routine is gone. */
  programSession?: { routine: Routine; program: ProgramContext }
  /** Routines in display order, for the rotation when no program is running. */
  routines: readonly Routine[]
  /** Training days so far this week against the weekly goal. */
  week: { sessions: number; target: number }
  /** Today's readiness. Pass it only when it rests on a check-in: a score from training load alone is too rough to cancel a session. */
  readiness?: { score: number; level: ReadinessLevel }
  /** Freshness per muscle right now. */
  recovery?: Readonly<Record<MuscleId, MuscleRecovery>>
  index: ExerciseIndex
}

/** Mean freshness under which a session's target muscles count as not recovered. */
export const REST_FRESHNESS = 0.5

function restReason(input: PlanInput, next: NextSession): RestReason | undefined {
  const { week, readiness, recovery, index } = input
  if (week.target > 0 && week.sessions >= week.target) {
    return { kind: 'goal_met', sessions: week.sessions, target: week.target }
  }
  if (readiness && readiness.level === 'low') return { kind: 'low_readiness', score: readiness.score }
  if (recovery) {
    const targets = targetMuscles(next.routine, index, 4)
    if (targets.length > 0) {
      const rows = targets.map((row) => recovery[row.muscle])
      const freshness = rows.reduce((sum, row) => sum + row.freshness, 0) / rows.length
      if (freshness < REST_FRESHNESS) {
        const worst = [...rows].sort((a, b) => a.freshness - b.freshness)
        return {
          kind: 'not_recovered',
          muscles: worst.slice(0, 2).map((row) => row.muscle),
          freshness,
          hoursToFresh: Math.max(...rows.map((row) => row.hoursToFresh)),
        }
      }
    }
  }
  return undefined
}

/** The session that comes next, whatever today's verdict: the program's, else the rotation's. */
export function nextSession(input: Pick<PlanInput, 'programSession' | 'routines'>): NextSession | undefined {
  if (input.programSession) {
    return { source: 'program', routine: input.programSession.routine, program: input.programSession.program }
  }
  const routine = nextInRotation(input.routines)
  return routine ? { source: 'rotation', routine } : undefined
}

/** Decide what the training card shows. See the rules at the top of this file. */
export function planToday(input: PlanInput): TodayPlan {
  if (input.active) return { kind: 'resume' }
  const next = nextSession(input)
  if (input.todayWorkouts.length > 0) {
    const workout = input.todayWorkouts.reduce((latest, w) => (w.endedAt > latest.endedAt ? w : latest))
    return next ? { kind: 'done', workout, next } : { kind: 'done', workout }
  }
  if (!next) return { kind: 'empty' }
  const reason = restReason(input, next)
  return reason ? { kind: 'rest', reason, next } : { kind: 'train', next }
}
