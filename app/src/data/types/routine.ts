import type { Timestamps, Ts } from './common'
import type { ProgressionRule } from './progression'
import type { SetType } from './workout'

/** One planned set in a routine. */
export interface SetTemplate {
  id: string
  type: SetType
  /** Bottom of the rep range. Equal to `repsMax` for a fixed rep target. */
  repsMin?: number
  /** Top of the rep range. */
  repsMax?: number
  /** Planned load, kg. Left empty to let the progression engine choose from history. */
  targetWeightKg?: number
  /** Planned effort, RPE 6-10. */
  targetRpe?: number
  /** Planned time for duration-tracked exercises, seconds. */
  durationSec?: number
  /** Planned distance for distance-tracked exercises, metres. */
  distanceM?: number
  /** Rest after this set, seconds. Overrides the exercise's `restSec`. */
  restSec?: number
  note?: string
}

export interface RoutineExercise {
  /** Id of this entry within the routine. */
  id: string
  exerciseId: string
  sets: SetTemplate[]
  /** Rest after each working set, seconds. Falls back to `settings.restTimer.defaultSec`. */
  restSec?: number
  note?: string
  /** Entries sharing a `supersetId` are performed as a superset. */
  supersetId?: string
  /** Progression rule for this exercise. Falls back to `settings.defaultProgression`. */
  progression?: ProgressionRule
}

/** A reusable workout template. */
export interface Routine extends Timestamps {
  id: string
  name: string
  /** Folder the routine sits in; absent or null for the top level. */
  folderId?: string | null
  exercises: RoutineExercise[]
  note?: string
  /** Sort position within its folder, ascending. */
  order: number
  /** Set on routines created for a program; such routines can be hidden from the main list. */
  programId?: string
  lastPerformedAt?: Ts
  archived?: boolean
}

export interface Folder extends Timestamps {
  id: string
  name: string
  /** Sort position, ascending. */
  order: number
  collapsed?: boolean
}
