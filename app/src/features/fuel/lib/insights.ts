/**
 * The numbers behind the diary's insights strip and the trends view. Pure.
 */
import type { Day, Macros } from '@/data/types'
import { addDays, eachDay } from '@/domain/dates'

/** One logged day: what `useDailyIntake()` returns per day. */
export interface IntakeRow {
  day: Day
  totals: Macros
}

/** Protein eaten per kg of body weight, g/kg. `undefined` without a body weight. */
export function proteinPerKg(proteinG: number, weightKg: number | null | undefined): number | undefined {
  return weightKg != null && weightKg > 0 ? proteinG / weightKg : undefined
}

/**
 * The last `n` full days as seen from a selected day. Today is still being
 * logged, so when the selected day is today (or later) the window ends
 * yesterday; for a past day it ends on that day.
 */
export function fullDaysWindow(selected: Day, today: Day, n = 7): { from: Day; to: Day } {
  const to = selected >= today ? addDays(today, -1) : selected
  return { from: addDays(to, -(n - 1)), to }
}

export interface IntakeAverage {
  from: Day
  to: Day
  /** Days in the window. */
  windowDays: number
  /** Days of the window with something logged. Averages are over these. */
  loggedDays: number
  kcal: number
  proteinG: number
  /** Mean energy target over the logged days that had one. */
  targetKcal?: number
  /** Mean intake as a fraction of the mean target (1 is on target). */
  ratio?: number
}

/**
 * Mean intake over the logged days of a window, against the mean of those
 * days' targets. Days with nothing logged are skipped rather than counted as
 * zero. `undefined` when no day of the window was logged.
 */
export function intakeAverage(
  intake: readonly IntakeRow[],
  window: { from: Day; to: Day },
  targetKcalOn: (day: Day) => number | undefined = () => undefined,
): IntakeAverage | undefined {
  const rows = intake.filter((row) => row.day >= window.from && row.day <= window.to && row.totals.kcal > 0)
  if (rows.length === 0) return undefined
  const mean = (values: number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length
  const out: IntakeAverage = {
    from: window.from,
    to: window.to,
    windowDays: eachDay(window.from, window.to).length,
    loggedDays: rows.length,
    kcal: mean(rows.map((row) => row.totals.kcal)),
    proteinG: mean(rows.map((row) => row.totals.proteinG)),
  }
  const targets = rows.map((row) => targetKcalOn(row.day)).filter((t): t is number => t !== undefined && t > 0)
  if (targets.length > 0) {
    out.targetKcal = mean(targets)
    out.ratio = out.kcal / out.targetKcal
  }
  return out
}

/**
 * A value for every day of a range, in order: `values` by day where there is
 * one, `null` where there is not. Charts need the gaps.
 */
export function byDay<T>(days: readonly Day[], rows: readonly T[], dayOf: (row: T) => Day, valueOf: (row: T) => number | undefined): (number | null)[] {
  const map = new Map<Day, number>()
  for (const row of rows) {
    const value = valueOf(row)
    if (value !== undefined && Number.isFinite(value)) map.set(dayOf(row), value)
  }
  return days.map((day) => map.get(day) ?? null)
}

/**
 * Trailing mean over up to `window` days ending on each day, skipping gaps.
 * A day gets a value once at least `minDays` of its window have one.
 */
export function rollingMean(values: readonly (number | null)[], window = 7, minDays = 3): (number | null)[] {
  return values.map((_, i) => {
    let sum = 0
    let count = 0
    for (let k = Math.max(0, i - window + 1); k <= i; k++) {
      const value = values[k]
      if (value != null) {
        sum += value
        count += 1
      }
    }
    return count >= minDays ? sum / count : null
  })
}

/**
 * A continuous line from values that exist only on some days: gaps between
 * two known values are filled in a straight line. Days before the first and
 * after the last known value stay empty.
 */
export function bridgeGaps(values: readonly (number | null)[]): (number | null)[] {
  const out = [...values]
  let previous = -1
  values.forEach((value, i) => {
    if (value == null) return
    if (previous >= 0 && i - previous > 1) {
      const from = values[previous] as number
      for (let k = previous + 1; k < i; k++) out[k] = from + ((value - from) * (k - previous)) / (i - previous)
    }
    previous = i
  })
  return out
}

/** How a day's intake sits against its target. Within 10% either way is on target. */
export type Adherence = 'under' | 'on' | 'over'

export function adherence(value: number, target: number, tolerance = 0.1): Adherence {
  if (value < target * (1 - tolerance)) return 'under'
  if (value > target * (1 + tolerance)) return 'over'
  return 'on'
}

/** Count of days on target (within the tolerance) among the days that have both a value and a target. */
export function daysOnTarget(values: readonly (number | null)[], targets: readonly (number | null)[], tolerance = 0.1): { on: number; of: number } {
  let on = 0
  let of = 0
  values.forEach((value, i) => {
    const target = targets[i]
    if (value == null || target == null || !(target > 0)) return
    of += 1
    if (adherence(value, target, tolerance) === 'on') on += 1
  })
  return { on, of }
}
