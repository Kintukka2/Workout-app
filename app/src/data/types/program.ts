import type { Timestamps, Ts } from './common'
import type { ExperienceLevel, TrainingGoal } from './settings'

export interface ProgramDay {
  id: string
  /** Shown in the schedule, e.g. `Upper A`. */
  name: string
  /** Routine performed on this day. */
  routineId: string
}

export interface ProgramWeek {
  id: string
  /** Optional label, e.g. `Deload`. */
  name?: string
  deload?: boolean
  /** Multiplier applied to suggested weights this week (0.9 for a 10% lighter week). Default 1. */
  intensity?: number
  /** Working sets added to (or, when negative, removed from) every exercise this week. Default 0. */
  setDelta?: number
  days: ProgramDay[]
}

/** A multi-week template: an ordered list of weeks, each an ordered list of training days. */
export interface Program extends Timestamps {
  id: string
  name: string
  description?: string
  level?: ExperienceLevel
  goal?: TrainingGoal
  weeks: ProgramWeek[]
  /** Id of the built-in template it was created from, if any. */
  templateId?: string
  archived?: boolean
}

export interface ProgramCompletion {
  weekIndex: number
  dayIndex: number
  workoutId: string
  ts: Ts
}

/** The single active-program row (`id` is always `'active'`). Absent when no program is running. */
export interface ActiveProgram {
  id: 'active'
  programId: string
  startedAt: Ts
  /** Position of the next session to perform. */
  weekIndex: number
  dayIndex: number
  /** Times the program has been run through to the end and restarted. */
  cycle: number
  completed: ProgramCompletion[]
}
