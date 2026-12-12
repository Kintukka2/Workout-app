/**
 * How long a routine takes: one estimate, and one way of writing it, for
 * every screen that shows one.
 *
 * Two or more recent sessions of the routine beat any model, so their median
 * is used. Without them the plan is added up the way the logger's rest timer
 * runs it:
 *
 * - Every set takes its time under the bar (the middle of its rep range at
 *   3.5 seconds a rep, or its planned time) plus a moment to get into position.
 * - It is followed by its rest: the set's own, else the exercise's, else the
 *   settings default, and the warm-up rest after a warm-up. A drop set follows
 *   straight on, so nothing is rested before it.
 * - The exercises of a superset are done round by round: a short walk between
 *   them, and one rest once the round is complete.
 * - The rest after an exercise's last set is spent changing over to the next
 *   one, so the longer of the two counts. Nothing follows the last set.
 *
 * Pure: the caller passes the plan, the two rest settings and the past
 * durations. `routineSessionDurations()` picks those out of a list of
 * workouts, so that every screen judges by the same sessions.
 */
import type { RoutineExercise, SetTemplate, Ts, Workout } from '@/data/types'

/** The two rest settings a plan falls back on (`settings.restTimer.defaultSec` and `.warmupSec`). */
export interface RoutineDurationPrefs {
  /** Rest after a working set when neither the set nor the exercise sets one, seconds. */
  defaultRestSec: number
  /** Rest after a warm-up set, seconds. */
  warmupRestSec: number
}

/** What the estimate reads of a planned set. A `SetTemplate` fits. */
export type RoutineDurationSet = Pick<SetTemplate, 'type' | 'repsMin' | 'repsMax' | 'durationSec' | 'distanceM' | 'restSec'>

/** What the estimate reads of a routine entry. A `RoutineExercise` fits. */
export interface RoutineDurationEntry extends Pick<RoutineExercise, 'restSec' | 'supersetId'> {
  sets: readonly RoutineDurationSet[]
}

export interface RoutineDurationEstimate {
  seconds: number
  /** `history`: the median of recent sessions of the routine. `plan`: its sets, rests and changeovers added up. */
  basis: 'history' | 'plan'
}

/** Seconds a rep takes, and the reps assumed for a set without a rep target. */
const SECONDS_PER_REP = 3.5
const DEFAULT_REPS = 10
/** Getting into position before a set. */
const SET_SETUP_SEC = 12
/** A distance planned without a time is covered at a steady run. */
const STEADY_PACE_M_PER_SEC = 3
/** Moving to the next exercise and loading it. */
const CHANGEOVER_SEC = 75
/** Walking between the exercises of a superset. */
const SUPERSET_GAP_SEC = 15

/** Sessions the history basis looks at, and how many it needs before it is trusted over the plan. */
const HISTORY_SESSIONS = 5
const HISTORY_MIN_SESSIONS = 2
/** How far back a session still says something about the routine as it is now: 26 weeks. */
export const ROUTINE_HISTORY_DAYS = 182

const DAY_MS = 86_400_000

function workSec(set: RoutineDurationSet): number {
  if (set.durationSec !== undefined && set.durationSec > 0) return set.durationSec + SET_SETUP_SEC
  const low = set.repsMin ?? set.repsMax
  const high = set.repsMax ?? set.repsMin
  const planned = low !== undefined && high !== undefined ? (low + high) / 2 : 0
  if (!(planned > 0) && set.distanceM !== undefined && set.distanceM > 0) {
    return set.distanceM / STEADY_PACE_M_PER_SEC + SET_SETUP_SEC
  }
  return (planned > 0 ? planned : DEFAULT_REPS) * SECONDS_PER_REP + SET_SETUP_SEC
}

/** The rest the timer would run after `entry.sets[index]`, as long as another set follows. */
function restSec(entry: RoutineDurationEntry, index: number, prefs: RoutineDurationPrefs): number {
  const set = entry.sets[index]
  if (!set) return 0
  // A drop set follows straight on from the set before it.
  if (entry.sets[index + 1]?.type === 'drop') return 0
  const rest = set.restSec ?? (set.type === 'warmup' ? prefs.warmupRestSec : (entry.restSec ?? prefs.defaultRestSec))
  return Math.max(0, rest)
}

/** Entries that are done together: a superset (neighbours sharing a `supersetId`), or an exercise on its own. */
function toBlocks(exercises: readonly RoutineDurationEntry[]): RoutineDurationEntry[][] {
  const blocks: RoutineDurationEntry[][] = []
  for (const entry of exercises) {
    if (entry.sets.length === 0) continue
    const current = blocks[blocks.length - 1]
    if (current && entry.supersetId !== undefined && current[0]?.supersetId === entry.supersetId) current.push(entry)
    else blocks.push([entry])
  }
  return blocks
}

