/**
 * Plateau and deload detection.
 *
 * `detectPlateau` looks at one exercise's best estimated 1RM per session and
 * says whether it is still improving. `deloadAdvice` combines how long it has
 * been since an easy week, how many lifts have stalled and how recovery has
 * looked, and says whether a lighter week is due. Both explain themselves.
 *
 * These are heuristics to prompt a decision, not rules.
 */
import type { Ts } from '@/data/types'
import { MS_PER_DAY } from './dates'

/** One session of an exercise: when, and the best estimated 1RM (or any "higher is better" measure). */
export interface PerformancePoint {
  ts: Ts
  value: number
}

export type PlateauStatus = 'insufficient_data' | 'progressing' | 'plateau' | 'regressing'

export interface PlateauOptions {
  /** Recent sessions compared against everything before them. Default 4. */
  window?: number
  /** Improvement of the recent best over the earlier best that counts as progress, as a fraction. Default 0.005. */
  minGain?: number
  /** Shortfall of the recent average under the earlier best that counts as going backwards. Default 0.03. */
  regression?: number
  /** For "days since" in the summary. Default now. */
  now?: Ts
}

export interface PlateauResult {
  status: PlateauStatus
  /** All-time best value. 0 without data. */
  best: number
  bestTs?: Ts
  /** Sessions logged after the all-time best. */
  sessionsSinceBest: number
  daysSinceBest?: number
  /** Recent best relative to the earlier best, as a fraction (0.02 is +2%). 0 without enough data. */
  change: number
  /** One plain-English sentence. */
  summary: string
}

/**
 * Is this exercise still progressing?
 *
 * Needs at least `window + 2` sessions. The best of the last `window`
 * sessions is compared with the best of all earlier ones: clearly higher is
 * `progressing`; an average well below the earlier best is `regressing`;
 * anything else is a `plateau`.
 *
 * @param points one per session, oldest first
 */
export function detectPlateau(points: readonly PerformancePoint[], options: PlateauOptions = {}): PlateauResult {
  const window = Math.max(2, options.window ?? 4)
  const minGain = options.minGain ?? 0.005
  const regression = options.regression ?? 0.03
  const now = options.now ?? Date.now()
  const valid = points.filter((p) => p.value > 0)

  let best = 0
  let bestIndex = -1
  valid.forEach((p, i) => {
    if (p.value > best) {
      best = p.value
      bestIndex = i
    }
  })
  const bestTs = bestIndex >= 0 ? (valid[bestIndex] as PerformancePoint).ts : undefined
  const sessionsSinceBest = bestIndex >= 0 ? valid.length - 1 - bestIndex : 0
  const daysSinceBest = bestTs !== undefined ? Math.max(0, Math.floor((now - bestTs) / MS_PER_DAY)) : undefined
  const base = { best, bestTs, sessionsSinceBest, daysSinceBest }

  if (valid.length < window + 2) {
    return {
      ...base,
      status: 'insufficient_data',
      change: 0,
      summary: `Needs ${window + 2} sessions to judge progress; ${valid.length} logged so far.`,
    }
  }

  const recent = valid.slice(-window)
  const earlier = valid.slice(0, -window)
  const bestRecent = Math.max(...recent.map((p) => p.value))
  const bestEarlier = Math.max(...earlier.map((p) => p.value))
  const averageRecent = recent.reduce((sum, p) => sum + p.value, 0) / recent.length
  const change = (bestRecent - bestEarlier) / bestEarlier
  const pct = (x: number): string => `${Math.abs(x * 100).toFixed(1)}%`

  if (change > minGain) {
    return {
      ...base,
      status: 'progressing',
      change,
      summary: `Up ${pct(change)} over the last ${window} sessions.`,
    }
  }
  if (averageRecent < bestEarlier * (1 - regression)) {
    return {
      ...base,
      status: 'regressing',
      change,
      summary: `The last ${window} sessions average ${pct(averageRecent / bestEarlier - 1)} below your best.`,
    }
  }
  return {
    ...base,
    status: 'plateau',
    change,
    summary: `No improvement in the last ${sessionsSinceBest || window} sessions.`,
  }
}

