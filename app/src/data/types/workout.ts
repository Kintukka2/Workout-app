import type { Day, Timestamps, Ts } from './common'

export const SET_TYPES = ['normal', 'warmup', 'drop', 'failure'] as const
/**
 * - `normal`  a working set
 * - `warmup`  not counted in volume, records or progression
 * - `drop`    a drop set straight after the previous set; counts for volume, not for set records
 * - `failure` a working set taken to failure
 */
export type SetType = (typeof SET_TYPES)[number]

export const SET_TYPE_LABELS: Record<SetType, { name: string; short: string }> = {
  normal: { name: 'Working set', short: '' },
  warmup: { name: 'Warm-up', short: 'W' },
  drop: { name: 'Drop set', short: 'D' },
  failure: { name: 'To failure', short: 'F' },
}

/**
 * Records a single set can hold.
 * - `weight` heaviest weight lifted
 * - `e1rm`   best estimated one-rep max (sets of 1-12 reps)
 * - `volume` best single-set volume (weight x reps)
 * - `reps`   most reps at that weight (or most reps in a set, for bodyweight work)
 * - `duration` longest hold, `distance` longest distance
 */
export type SetRecordType = 'weight' | 'e1rm' | 'volume' | 'reps' | 'duration' | 'distance'

/** All record kinds. `session_volume` belongs to an exercise within one workout, not to a set. */
export type RecordType = SetRecordType | 'session_volume'

export const RECORD_LABELS: Record<RecordType, string> = {
  weight: 'Heaviest weight',
  e1rm: 'Best estimated 1RM',
  volume: 'Best set volume',
  reps: 'Most reps',
  duration: 'Longest duration',
  distance: 'Longest distance',
  session_volume: 'Best session volume',
}

/**
 * One logged set. Which fields are used depends on the exercise's
 * `tracking` type:
 *
 * | tracking              | fields                                             |
 * | --------------------- | -------------------------------------------------- |
 * | `weight_reps`         | `weightKg`, `reps`                                 |
 * | `bodyweight_reps`     | `reps`                                             |
 * | `weighted_bodyweight` | `weightKg` (added load), `reps`                    |
 * | `assisted_bodyweight` | `weightKg` (assistance, lower is harder), `reps`   |
 * | `reps_only`           | `reps`                                             |
 * | `duration`            | `durationSec`                                      |
 * | `distance_duration`   | `distanceM`, `durationSec`                         |
 * | `weight_distance`     | `weightKg`, `distanceM`                            |
 */
export interface WorkoutSet {
  id: string
  type: SetType
  weightKg?: number
  reps?: number
  /** Rate of perceived exertion, 6-10 in half steps. */
  rpe?: number
  durationSec?: number
  /** Metres. */
  distanceM?: number
  done: boolean
  completedAt?: Ts
  /** Records this set broke at the time it was logged. Written when the workout is saved. */
  prs?: SetRecordType[]
  note?: string
}

export interface WorkoutExercise {
  /** Id of this entry within the workout (an exercise can appear twice). */
  id: string
  exerciseId: string
  sets: WorkoutSet[]
  note?: string
  /** Entries sharing a `supersetId` are performed as a superset. */
  supersetId?: string
  /** Rest after each working set, seconds. */
  restSec?: number
  /** True when this session's total volume for the exercise was a record. */
  sessionVolumePR?: boolean
}

/** Denormalised summary so lists and calendars never have to walk the sets. */
export interface WorkoutTotals {
  exercises: number
  /** Completed sets, warm-ups excluded. */
  sets: number
  reps: number
  /** Sum of weight x reps over completed non-warm-up sets, kg. External load only. */
  volumeKg: number
  /** Number of records broken (set records plus session-volume records). */
  prs: number
}

export type WorkoutSource = 'soma' | 'strong' | 'hevy' | 'demo'

/** A finished training session. Active sessions live in the workout store, not here. */
export interface Workout extends Timestamps {
  id: string
  name: string
  startedAt: Ts
  endedAt: Ts
  /** Local day of `startedAt`. Indexed. */
  day: Day
  durationSec: number
  routineId?: string
  /** Set when the session was a program day. */
  program?: { programId: string; weekIndex: number; dayIndex: number }
  /**
   * A deliberately lighter session (a deload week). Progression and plateau
   * detection skip it, so the next session picks up from the last normal one.
   */
  deload?: boolean
  exercises: WorkoutExercise[]
  note?: string
  /** How hard the whole session felt, 1 (very easy) to 10 (all out). Rated on the finish summary. */
  effort?: number
  /** Distinct exercise ids in the workout. Indexed (multi-entry) for history look-ups. */
  exerciseIds: string[]
  totals: WorkoutTotals
  /** Body weight on the day, when known. Lets bodyweight work be loaded correctly later. */
  bodyweightKg?: number
  source: WorkoutSource
}

/** One past session of a single exercise, as returned by `useExerciseHistory()`. */
export interface ExerciseHistoryEntry {
  workoutId: string
  workoutName: string
  startedAt: Ts
  day: Day
  /** Completed sets of the exercise in that workout, in order, warm-ups included. */
  sets: WorkoutSet[]
  note?: string
  /** The workout was a deload session (see `Workout.deload`). */
  deload?: boolean
  /** Heaviest working-set weight, kg. */
  topWeightKg: number
  /** Best estimated 1RM among working sets of 1-12 reps, kg. 0 when not applicable. */
  bestE1rmKg: number
  /** Volume of the working sets, kg. */
  volumeKg: number
  /** Total reps over working sets. */
  reps: number
}
