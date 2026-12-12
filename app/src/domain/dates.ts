/**
 * Calendar helpers. The app stores instants as epoch milliseconds (`Ts`) and
 * calendar days as local `YYYY-MM-DD` strings (`Day`). Day strings sort and
 * compare correctly as plain strings.
 *
 * All day arithmetic is done on calendar fields, never by adding 24 hours, so
 * it is correct across daylight-saving changes.
 */
import type { Day, DayRange, Ts } from '@/data/types'

export const MS_PER_SECOND = 1000
export const MS_PER_MINUTE = 60_000
export const MS_PER_HOUR = 3_600_000
export const MS_PER_DAY = 86_400_000

const pad = (n: number): string => (n < 10 ? `0${n}` : String(n))

/** Local calendar day of an instant: `toDay(Date.now())` is today. */
export function toDay(at: Ts | Date = Date.now()): Day {
  const d = at instanceof Date ? at : new Date(at)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Today's local day. */
export function today(now: Ts = Date.now()): Day {
  return toDay(now)
}

/** True for a well-formed `YYYY-MM-DD` string that names a real date. */
export function isDay(value: unknown): value is Day {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const { y, m, d } = parts(value)
  const date = new Date(y, m - 1, d)
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
}

function parts(day: Day): { y: number; m: number; d: number } {
  return { y: Number(day.slice(0, 4)), m: Number(day.slice(5, 7)), d: Number(day.slice(8, 10)) }
}

/** Local midnight at the start of a day, as a Date. */
export function dayToDate(day: Day): Date {
  const { y, m, d } = parts(day)
  return new Date(y, m - 1, d)
}

/** Local midnight at the start of a day, epoch ms. */
export function dayStart(day: Day): Ts {
  return dayToDate(day).getTime()
}

/** The last millisecond of a day, epoch ms. */
export function dayEnd(day: Day): Ts {
  return dayStart(addDays(day, 1)) - 1
}

/** An instant on a day at a local clock time: `dayAt('2026-03-01', 18, 30)`. */
export function dayAt(day: Day, hours: number, minutes = 0, seconds = 0): Ts {
  const { y, m, d } = parts(day)
  return new Date(y, m - 1, d, hours, minutes, seconds).getTime()
}

/** The day `n` days after `day` (before, when negative). */
export function addDays(day: Day, n: number): Day {
  const { y, m, d } = parts(day)
  return toDay(new Date(y, m - 1, d + n))
}

/** Whole calendar days from `from` to `to`; negative when `to` is earlier. */
export function diffDays(from: Day, to: Day): number {
  const a = parts(from)
  const b = parts(to)
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / MS_PER_DAY)
}

/** Day of the week, 0 Sunday to 6 Saturday. */
export function weekday(day: Day): number {
  return dayToDate(day).getDay()
}

/** First day of the week containing `day`. `weekStartsOn` is 0 Sunday or 1 Monday. */
export function startOfWeek(day: Day, weekStartsOn: 0 | 1 = 1): Day {
  const offset = (weekday(day) - weekStartsOn + 7) % 7
  return addDays(day, -offset)
}

/** Last day of the week containing `day`. */
export function endOfWeek(day: Day, weekStartsOn: 0 | 1 = 1): Day {
  return addDays(startOfWeek(day, weekStartsOn), 6)
}

/** First day of the month containing `day`. */
export function startOfMonth(day: Day): Day {
  return `${day.slice(0, 7)}-01`
}

/** Last day of the month containing `day`. */
export function endOfMonth(day: Day): Day {
  const { y, m } = parts(day)
  return toDay(new Date(y, m, 0))
}

/** `YYYY-MM` of a day, a sortable month key. */
export function monthKey(day: Day): string {
  return day.slice(0, 7)
}

/** The day `n` calendar months after `day`, clamped to the end of a shorter month. */
export function addMonths(day: Day, n: number): Day {
  const { y, m, d } = parts(day)
  const first = new Date(y, m - 1 + n, 1)
  const lastOfMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return toDay(new Date(first.getFullYear(), first.getMonth(), Math.min(d, lastOfMonth)))
}

