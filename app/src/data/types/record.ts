import type { Day, Ts } from './common'
import type { RecordType } from './workout'

/**
 * A cached personal record: the current best of one kind for one exercise.
 * The cache is rebuilt from workouts, never edited by hand
 * (`recordsRepo.rebuild()`).
 *
 * `value` is in the record's own unit: kg for `weight`, `e1rm`, `volume` and
 * `session_volume`; a count for `reps`; seconds for `duration`; metres for
 * `distance`.
 *
 * There is one `reps` row per weight ("most reps at 100 kg"); `weightKg` tells
 * which. For bodyweight work the single `reps` row has `weightKg` 0.
 */
export interface PersonalRecord {
  /** `${exerciseId}|${type}`, with `|${weight}` appended for `reps`. */
  id: string
  exerciseId: string
  type: RecordType
  value: number
  /** The set's weight, where the record came from a set. */
  weightKg?: number
  /** The set's reps, where the record came from a set. */
  reps?: number
  workoutId: string
  setId?: string
  ts: Ts
  day: Day
}

/** Per-exercise user state that is not part of the exercise definition. One row per exercise used or customised. */
export interface ExerciseMeta {
  exerciseId: string
  favorite?: boolean
  /** Hide a built-in exercise from pickers and lists. */
  hidden?: boolean
  /** Personal cue shown in the logger. */
  note?: string
  lastUsedAt?: Ts
  /** Number of workouts the exercise appeared in. */
  useCount?: number
  /**
   * The user's usual rest after a working set of this exercise, seconds. The
   * routine editor copies it into a routine entry's `restSec` when the
   * exercise is added. Absent: the settings default applies.
   */
  restSec?: number
  /**
   * The user's weight step for this exercise, kg (a pair of 1.25 kg plates, a
   * machine's pin spacing). The routine editor writes it into the entry's
   * progression rule when the exercise is added. Absent: the step of its
   * equipment applies (`resolveIncrementKg`).
   */
  incrementKg?: number
}
