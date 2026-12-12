/**
 * Nutrition targets that differ between training days and rest days.
 *
 * A stored targets row holds one base day. When its plan carries a split,
 * training days get more energy than rest days, shared out so the week still
 * adds up to seven base days. Fuel and Today both read a day's targets
 * through `targetsForDay`, so they always agree.
 *
 * Everything here is pure. Energy is kcal, macros are grams.
 */
import type { Day } from '@/data/types'
import { weekday } from './dates'
import { KCAL_PER_G_CARBS } from './nutrition'

/** Energy and the three macros of one day. */
export interface MacroSet {
  kcal: number
  proteinG: number
  carbsG: number
  fatG: number
}

export interface DaySplit {
  /** How much more energy a training day gets than a rest day, kcal. */
  differenceKcal: number
  /** Planned training days, 0 Sunday to 6 Saturday. A day with a logged workout also counts. */
  trainingWeekdays: number[]
}

export type DayType = 'training' | 'rest'

export interface DayTypeTargets {
  training: MacroSet
  rest: MacroSet
}

/** Valid weekdays (0-6), each once, in order. */
export function uniqueWeekdays(weekdays: readonly number[]): number[] {
  return [...new Set(weekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b)
}

/**
 * Training-day and rest-day targets around a base day. Training days get
 * `differenceKcal` more than rest days, shared out so the weekly total stays
 * what seven base days would be. The difference is carbohydrate; protein and
 * fat are the same on both. With no training days, or seven, there is nothing
 * to contrast and both are the base.
 */
export function splitTargets(base: MacroSet, split: DaySplit): DayTypeTargets {
  const days = uniqueWeekdays(split.trainingWeekdays).length
  if (days === 0 || days === 7 || !(split.differenceKcal > 0)) return { training: { ...base }, rest: { ...base } }
  // Rest days cannot give up more carbohydrate than the base has.
  const maxBelow = base.carbsG * KCAL_PER_G_CARBS
  const below = Math.min((split.differenceKcal * days) / 7, maxBelow)
  const above = (below * (7 - days)) / days
  return {
    training: {
      ...base,
      kcal: Math.round((base.kcal + above) / 10) * 10,
      carbsG: Math.round(base.carbsG + above / KCAL_PER_G_CARBS),
    },
    rest: {
      ...base,
      kcal: Math.round((base.kcal - below) / 10) * 10,
      carbsG: Math.round(base.carbsG - below / KCAL_PER_G_CARBS),
    },
  }
}

/**
 * Whether a day is a training day under a split: a planned training weekday,
 * or any day with a logged workout. `undefined` when there is no split.
 */
export function dayTypeOf(day: Day, split: DaySplit | undefined, workoutDays: ReadonlySet<Day>): DayType | undefined {
  if (!split) return undefined
  return workoutDays.has(day) || split.trainingWeekdays.includes(weekday(day)) ? 'training' : 'rest'
}

/** A stored targets row as far as a split is concerned: the base macros and, when it has one, its plan's split. */
export type SplitTargetsRow = MacroSet & { plan?: { split?: DaySplit } }

/**
 * Energy and macros of one particular day: the row's base, moved up or down
 * when its plan splits training and rest days. `dayType` is set only then.
 */
export function targetsForDay(row: SplitTargetsRow, day: Day, workoutDays: ReadonlySet<Day> = new Set()): MacroSet & { dayType?: DayType } {
  const base: MacroSet = { kcal: row.kcal, proteinG: row.proteinG, carbsG: row.carbsG, fatG: row.fatG }
  const split = row.plan?.split
  const type = dayTypeOf(day, split, workoutDays)
  if (!type || !split) return base
  return { ...splitTargets(base, split)[type], dayType: type }
}