export type DeloadLevel = 'none' | 'consider' | 'recommended'

export interface DeloadInput {
  /**
   * Working sets per week, oldest first. Pass complete weeks only: leave out
   * the week in progress, which always looks light.
   */
  weeklySets: readonly number[]
  /** Plateau status of the lifts that matter (for example the main compound lifts). */
  lifts?: readonly PlateauStatus[]
  /** Readiness scores (0-100) of the last 7 days, where available. */
  recentReadiness?: readonly number[]
}

export interface DeloadAdvice {
  level: DeloadLevel
  /** True when `level` is `recommended`. */
  recommend: boolean
  /** Hard weeks in a row up to the latest week. */
  hardWeeks: number
  /** Why, in plain English. Empty when nothing points to a deload. */
  reasons: string[]
  /** What to do about it. */
  suggestion: string
}

const median = (values: readonly number[]): number => {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2
}

/**
 * Number of consecutive "hard" weeks at the end of the series. A week is hard
 * when it has at least 60% of the typical (median) training week's sets; an
 * easier week, or a week off, resets the count.
 */
export function hardWeeksInARow(weeklySets: readonly number[]): number {
  const typical = median(weeklySets.filter((s) => s > 0))
  if (typical <= 0) return 0
  let count = 0
  for (let i = weeklySets.length - 1; i >= 0; i--) {
    if ((weeklySets[i] as number) < typical * 0.6) break
    count += 1
  }
  return count
}

/**
 * Should the next week be a deload?
 *
 * Three signals add up: many hard weeks in a row (6 or more), stalled or
 * regressing lifts, and poor recovery over the last week. One signal means
 * "consider", two or more "recommended". Nothing is suggested within three
 * weeks of the last easy week.
 */
export function deloadAdvice(input: DeloadInput): DeloadAdvice {
  const hardWeeks = hardWeeksInARow(input.weeklySets)
  const reasons: string[] = []
  let score = 0

  if (hardWeeks >= 8) {
    score += 2
    reasons.push(`${hardWeeks} hard weeks in a row without an easier one.`)
  } else if (hardWeeks >= 6) {
    score += 1
    reasons.push(`${hardWeeks} hard weeks in a row without an easier one.`)
  }

  const lifts = input.lifts ?? []
  const judged = lifts.filter((s) => s !== 'insufficient_data')
  const regressing = judged.filter((s) => s === 'regressing').length
  const stalled = judged.filter((s) => s === 'plateau').length + regressing
  if (regressing >= 2) {
    score += 2
    reasons.push(`${regressing} lifts are going backwards.`)
  } else if (judged.length >= 2 && stalled >= Math.max(2, Math.ceil(judged.length / 2))) {
    score += 1
    reasons.push(`${stalled} of ${judged.length} main lifts have stalled.`)
  }

  const readiness = (input.recentReadiness ?? []).filter((v) => Number.isFinite(v))
  if (readiness.length >= 4) {
    const average = readiness.reduce((sum, v) => sum + v, 0) / readiness.length
    if (average < 40) {
      score += 2
      reasons.push(`Readiness has averaged ${Math.round(average)} over the last week.`)
    } else if (average < 50) {
      score += 1
      reasons.push(`Readiness has averaged ${Math.round(average)} over the last week.`)
    }
  }

  const tooSoon = hardWeeks < 3
  const level: DeloadLevel = tooSoon || score === 0 ? 'none' : score >= 2 ? 'recommended' : 'consider'
  return {
    level,
    recommend: level === 'recommended',
    hardWeeks,
    reasons: level === 'none' ? [] : reasons,
    suggestion:
      level === 'none'
        ? 'No deload needed right now.'
        : 'Take one week at about half your usual sets, keeping weights near 90%, then build back up.',
  }
}