/** Every day from `from` to `to`, inclusive. Empty when `to` is before `from`. */
export function eachDay(from: Day, to: Day): Day[] {
  const n = diffDays(from, to)
  const out: Day[] = []
  for (let i = 0; i <= n; i++) out.push(addDays(from, i))
  return out
}

/** The `n` days ending on `end` (inclusive), oldest first. */
export function lastDays(n: number, end: Day = today()): Day[] {
  return n <= 0 ? [] : eachDay(addDays(end, -(n - 1)), end)
}

/** First days of the `n` weeks ending with the week of `end`, oldest first. */
export function lastWeeks(n: number, end: Day = today(), weekStartsOn: 0 | 1 = 1): Day[] {
  const last = startOfWeek(end, weekStartsOn)
  const out: Day[] = []
  for (let i = n - 1; i >= 0; i--) out.push(addDays(last, -7 * i))
  return out
}

/** Inclusive range covering the `n` days ending on `end`. */
export function rangeLastDays(n: number, end: Day = today()): Required<DayRange> {
  return { from: addDays(end, -(n - 1)), to: end }
}

export function isInRange(day: Day, range: DayRange): boolean {
  if (range.from !== undefined && day < range.from) return false
  if (range.to !== undefined && day > range.to) return false
  return true
}

/** Whole years from a birth year to the year of `now`. */
export function ageFromBirthYear(birthYear: number, now: Ts = Date.now()): number {
  return new Date(now).getFullYear() - birthYear
}

/** Seconds between two instants, never negative. */
export function secondsBetween(from: Ts, to: Ts): number {
  return Math.max(0, Math.round((to - from) / MS_PER_SECOND))
}

/** Split seconds into hours, minutes and seconds. */
export function splitDuration(totalSec: number): { hours: number; minutes: number; seconds: number } {
  const s = Math.max(0, Math.round(totalSec))
  return { hours: Math.floor(s / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 }
}

/** One number of a written duration and the unit it is read in. */
export interface DurationPart {
  value: number
  unit: 'h' | 'min' | 's'
}

/**
 * A length of time as the numbers it is written with: hours and minutes,
 * never decimal hours. At most two parts, the largest first, and a part that
 * is zero after a larger one is left out (`5 h`, not `5 h 0 min`).
 *
 * - `min` (the default) is for the time a workout took and for totals: whole
 *   minutes, and anything under a minute counts as one.
 * - `s` is for a single set or hold: seconds are kept until the hour.
 *
 * For layouts that set numbers and units in different type; plain text comes
 * from `describeDuration()`.
 */
export function durationParts(totalSec: number, smallest: 'min' | 's' = 'min'): DurationPart[] {
  const seconds = Number.isFinite(totalSec) ? Math.max(0, Math.round(totalSec)) : 0
  const wholeMinutes = seconds === 0 ? 0 : Math.max(1, Math.round(seconds / 60))
  if (smallest === 's' && seconds < 3600) {
    const minutes = Math.floor(seconds / 60)
    const rest = seconds % 60
    if (minutes === 0) return [{ value: rest, unit: 's' }]
    return rest === 0 ? [{ value: minutes, unit: 'min' }] : [{ value: minutes, unit: 'min' }, { value: rest, unit: 's' }]
  }
  const hours = Math.floor(wholeMinutes / 60)
  const minutes = wholeMinutes % 60
  if (hours === 0) return [{ value: minutes, unit: 'min' }]
  return minutes === 0 ? [{ value: hours, unit: 'h' }] : [{ value: hours, unit: 'h' }, { value: minutes, unit: 'min' }]
}

/** A length of time as text: `38 h 12 min`, `46 min`, `5 h`; with `s`, `1 min 15 s` and `45 s`. */
export function describeDuration(totalSec: number, smallest: 'min' | 's' = 'min'): string {
  return durationParts(totalSec, smallest)
    .map((part) => `${part.value} ${part.unit}`)
    .join(' ')
}
