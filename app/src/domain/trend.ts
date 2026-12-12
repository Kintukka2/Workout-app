/**
 * Series smoothing and trends, mainly for body weight.
 *
 * Daily weight is noisy (water, food, salt). The trend line is an
 * exponentially weighted moving average, the method popularised by the
 * Hacker's Diet: each day the trend moves a tenth of the way toward the new
 * reading. Gaps are handled by letting the trend move further after missed
 * days.
 */
import type { BodyEntry, Day, MeasurementSite } from '@/data/types'
import { addDays, diffDays } from './dates'

export interface DayValue {
  day: Day
  value: number
}

export interface TrendPoint extends DayValue {
  /** Smoothed value. */
  trend: number
}

/**
 * Exponentially smoothed trend. `alpha` is how far the trend moves toward each
 * new reading per day (default 0.1). The first reading starts the trend.
 *
 * @param series one value per day, in any order; if a day repeats the last one wins
 */
export function smoothTrend(series: readonly DayValue[], alpha = 0.1): TrendPoint[] {
  const byDay = new Map<Day, number>()
  for (const point of series) if (Number.isFinite(point.value)) byDay.set(point.day, point.value)
  const days = [...byDay.keys()].sort()
  const out: TrendPoint[] = []
  let trend: number | undefined
  let previous: Day | undefined
  for (const day of days) {
    const value = byDay.get(day) as number
    if (trend === undefined || previous === undefined) {
      trend = value
    } else {
      const gap = Math.max(1, diffDays(previous, day))
      // After a gap of n days the trend closes as much of the distance as n daily steps would have.
      const weight = 1 - (1 - alpha) ** gap
      trend += weight * (value - trend)
    }
    previous = day
    out.push({ day, value, trend })
  }
  return out
}

/** Simple moving average over the previous `window` points (fewer at the start). */
export function movingAverage(values: readonly number[], window: number): number[] {
  const size = Math.max(1, Math.floor(window))
  const out: number[] = []
  let sum = 0
  for (let i = 0; i < values.length; i++) {
    sum += values[i] as number
    if (i >= size) sum -= values[i - size] as number
    out.push(sum / Math.min(i + 1, size))
  }
  return out
}

export interface LinearFit {
  slope: number
  intercept: number
  /** Coefficient of determination, 0-1. 1 when every point is on the line. */
  r2: number
}

/** Least-squares line through points. `undefined` with fewer than two distinct x values. */
export function linearRegression(points: readonly { x: number; y: number }[]): LinearFit | undefined {
  const n = points.length
  if (n < 2) return undefined
  let sumX = 0
  let sumY = 0
  for (const p of points) {
    sumX += p.x
    sumY += p.y
  }
  const meanX = sumX / n
  const meanY = sumY / n
  let sxx = 0
  let sxy = 0
  let syy = 0
  for (const p of points) {
    sxx += (p.x - meanX) ** 2
    sxy += (p.x - meanX) * (p.y - meanY)
    syy += (p.y - meanY) ** 2
  }
  if (sxx === 0) return undefined
  const slope = sxy / sxx
  const intercept = meanY - slope * meanX
  const r2 = syy === 0 ? 1 : (sxy * sxy) / (sxx * syy)
  return { slope, intercept, r2 }
}

/**
 * Rate of change per week over the last `windowDays` days of a trend, from a
 * line fitted to the smoothed values. `undefined` with fewer than two points
 * in the window.
 */
export function weeklyRate(trend: readonly TrendPoint[], windowDays = 14): number | undefined {
  const last = trend[trend.length - 1]
  if (!last) return undefined
  const from = addDays(last.day, -(windowDays - 1))
  const window = trend.filter((p) => p.day >= from)
  const first = window[0]
  if (!first) return undefined
  const fit = linearRegression(window.map((p) => ({ x: diffDays(first.day, p.day), y: p.trend })))
  return fit ? fit.slope * 7 : undefined
}

/**
 * The day a target would be reached at the current weekly rate, or `undefined`
 * when the trend is flat or moving away from the target.
 */
export function projectTargetDay(current: number, target: number, ratePerWeek: number, from: Day): Day | undefined {
  const remaining = target - current
  if (Math.abs(remaining) < 1e-9) return from
  if (!(Math.abs(ratePerWeek) > 1e-9) || Math.sign(remaining) !== Math.sign(ratePerWeek)) return undefined
  const days = Math.ceil((remaining / ratePerWeek) * 7)
  return days > 3650 ? undefined : addDays(from, days)
}

/** One value per day from body entries: the last entry of each day that has the field. Sorted by day. */
function lastPerDay(entries: readonly BodyEntry[], pick: (e: BodyEntry) => number | undefined): DayValue[] {
  const best = new Map<Day, { ts: number; value: number }>()
  for (const entry of entries) {
    const value = pick(entry)
    if (value === undefined || !Number.isFinite(value)) continue
    const current = best.get(entry.day)
    if (!current || entry.ts >= current.ts) best.set(entry.day, { ts: entry.ts, value })
  }
  return [...best.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, { value }]) => ({ day, value }))
}

/** Body weight per day, kg. */
export function weightSeries(entries: readonly BodyEntry[]): DayValue[] {
  return lastPerDay(entries, (e) => e.weightKg)
}

/** Body-fat percentage per day. */
export function bodyFatSeries(entries: readonly BodyEntry[]): DayValue[] {
  return lastPerDay(entries, (e) => e.bodyFatPct)
}

/** One tape site per day, cm. */
export function measurementSeries(entries: readonly BodyEntry[], site: MeasurementSite): DayValue[] {
  return lastPerDay(entries, (e) => e.measurementsCm?.[site])
}

export interface WeightTrend {
  /** Daily readings with their smoothed trend, oldest first. */
  points: TrendPoint[]
  /** Latest reading, kg. */
  latestKg?: number
  /** Latest trend value, kg. */
  trendKg?: number
  /** Change of the trend per week over the last 14 days, kg. Negative when losing. */
  ratePerWeekKg?: number
  /** Change of the trend from the first to the last point, kg. */
  totalChangeKg?: number
}

/** Everything a weight chart needs from body entries. */
export function weightTrend(entries: readonly BodyEntry[], alpha = 0.1): WeightTrend {
  const points = smoothTrend(weightSeries(entries), alpha)
  const first = points[0]
  const last = points[points.length - 1]
  if (!first || !last) return { points }
  return {
    points,
    latestKg: last.value,
    trendKg: last.trend,
    ratePerWeekKg: weeklyRate(points),
    totalChangeKg: last.trend - first.trend,
  }
}

/** Change between the first and last value of a series, and as a fraction of the first. */
export function seriesChange(series: readonly DayValue[]): { change: number; fraction: number } | undefined {
  const first = series[0]
  const last = series[series.length - 1]
  if (!first || !last || series.length < 2) return undefined
  return { change: last.value - first.value, fraction: first.value !== 0 ? (last.value - first.value) / first.value : 0 }
}