/**
 * How long the plan itself adds up to, in seconds, whatever the routine's
 * past sessions took. For a routine being edited, which has no sessions yet.
 * 0 for a routine without sets.
 */
export function planRoutineDurationSec(exercises: readonly RoutineDurationEntry[], prefs: RoutineDurationPrefs): number {
  const blocks = toBlocks(exercises)
  let total = 0
  blocks.forEach((block, blockIndex) => {
    const lastBlock = blockIndex === blocks.length - 1
    const rounds = Math.max(...block.map((entry) => entry.sets.length))
    for (let round = 0; round < rounds; round++) {
      const members = block.filter((entry) => entry.sets[round] !== undefined)
      members.forEach((entry, position) => {
        total += workSec(entry.sets[round] as RoutineDurationSet)
        if (position < members.length - 1) {
          total += SUPERSET_GAP_SEC
        } else if (round < rounds - 1) {
          total += restSec(entry, round, prefs)
        } else if (!lastBlock) {
          // The rest runs while the next exercise is set up: whichever takes longer.
          total += Math.max(restSec(entry, round, prefs), CHANGEOVER_SEC)
        }
      })
    }
  })
  return Math.round(total)
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? (sorted[middle] as number) : ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2
}

/**
 * How long a routine is likely to take, and what that rests on.
 *
 * @param exercises the routine's entries, in order, with their sets and rests
 * @param prefs the rest settings the plan falls back on
 * @param pastDurationsSec how long earlier sessions of this routine took, newest first
 *   (see `routineSessionDurations`). The median of the latest five is used once
 *   there are two; leave it out to judge by the plan alone.
 */
export function estimateRoutineDuration(
  exercises: readonly RoutineDurationEntry[],
  prefs: RoutineDurationPrefs,
  pastDurationsSec: readonly number[] = [],
): RoutineDurationEstimate {
  const past = pastDurationsSec.filter((seconds) => seconds > 0).slice(0, HISTORY_SESSIONS)
  if (past.length >= HISTORY_MIN_SESSIONS) return { seconds: Math.round(median(past)), basis: 'history' }
  return { seconds: planRoutineDurationSec(exercises, prefs), basis: 'plan' }
}

/**
 * The durations `estimateRoutineDuration()` takes as its history, picked from
 * a list of workouts: the sessions of one routine from the last 26 weeks,
 * newest first. Lighter (deload) sessions are left out, as they are shorter
 * than the routine usually runs.
 *
 * @param workouts finished workouts in any order; others than the routine's are ignored
 */
export function routineSessionDurations(
  workouts: readonly Pick<Workout, 'routineId' | 'durationSec' | 'deload' | 'startedAt'>[],
  routineId: string,
  now: Ts = Date.now(),
): number[] {
  const since = now - ROUTINE_HISTORY_DAYS * DAY_MS
  return workouts
    .filter((workout) => workout.routineId === routineId && !workout.deload && workout.durationSec > 0 && workout.startedAt >= since)
    .sort((a, b) => b.startedAt - a.startedAt)
    .map((workout) => workout.durationSec)
}

// --- writing an estimate -------------------------------------------------------

/** Above this many minutes an estimate is written in hours and minutes. */
const MINUTES_ONLY_UP_TO = 90

export interface DurationEstimateParts {
  /** 0 while the estimate is written in minutes alone. */
  hours: number
  minutes: number
}

/**
 * The numbers an estimate is written with: whole minutes up to 90, hours and
 * minutes beyond. Never under a minute. For layouts that set the numbers and
 * their units in different type; plain text comes from `formatDurationEstimate()`.
 */
export function durationEstimateParts(seconds: number): DurationEstimateParts {
  const total = Number.isFinite(seconds) ? Math.max(1, Math.round(seconds / 60)) : 1
  return total <= MINUTES_ONLY_UP_TO ? { hours: 0, minutes: total } : { hours: Math.floor(total / 60), minutes: total % 60 }
}

/** An estimated duration as text: `≈ 58 min`, `≈ 1 h 35 min`, `≈ 2 h`. */
export function formatDurationEstimate(seconds: number): string {
  const { hours, minutes } = durationEstimateParts(seconds)
  if (hours === 0) return `≈ ${minutes} min`
  return minutes === 0 ? `≈ ${hours} h` : `≈ ${hours} h ${minutes} min`
}
