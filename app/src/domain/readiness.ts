/**
 * Readiness: a 0-100 estimate of how prepared the body is to train hard today,
 * built from the daily check-in and recent training load. Every part of the
 * score is a named contributor, so the UI can show what is helping and what is
 * holding it back.
 *
 * Contributors and their share of a complete score
 *   sleep 30%, soreness 15%, HRV 15%, training load 10%, resting HR 10%,
 *   energy 10%, stress 5%, mood 5%
 *
 * A contributor with no data is left out and the others are re-weighted, so a
 * check-in with only a sleep entry still produces a score. `coverage` tells
 * how much of the full model had data.
 *
 * HRV and resting heart rate are judged against the user's own baseline (the
 * mean of earlier check-ins within 30 days, five values minimum), not against
 * population norms.
 */
import type { DailyCheckin, Day } from '@/data/types'
import { addDays } from './dates'
import { clamp } from './units'

export type ReadinessContributorId =
  | 'sleep'
  | 'soreness'
  | 'hrv'
  | 'training_load'
  | 'resting_hr'
  | 'energy'
  | 'stress'
  | 'mood'

export const READINESS_WEIGHTS: Record<ReadinessContributorId, number> = {
  sleep: 0.3,
  soreness: 0.15,
  hrv: 0.15,
  training_load: 0.1,
  resting_hr: 0.1,
  energy: 0.1,
  stress: 0.05,
  mood: 0.05,
}

const NAMES: Record<ReadinessContributorId, string> = {
  sleep: 'Sleep',
  soreness: 'Soreness',
  hrv: 'HRV',
  training_load: 'Training load',
  resting_hr: 'Resting heart rate',
  energy: 'Energy',
  stress: 'Stress',
  mood: 'Mood',
}

export interface ReadinessContributor {
  id: ReadinessContributorId
  name: string
  /** 0-100 for this contributor on its own; higher is better for readiness. */
  score: number
  /** Share of the final score, 0-1. Shares of the contributors present sum to 1. */
  weight: number
  /** Points this contributor moves the final score above (+) or below (-) where it would otherwise be. Sums to 0. */
  impact: number
  /** The underlying numbers in words, e.g. `6.5 h, quality 3/5`. */
  detail: string
}

export type ReadinessLevel = 'low' | 'moderate' | 'good' | 'high'

export const READINESS_LEVEL_LABELS: Record<ReadinessLevel, { name: string; advice: string }> = {
  low: { name: 'Low', advice: 'Keep it light or rest today.' },
  moderate: { name: 'Moderate', advice: 'Train, but leave a little in the tank.' },
  good: { name: 'Good', advice: 'Good to train as planned.' },
  high: { name: 'High', advice: 'A good day to push.' },
}

export interface Readiness {
  day: Day
  /** 0-100, rounded to a whole number. */
  score: number
  /** `low` under 40, `moderate` under 60, `good` under 80, `high` from 80. */
  level: ReadinessLevel
  /** Contributors that had data, largest share first. */
  contributors: ReadinessContributor[]
  /** Share of the full model that had data, 0-1. Low coverage means a rough score. */
  coverage: number
  /** One sentence naming what stands out. */
  summary: string
}

export interface ReadinessInput {
  /** The day being scored. */
  day: Day
  /** That day's check-in, if there is one. */
  checkin?: DailyCheckin
  /** Other check-ins, any order, for the HRV and resting-HR baselines. Entries for `day` or later are ignored. */
  history?: readonly DailyCheckin[]
  /** Working sets per day (see `dailyLoad()` in `@/domain/volume`). Omit when there is no training history. */
  load?: ReadonlyMap<Day, number>
}

const BASELINE_DAYS = 30
const BASELINE_MIN = 5

/** Linear interpolation through `[x, y]` points sorted by x, clamped at the ends. */
function interpolate(points: readonly (readonly [number, number])[], x: number): number {
  const first = points[0] as readonly [number, number]
  if (x <= first[0]) return first[1]
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as readonly [number, number]
    const b = points[i] as readonly [number, number]
    if (x <= b[0]) return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1])
  }
  return (points[points.length - 1] as readonly [number, number])[1]
}

/** 0-100 for hours slept: 8 h or more is 100, 7 h 85, 6 h 60, 5 h 35, 4 h or less 10. */
export function sleepDurationScore(hours: number): number {
  return interpolate(
    [
      [4, 10],
      [5, 35],
      [6, 60],
      [7, 85],
      [8, 100],
    ],
    hours,
  )
}

/** 0-100 for a 1-5 rating where 5 is best. */
const ratingScore = (rating: number): number => clamp(((rating - 1) / 4) * 100, 0, 100)

/** 0-100 for the last week's load relative to the usual week: 100 up to 0.8x, 75 at 1.3x, 20 from 2x. */
export function loadRatioScore(ratio: number): number {
  return interpolate(
    [
      [0.8, 100],
      [1.3, 75],
      [2, 20],
    ],
    ratio,
  )
}

