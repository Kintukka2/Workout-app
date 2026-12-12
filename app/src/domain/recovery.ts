/**
 * Muscle recovery model: an estimate of how fresh each muscle is, from the
 * sets it received recently and how long ago.
 *
 * Every working set adds fatigue to the muscles of its exercise (1 for a
 * primary muscle, 0.5 for a secondary one, scaled a little by effort). Fatigue
 * then halves every 18-34 hours depending on the muscle: big lower-body and
 * back muscles clear more slowly than arms and calves. Freshness is what is
 * left of a fixed capacity:
 *
 *   freshness = 1 - min(1, fatigue / capacity)
 *
 * With the default capacity of 8 set-equivalents, eight hard sets for the
 * chest read 0% straight after, 50% after 28 hours and about 88% after three
 * and a half days. It is a planning aid, not a measurement.
 */
import {
  MUSCLE_GROUP_IDS,
  MUSCLE_IDS,
  MUSCLES,
  type MuscleGroupId,
  type MuscleId,
  type Ts,
  type Workout,
  type WorkoutSet,
} from '@/data/types'
import { MS_PER_HOUR } from './dates'
import { clamp } from './units'
import {
  lookupExercise,
  PRIMARY_SET_WEIGHT,
  SECONDARY_SET_WEIGHT,
  isWorkingSet,
  type ExerciseIndex,
} from './volume'

/** Hours for a muscle's fatigue to halve. */
export const RECOVERY_HALF_LIFE_HOURS: Record<MuscleId, number> = {
  chest: 28,
  front_delts: 22,
  side_delts: 22,
  rear_delts: 22,
  biceps: 22,
  triceps: 22,
  forearms: 18,
  traps: 24,
  lats: 28,
  upper_back: 26,
  lower_back: 34,
  abs: 18,
  obliques: 18,
  glutes: 30,
  quads: 30,
  hamstrings: 30,
  adductors: 26,
  abductors: 22,
  calves: 18,
  neck: 20,
}

/** Set-equivalents of fatigue at which a muscle reads 0% fresh. */
export const RECOVERY_CAPACITY = 8

/** Freshness from which a muscle counts as ready to train again. */
export const FRESH_THRESHOLD = 0.8

export type RecoveryStatus = 'fresh' | 'recovering' | 'fatigued'

export interface MuscleRecovery {
  muscle: MuscleId
  /** 0 just trained hard, 1 fully fresh. */
  freshness: number
  /** Remaining fatigue in set-equivalents. */
  fatigue: number
  /** When the muscle last received a working set. */
  lastTrainedAt?: Ts
  hoursSinceTrained?: number
  /** Hours until freshness reaches `FRESH_THRESHOLD`; 0 when already there. */
  hoursToFresh: number
  /** `fresh` at 0.8 and above, `recovering` from 0.5, otherwise `fatigued`. */
  status: RecoveryStatus
}

export interface RecoveryOptions {
  /** Default now. */
  now?: Ts
  /** Default `RECOVERY_CAPACITY`. Raise it for lifters who tolerate more volume. */
  capacity?: number
}

/** How much a set counts, by type and effort. Warm-ups and unfinished sets count nothing. */
export function setEffort(set: Pick<WorkoutSet, 'type' | 'done' | 'rpe'>): number {
  if (!isWorkingSet(set)) return 0
  if (set.type === 'failure') return 1.2
  if (set.type === 'drop') return 0.7
  if (set.rpe === undefined) return 1
  if (set.rpe >= 9.5) return 1.15
  if (set.rpe >= 9) return 1.1
  if (set.rpe >= 8) return 1
  if (set.rpe >= 7) return 0.85
  return 0.7
}

export function recoveryStatus(freshness: number): RecoveryStatus {
  return freshness >= FRESH_THRESHOLD ? 'fresh' : freshness >= 0.5 ? 'recovering' : 'fatigued'
}

/** Workouts older than this add nothing measurable and are skipped. */
const LOOKBACK_HOURS = 14 * 24

