/**
 * Supplement streaks and wording. Pure.
 */
import type { Day, Supplement, SupplementLog } from '@/data/types'
import { SUPPLEMENT_TIMING_LABELS } from '@/data/types'
import { addDays, weekday } from '@/domain/dates'
import { dayStreak } from '@/domain/streaks'
import { formatNumber } from '@/ui/format'

export interface SupplementStreak {
  /** Scheduled days in a row it was taken, up to today. A day still in progress does not break it. */
  current: number
  longest: number
  takenToday: boolean
}

/** How far back a streak is followed. */
const LOOKBACK_DAYS = 1500

function isScheduled(day: Day, daysOfWeek: readonly number[] | undefined): boolean {
  return !daysOfWeek || daysOfWeek.length === 0 || daysOfWeek.includes(weekday(day))
}

/**
 * The streak of one supplement. For one taken every day this is the shared
 * `dayStreak()`. For one taken on certain weekdays only the scheduled days
 * count: a day off neither adds to the streak nor breaks it.
 */
export function supplementStreak(takenDays: Iterable<Day>, today: Day, daysOfWeek?: readonly number[]): SupplementStreak {
  const taken = new Set(takenDays)
  if (!daysOfWeek || daysOfWeek.length === 0 || daysOfWeek.length === 7) {
    const streak = dayStreak(taken, today)
    return { current: streak.current, longest: streak.longest, takenToday: streak.todayDone }
  }

  const takenToday = taken.has(today)
  let current = 0
  // Today counts once it is done; until then the streak stands on the days before it.
  let day = takenToday || !isScheduled(today, daysOfWeek) ? today : addDays(today, -1)
  for (let i = 0; i < LOOKBACK_DAYS; i++, day = addDays(day, -1)) {
    if (!isScheduled(day, daysOfWeek)) continue
    if (!taken.has(day)) break
    current += 1
  }

  let longest = 0
  const first = [...taken].sort()[0]
  if (first !== undefined) {
    let run = 0
    for (let d = first; d <= today; d = addDays(d, 1)) {
      if (!isScheduled(d, daysOfWeek)) continue
      if (taken.has(d)) {
        run += 1
        longest = Math.max(longest, run)
      } else if (d !== today) {
        run = 0
      }
    }
  }
  return { current, longest: Math.max(longest, current), takenToday }
}

/** Days each supplement was taken on, by supplement id. */
export function takenDaysBySupplement(logs: readonly Pick<SupplementLog, 'supplementId' | 'day'>[]): Map<string, Set<Day>> {
  const out = new Map<string, Set<Day>>()
  for (const log of logs) {
    const days = out.get(log.supplementId)
    if (days) days.add(log.day)
    else out.set(log.supplementId, new Set([log.day]))
  }
  return out
}

/** `5 g`, `2 capsules`, `50 mcg`. Empty when no dose is set. */
export function formatDose(supplement: Pick<Supplement, 'doseAmount' | 'doseUnit'>): string {
  const { doseAmount, doseUnit } = supplement
  if (doseAmount === undefined || !(doseAmount > 0)) return ''
  const amount = formatNumber(doseAmount, { maxDecimals: 2 })
  if (!doseUnit) return amount
  // Counted units take a plural; measures do not.
  const counted = /^(capsule|tablet|softgel|scoop|drop|gummy|sachet|pill)$/i.test(doseUnit)
  const unit = counted && doseAmount !== 1 ? (doseUnit.toLowerCase() === 'gummy' ? 'gummies' : `${doseUnit}s`) : doseUnit
  return `${amount} ${unit}`
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

/** `Mon, Wed, Fri`, in week order from Monday. Empty for every day. */
export function formatWeekdays(daysOfWeek: readonly number[] | undefined): string {
  if (!daysOfWeek || daysOfWeek.length === 0 || daysOfWeek.length === 7) return ''
  return [...new Set(daysOfWeek)]
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    .map((d) => WEEKDAY_SHORT[d])
    .join(', ')
}

/** The line under a supplement's name: dose, when, and which days. */
export function describeSupplement(supplement: Pick<Supplement, 'doseAmount' | 'doseUnit' | 'timing' | 'daysOfWeek'>): string {
  return [formatDose(supplement), SUPPLEMENT_TIMING_LABELS[supplement.timing], formatWeekdays(supplement.daysOfWeek)].filter(Boolean).join(' · ')
}

/** Common supplements offered as one-tap starts on an empty list. `short` is the button's label. */
export const SUPPLEMENT_SUGGESTIONS: readonly (Pick<Supplement, 'name' | 'doseAmount' | 'doseUnit' | 'timing'> & { short: string })[] = [
  { short: 'Creatine', name: 'Creatine monohydrate', doseAmount: 5, doseUnit: 'g', timing: 'any' },
  { short: 'Vitamin D', name: 'Vitamin D3', doseAmount: 50, doseUnit: 'mcg', timing: 'morning' },
  { short: 'Omega-3', name: 'Omega-3', doseAmount: 2, doseUnit: 'capsule', timing: 'with_meal' },
  { short: 'Magnesium', name: 'Magnesium', doseAmount: 300, doseUnit: 'mg', timing: 'evening' },
]

export const DOSE_UNITS = ['g', 'mg', 'mcg', 'IU', 'ml', 'capsule', 'tablet', 'scoop'] as const
