/**
 * The current training week in numbers: which days were trained, sessions
 * against the weekly goal, and volume against last week. Pure.
 *
 * "Against last week" is judged two ways, because a week in progress always
 * looks small next to a finished one:
 *
 *   share  this week's volume as a share of last week's total (the bar)
 *   pace   this week's volume against where last week stood on the same
 *          weekday (the verdict under the bar)
 */
import type { Day, Workout } from '@/data/types'
import { addDays, diffDays, startOfWeek, weekday } from '@/domain/dates'

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const

export interface WeekDay {
  day: Day
  /** Day of the month. */
  date: number
  /** One letter: M T W T F S S. */
  letter: string
  /** Full weekday name, for screen readers. */
  name: string
  workouts: number
  /** Working sets logged on the day. */
  sets: number
  volumeKg: number
  isToday: boolean
  isFuture: boolean
}

export type VolumeVerdict =
  /** Last week has no volume to compare with. */
  | { kind: 'no_baseline' }
  /** Nothing lifted yet this week. */
  | { kind: 'not_started'; lastWeekKg: number }
  /** Already past last week's total. `fraction` is the excess, 0.06 for 6% over. */
  | { kind: 'beaten'; fraction: number }
  /** Ahead of, behind or level with where last week stood on this weekday. */
  | { kind: 'ahead' | 'behind' | 'level'; differenceKg: number }

export interface WeekSummary {
  weekStart: Day
  weekEnd: Day
  /** Seven days, first day of the week first. */
  days: WeekDay[]
  /** Training days so far this week. */
  sessions: number
  target: number
  /** Training days still needed to reach the goal. */
  remaining: number
  sets: number
  volumeKg: number
  lastWeek: {
    sessions: number
    volumeKg: number
    /** Last week's volume up to and including the weekday that today is. */
    volumeToDateKg: number
  }
  /** This week's volume as a share of last week's total. Absent when last week had none. */
  shareOfLastWeek?: number
  verdict: VolumeVerdict
  /** The week's largest day in sets, for scaling the day bars. At least 1. */
  maxDaySets: number
}

export interface WeekOptions {
  today: Day
  /** 0 Sunday, 1 Monday. */
  weekStartsOn: 0 | 1
  /** Training days a week the owner aims for. */
  target: number
}

/** Volumes within this share of last week's total count as level with its pace. */
const LEVEL_BAND = 0.025

/**
 * Summarise the week that contains `today`.
 *
 * @param workouts any workouts; those outside this week and last week are ignored
 */
export function weekSummary(workouts: readonly Pick<Workout, 'day' | 'totals'>[], options: WeekOptions): WeekSummary {
  const { today, weekStartsOn } = options
  const target = Math.max(1, Math.round(options.target))
  const weekStart = startOfWeek(today, weekStartsOn)
  const weekEnd = addDays(weekStart, 6)
  const lastStart = addDays(weekStart, -7)
  const todayOffset = diffDays(weekStart, today)

  const days: WeekDay[] = Array.from({ length: 7 }, (_, offset) => {
    const day = addDays(weekStart, offset)
    const dow = weekday(day)
    return {
      day,
      date: Number(day.slice(8)),
      letter: LETTERS[dow] as string,
      name: NAMES[dow] as string,
      workouts: 0,
      sets: 0,
      volumeKg: 0,
      isToday: day === today,
      isFuture: day > today,
    }
  })

  const lastWeekDays = new Set<Day>()
  let lastWeekKg = 0
  let lastWeekToDateKg = 0

  for (const workout of workouts) {
    if (workout.day >= weekStart && workout.day <= weekEnd) {
      const row = days[diffDays(weekStart, workout.day)] as WeekDay
      row.workouts += 1
      row.sets += workout.totals.sets
      row.volumeKg += workout.totals.volumeKg
    } else if (workout.day >= lastStart && workout.day < weekStart) {
      lastWeekDays.add(workout.day)
      lastWeekKg += workout.totals.volumeKg
      if (diffDays(lastStart, workout.day) <= todayOffset) lastWeekToDateKg += workout.totals.volumeKg
    }
  }

  const sessions = days.filter((d) => d.workouts > 0).length
  const sets = days.reduce((sum, d) => sum + d.sets, 0)
  const volumeKg = days.reduce((sum, d) => sum + d.volumeKg, 0)

  let verdict: VolumeVerdict
  if (lastWeekKg <= 0) verdict = { kind: 'no_baseline' }
  else if (volumeKg <= 0) verdict = { kind: 'not_started', lastWeekKg }
  else if (volumeKg >= lastWeekKg) verdict = { kind: 'beaten', fraction: volumeKg / lastWeekKg - 1 }
  else {
    const differenceKg = volumeKg - lastWeekToDateKg
    const kind = Math.abs(differenceKg) <= lastWeekKg * LEVEL_BAND ? 'level' : differenceKg > 0 ? 'ahead' : 'behind'
    verdict = { kind, differenceKg }
  }

  const summary: WeekSummary = {
    weekStart,
    weekEnd,
    days,
    sessions,
    target,
    remaining: Math.max(0, target - sessions),
    sets,
    volumeKg,
    lastWeek: { sessions: lastWeekDays.size, volumeKg: lastWeekKg, volumeToDateKg: lastWeekToDateKg },
    verdict,
    maxDaySets: Math.max(1, ...days.map((d) => d.sets)),
  }
  if (lastWeekKg > 0) summary.shareOfLastWeek = volumeKg / lastWeekKg
  return summary
}