/**
 * Freshness of every muscle right now (or at `options.now`). Workouts in the
 * future relative to `now` and exercises missing from the index are ignored.
 */
export function muscleRecovery(
  workouts: readonly Pick<Workout, 'exercises' | 'startedAt' | 'endedAt'>[],
  index: ExerciseIndex,
  options: RecoveryOptions = {},
): Record<MuscleId, MuscleRecovery> {
  const now = options.now ?? Date.now()
  const capacity = options.capacity !== undefined && options.capacity > 0 ? options.capacity : RECOVERY_CAPACITY
  const fatigue = Object.fromEntries(MUSCLE_IDS.map((id) => [id, 0])) as Record<MuscleId, number>
  const lastTrained: Partial<Record<MuscleId, Ts>> = {}

  for (const workout of workouts) {
    if (workout.startedAt > now || now - workout.endedAt > LOOKBACK_HOURS * MS_PER_HOUR) continue
    for (const entry of workout.exercises) {
      const exercise = lookupExercise(index, entry.exerciseId)
      if (!exercise) continue
      const primary = new Set(exercise.primary)
      const secondary = new Set(exercise.secondary.filter((m) => !primary.has(m)))
      for (const set of entry.sets) {
        const effort = setEffort(set)
        if (effort <= 0) continue
        const at = Math.min(now, set.completedAt ?? workout.endedAt)
        const hours = (now - at) / MS_PER_HOUR
        const apply = (muscle: MuscleId, dose: number): void => {
          fatigue[muscle] += dose * effort * 0.5 ** (hours / RECOVERY_HALF_LIFE_HOURS[muscle])
          if (lastTrained[muscle] === undefined || at > (lastTrained[muscle] as Ts)) lastTrained[muscle] = at
        }
        for (const muscle of primary) apply(muscle, PRIMARY_SET_WEIGHT)
        for (const muscle of secondary) apply(muscle, SECONDARY_SET_WEIGHT)
      }
    }
  }

  const out = {} as Record<MuscleId, MuscleRecovery>
  for (const muscle of MUSCLE_IDS) {
    const remaining = fatigue[muscle]
    const freshness = clamp(1 - remaining / capacity, 0, 1)
    const allowed = capacity * (1 - FRESH_THRESHOLD)
    const hoursToFresh =
      remaining > allowed ? RECOVERY_HALF_LIFE_HOURS[muscle] * Math.log2(remaining / allowed) : 0
    const row: MuscleRecovery = {
      muscle,
      freshness,
      fatigue: remaining,
      hoursToFresh,
      status: recoveryStatus(freshness),
    }
    const last = lastTrained[muscle]
    if (last !== undefined) {
      row.lastTrainedAt = last
      row.hoursSinceTrained = (now - last) / MS_PER_HOUR
    }
    out[muscle] = row
  }
  return out
}

export interface GroupRecovery {
  group: MuscleGroupId
  /** Mean freshness of the group's muscles, 0-1. */
  freshness: number
  /** The least recovered muscle in the group. */
  limiting: MuscleId
  status: RecoveryStatus
}

/** Freshness per muscle group, in `MUSCLE_GROUP_IDS` order. */
export function groupRecovery(recovery: Record<MuscleId, MuscleRecovery>): GroupRecovery[] {
  return MUSCLE_GROUP_IDS.map((group) => {
    const members = MUSCLE_IDS.filter((id) => MUSCLES[id].group === group)
    const freshness = members.reduce((sum, id) => sum + recovery[id].freshness, 0) / members.length
    const limiting = members.reduce((worst, id) => (recovery[id].freshness < recovery[worst].freshness ? id : worst))
    return { group, freshness, limiting, status: recoveryStatus(freshness) }
  })
}

/** Mean freshness across all muscles, 0-1. A single number for dashboards. */
export function overallFreshness(recovery: Record<MuscleId, MuscleRecovery>): number {
  return MUSCLE_IDS.reduce((sum, id) => sum + recovery[id].freshness, 0) / MUSCLE_IDS.length
}
