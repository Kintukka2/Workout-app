/**
 * Streaks and consistency.
 *
 * Lifting is not done every day, so the training streak is counted in weeks:
 * a week is "met" when it has at least `target` training days. Daily streaks
 * (`dayStreak`) suit habits that are daily, such as check-ins or food logging.
 *
 * All functions take the days on which something happened; pass
 * `workouts.map(w => w.day)`. Duplicates are fine and count once.
 */
import type { Day } from '@/data/types'
import { addDays, startOfWeek, today as todayDay } from './dates'

export interface StreakOptions {
  /** Training days a week needed to keep the streak. Default 3. */
  target?: number
  /** 0 Sunday, 1 Monday (default). */
  weekStartsOn?: 0 | 1
  /** Default today. */
  today?: Day
}

export interface WeekStreak {
  /** Weeks in a row that met the target, up to now. A current week still in progress does not break it. */
  current: number
  /** Longest run of met weeks ever. */
  longest: number
  /** Training days so far this week. */
  thisWeek: number
  target: number
  /** The current week has already met the target. */
  thisWeekMet: boolean
}

function countByWeek(days: Iterable<Day>, weekStartsOn: 0 | 1): Map<Day, number> {
  const out = new Map<Day, number>()
  for (const day of new Set(days)) {
    const week = startOfWeek(day, weekStartsOn)
    out.set(week, (out.get(week) ?? 0) + 1)
  }
  return out
}

/** Weekly training streak. */
export function weekStreak(days: Iterable<Day>, options: StreakOptions = {}): WeekStreak {
  const { weekStartsOn = 1, today = todayDay() } = options
  const target = Math.max(1, options.target ?? 3)
  const perWeek = countByWeek(days, weekStartsOn)
  const thisWeekStart = startOfWeek(today, weekStartsOn)
  const thisWeek = perWeek.get(thisWeekStart) ?? 0
  const thisWeekMet = thisWeek >= target

  let current = thisWeekMet ? 1 : 0
  for (let week = addDays(thisWeekStart, -7); (perWeek.get(week) ?? 0) >= target; week = addDays(week, -7)) {
    current += 1
  }

  let longest = 0
  let run = 0
  let previous: Day | undefined
  for (const week of [...perWeek.keys()].sort()) {
    if (week > thisWeekStart) break
    const met = (perWeek.get(week) ?? 0) >= target
    if (!met) {
      run = 0
    } else if (previous !== undefined && addDays(previous, 7) === week && run > 0) {
      run += 1
    } else {
      run = 1
    }
    previous = week
    longest = Math.max(longest, run)
  }

  return { current, longest: Math.max(longest, current), thisWeek, target, thisWeekMet }
}

export interface DayStreak {
  /** Days in a row up to today. If today has no entry yet, the run ending yesterday still counts. */
  current: number
  longest: number
  /** Today already has an entry. */
  todayDone: boolean
}

/** Daily streak, for habits that happen every day. */
export function dayStreak(days: Iterable<Day>, today: Day = todayDay()): DayStreak {
  const set = new Set(days)
  const todayDone = set.has(today)
  let current = 0
  for (let day = todayDone ? today : addDays(today, -1); set.has(day); day = addDays(day, -1)) current += 1

  let longest = 0
  let run = 0
  let previous: Day | undefined
  for (const day of [...set].sort()) {
    if (day > today) break
    run = previous !== undefined && addDays(previous, 1) === day ? run + 1 : 1
    previous = day
    longest = Math.max(longest, run)
  }
  return { current, longest, todayDone }
}

export interface ConsistencyWeek {
  weekStart: Day
  /** Training days in the week. */
  count: number
  met: boolean
}

export interface Consistency {
  /** Oldest first; the last entry is the current week. */
  weeks: ConsistencyWeek[]
  /**
   * 0-1. Share of the target achieved over the window, with partial credit:
   * two sessions against a target of four counts as half a week. The current
   * week is left out until it has met its target, so the score does not dip
   * every Monday.
   */
  score: number
  /** Mean training days per week over the scored weeks. */
  averagePerWeek: number
  /** Training days in the window. */
  totalDays: number
  target: number
}

/** How regularly training happened over the last `weeks` weeks (default 12). */
export function consistency(
  days: Iterable<Day>,
  options: StreakOptions & { weeks?: number } = {},
): Consistency {
  const { weekStartsOn = 1, today = todayDay() } = options
  const target = Math.max(1, options.target ?? 3)
  const span = Math.max(1, options.weeks ?? 12)
  const perWeek = countByWeek(days, weekStartsOn)
  const thisWeekStart = startOfWeek(today, weekStartsOn)

  const weeks: ConsistencyWeek[] = []
  for (let i = span - 1; i >= 0; i--) {
    const weekStart = addDays(thisWeekStart, -7 * i)
    const count = perWeek.get(weekStart) ?? 0
    weeks.push({ weekStart, count, met: count >= target })
  }

  const current = weeks[weeks.length - 1] as ConsistencyWeek
  const scored = current.met || weeks.length === 1 ? weeks : weeks.slice(0, -1)
  const achieved = scored.reduce((sum, w) => sum + Math.min(w.count, target), 0)
  const total = scored.reduce((sum, w) => sum + w.count, 0)
  return {
    weeks,
    score: scored.length > 0 ? achieved / (target * scored.length) : 0,
    averagePerWeek: scored.length > 0 ? total / scored.length : 0,
    totalDays: weeks.reduce((sum, w) => sum + w.count, 0),
    target,
  }
}

/** Number of entries per day, for calendars and heat maps. */
export function countByDay(days: Iterable<Day>): Map<Day, number> {
  const out = new Map<Day, number>()
  for (const day of days) out.set(day, (out.get(day) ?? 0) + 1)
  return out
}
