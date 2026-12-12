/**
 * When a routine was last done, in the few characters a stat tile and a
 * card's meta line have room for: `Now`, `2 h ago`, `3 d ago`, then the date.
 * Pure.
 */
import { diffDays, toDay } from '@/domain/dates'
import { formatDate } from '@/ui/format'

export interface LastDone {
  /** The part that is set large: `Now`, `2`, `12`, `Never`. */
  value: string
  /** What follows it, set small: `h ago`, `d ago`, `Oct`, `Oct 2025`. Absent for `Now` and `Never`. */
  unit?: string
}

/** The last number of days that is counted. After it the date says more. */
const COUNT_DAYS_UP_TO = 13

/**
 * @param at when the routine was last done; `undefined` when it never was
 */
export function lastDoneParts(at: number | undefined, now: number = Date.now()): LastDone {
  if (at === undefined) return { value: 'Never' }
  const minutes = Math.floor((now - at) / 60_000)
  // Within the hour, and a clock that has since been set back.
  if (minutes < 60) return { value: 'Now' }
  const days = diffDays(toDay(at), toDay(now))
  if (days <= 0) return { value: String(Math.floor(minutes / 60)), unit: 'h ago' }
  if (days <= COUNT_DAYS_UP_TO) return { value: String(days), unit: 'd ago' }
  // `12 Oct`, with the year once it is not this one.
  const [day = '', ...rest] = formatDate(at, 'auto', now).split(' ')
  return { value: day, unit: rest.join(' ') }
}

/** The same on one line: `Now`, `2 h ago`, `3 d ago`, `12 Oct`, `12 Oct 2025`, `Never`. */
export function lastDoneText(at: number | undefined, now: number = Date.now()): string {
  const { value, unit } = lastDoneParts(at, now)
  return unit ? `${value} ${unit}` : value
}