function baseline(
  history: readonly DailyCheckin[],
  day: Day,
  pick: (c: DailyCheckin) => number | undefined,
): number | undefined {
  const from = addDays(day, -BASELINE_DAYS)
  const values: number[] = []
  for (const checkin of history) {
    if (checkin.day >= day || checkin.day < from) continue
    const value = pick(checkin)
    if (value !== undefined && value > 0) values.push(value)
  }
  if (values.length < BASELINE_MIN) return undefined
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

const hoursText = (h: number): string => `${Math.round(h * 10) / 10} h`

/**
 * Today's readiness, or `undefined` when there is nothing at all to go on (no
 * check-in values and no training load).
 */
export function computeReadiness(input: ReadinessInput): Readiness | undefined {
  const { day, checkin, history = [], load } = input
  const parts: { id: ReadinessContributorId; score: number; detail: string }[] = []

  if (checkin) {
    const { sleepHours, sleepQuality } = checkin
    if (sleepHours !== undefined || sleepQuality !== undefined) {
      const duration = sleepHours !== undefined ? sleepDurationScore(sleepHours) : undefined
      const quality = sleepQuality !== undefined ? ratingScore(sleepQuality) : undefined
      const score =
        duration !== undefined && quality !== undefined ? duration * 0.6 + quality * 0.4 : (duration ?? quality ?? 0)
      const detail = [
        sleepHours !== undefined ? hoursText(sleepHours) : undefined,
        sleepQuality !== undefined ? `quality ${sleepQuality}/5` : undefined,
      ]
        .filter(Boolean)
        .join(', ')
      parts.push({ id: 'sleep', score, detail })
    }
    if (checkin.soreness !== undefined) {
      parts.push({ id: 'soreness', score: 100 - ratingScore(checkin.soreness), detail: `${checkin.soreness}/5` })
    }
    if (checkin.hrvMs !== undefined && checkin.hrvMs > 0) {
      const base = baseline(history, day, (c) => c.hrvMs)
      if (base !== undefined) {
        const ratio = checkin.hrvMs / base
        // On baseline scores 70; 20% above is 100, 20% below is 40.
        parts.push({
          id: 'hrv',
          score: clamp(70 + (ratio - 1) * 150, 0, 100),
          detail: `${Math.round(checkin.hrvMs)} ms, baseline ${Math.round(base)} ms`,
        })
      }
    }
    if (checkin.restingHr !== undefined && checkin.restingHr > 0) {
      const base = baseline(history, day, (c) => c.restingHr)
      if (base !== undefined) {
        const diff = checkin.restingHr - base
        // On baseline scores 70; 5 bpm lower is 100, 5 bpm higher is 40.
        parts.push({
          id: 'resting_hr',
          score: clamp(70 - diff * 6, 0, 100),
          detail: `${Math.round(checkin.restingHr)} bpm, baseline ${Math.round(base)} bpm`,
        })
      }
    }
    if (checkin.energy !== undefined) {
      parts.push({ id: 'energy', score: ratingScore(checkin.energy), detail: `${checkin.energy}/5` })
    }
    if (checkin.stress !== undefined) {
      parts.push({ id: 'stress', score: 100 - ratingScore(checkin.stress), detail: `${checkin.stress}/5` })
    }
    if (checkin.mood !== undefined) {
      parts.push({ id: 'mood', score: ratingScore(checkin.mood), detail: `${checkin.mood}/5` })
    }
  }

  if (load && load.size > 0) {
    // The seven days before today against the usual week over the four weeks before today.
    let acute = 0
    let chronic = 0
    for (let i = 1; i <= 28; i++) {
      const sets = load.get(addDays(day, -i)) ?? 0
      chronic += sets
      if (i <= 7) acute += sets
    }
    const usualWeek = chronic / 4
    if (chronic > 0) {
      const ratio = acute / usualWeek
      const yesterday = load.get(addDays(day, -1)) ?? 0
      // A big session yesterday costs up to 20 points on top.
      const penalty = clamp((yesterday / usualWeek) * 40, 0, 20)
      parts.push({
        id: 'training_load',
        score: clamp(loadRatioScore(ratio) - penalty, 0, 100),
        detail: `${Math.round(acute)} sets in 7 days, usually ${Math.round(usualWeek)}`,
      })
    }
  }

  if (parts.length === 0) return undefined

  const totalWeight = parts.reduce((sum, p) => sum + READINESS_WEIGHTS[p.id], 0)
  const exact = parts.reduce((sum, p) => sum + p.score * READINESS_WEIGHTS[p.id], 0) / totalWeight
  const contributors: ReadinessContributor[] = parts
    .map((p) => {
      const weight = READINESS_WEIGHTS[p.id] / totalWeight
      return { id: p.id, name: NAMES[p.id], score: p.score, weight, impact: (p.score - exact) * weight, detail: p.detail }
    })
    .sort((a, b) => b.weight - a.weight)

  const score = Math.round(exact)
  const level: ReadinessLevel = score < 40 ? 'low' : score < 60 ? 'moderate' : score < 80 ? 'good' : 'high'

  const worst = contributors.reduce((a, b) => (b.impact < a.impact ? b : a))
  const best = contributors.reduce((a, b) => (b.impact > a.impact ? b : a))
  // Names go into a sentence in lower case, except an abbreviation such as HRV.
  const inSentence = (name: string): string => (name === name.toUpperCase() ? name : name.toLowerCase())
  let summary: string
  if (contributors.length === 1) summary = `Based on ${inSentence((contributors[0] as ReadinessContributor).name)} alone.`
  else if (worst.score < 50) summary = `Held back mostly by ${inSentence(worst.name)}.`
  else if (best.score >= 80) summary = `Helped most by ${inSentence(best.name)}.`
  else summary = 'Nothing stands out today.'

  return { day, score, level, contributors, coverage: totalWeight, summary }
}
