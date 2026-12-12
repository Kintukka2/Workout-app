import type { MeasurementSite } from './body'
import type { Day, Timestamps, Ts } from './common'

export const GOAL_KINDS = [
  'lift',
  'body_weight',
  'body_fat',
  'lean_mass',
  'measurement',
  'frequency',
  'custom',
] as const

/**
 * - `lift`         estimated 1RM of `exerciseId`, kg
 * - `body_weight`  kg
 * - `body_fat`     percent
 * - `lean_mass`    kg
 * - `measurement`  circumference at `measurementSite`, cm
 * - `frequency`    workouts per week
 * - `custom`       anything; `unit` names it and `currentValue` is updated by hand
 */
export type GoalKind = (typeof GOAL_KINDS)[number]

export interface Goal extends Timestamps {
  id: string
  kind: GoalKind
  title: string
  exerciseId?: string
  measurementSite?: MeasurementSite
  /** Value when the goal was set, in the kind's unit. */
  startValue?: number
  targetValue: number
  /** Latest value for `custom` goals. Other kinds read their value from the data. */
  currentValue?: number
  /** Unit label for `custom` goals. */
  unit?: string
  startDay: Day
  targetDay?: Day
  achievedAt?: Ts
  archived?: boolean
  note?: string
}
