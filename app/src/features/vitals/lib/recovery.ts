/**
 * What the recovery screen shows, worked out from check-ins, the readiness
 * score, the muscle recovery model and cardio sessions. Pure functions.
 */
import {
  MUSCLE_IDS,
  type CardioActivity,
  type CardioSession,
  type DailyCheckin,
  type Day,
  type DistanceUnit,
  type MuscleId,
  type Rating,
} from '@/data/types'
import { addDays } from '@/domain/dates'
import { READINESS_WEIGHTS, sleepDurationScore, type Readiness, type ReadinessContributorId } from '@/domain/readiness'
import { FRESH_THRESHOLD, type MuscleRecovery } from '@/domain/recovery'
import { formatNumber } from '@/ui/format'

// ── Readiness ───────────────────────────────────────────────────────────────

export interface ReadinessLever {
  id: ReadinessContributorId
  /** What would have to change: "Sleep 8 hours". */
  title: string
  /** Where it stands now: "6.5 h, quality 3/5". */
  detail: string
  /** Points the score would rise by, rounded. */
  gain: number
}

const LEVER_TITLE: Record<ReadinessContributorId, string> = {
  sleep: 'Sleep 8 hours',
  soreness: 'Less soreness',
  hrv: 'HRV back at baseline',
  training_load: 'A lighter few days',
  resting_hr: 'Resting heart rate at baseline',
  energy: 'More energy',
  stress: 'Less stress',
  mood: 'Better mood',
}

/** Score an HRV or resting-heart-rate contributor gets when it sits on its baseline. */
const BASELINE_SCORE = 70

/**
 * What would raise the readiness score, largest gain first.
 *
 * The score is a weighted mean of its contributors, so lifting one of them by
 * some points lifts the score by that times its weight. Each contributor is
 * measured against what is realistic for it: eight hours of sleep at the same
 * quality, HRV and resting heart rate back on their baseline, the best rating
 * for the rest. Gains under one point are left out.
 */
export function readinessLevers(readiness: Readiness, checkin?: Pick<DailyCheckin, 'sleepHours' | 'sleepQuality'> | null, limit = 3): ReadinessLever[] {
  const levers: ReadinessLever[] = []
  for (const contributor of readiness.contributors) {
    let target = 100
    let title = LEVER_TITLE[contributor.id]
    if (contributor.id === 'sleep') {
      const hours = checkin?.sleepHours
      const quality = checkin?.sleepQuality
      if (hours !== undefined && hours < 8) {
        // Eight hours at the quality that was logged.
        target = quality === undefined ? sleepDurationScore(8) : sleepDurationScore(8) * 0.6 + ((quality - 1) / 4) * 100 * 0.4
      } else if (hours !== undefined) {
        title = 'Better sleep quality'
      } else {
        title = 'Better sleep'
      }
    }
    if (contributor.id === 'hrv' || contributor.id === 'resting_hr') target = BASELINE_SCORE
    const gain = Math.round(contributor.weight * (target - contributor.score))
    if (gain >= 1) levers.push({ id: contributor.id, title, detail: contributor.detail, gain })
  }
  return levers.sort((a, b) => b.gain - a.gain).slice(0, limit)
}

const INPUT_NAME: Record<ReadinessContributorId, string> = {
  sleep: 'sleep',
  soreness: 'soreness',
  hrv: 'HRV',
  training_load: 'training',
  resting_hr: 'resting heart rate',
  energy: 'energy',
  stress: 'stress',
  mood: 'mood',
}

/** Inputs the score could not use, in the order the model weighs them. */
export function missingReadinessInputs(readiness: Pick<Readiness, 'contributors'> | null | undefined): string[] {
  const present = new Set(readiness?.contributors.map((c) => c.id) ?? [])
  return (Object.keys(READINESS_WEIGHTS) as ReadinessContributorId[])
    .filter((id) => !present.has(id))
    .sort((a, b) => READINESS_WEIGHTS[b] - READINESS_WEIGHTS[a])
    .map((id) => INPUT_NAME[id])
}

/** `a`, `a and b`, `a, b and c`. */
export function joinWords(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? ''
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

// ── Check-in ────────────────────────────────────────────────────────────────

export interface CheckinDraft {
  sleepHours: number
  sleepQuality: Rating
  energy: Rating
  soreness: Rating
  stress: Rating
  mood: Rating
  /** Optional readings. `undefined` means "not logged today". */
  restingHr?: number
  hrvMs?: number
  steps?: number
}

function median(values: number[]): number | undefined {
  if (values.length === 0) return undefined
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2
}

/**
 * Where the check-in form starts: today's entry if there is one, else the
 * usual night's sleep and the middle of every scale, so most days need only a
 * nudge or two.
 */
export function startingDraft(today: DailyCheckin | null | undefined, recent: readonly DailyCheckin[] = []): CheckinDraft {
  const usualSleep = median(recent.map((c) => c.sleepHours).filter((h): h is number => h !== undefined))
  const draft: CheckinDraft = {
    sleepHours: today?.sleepHours ?? (usualSleep === undefined ? 7.5 : Math.round(usualSleep * 4) / 4),
    sleepQuality: today?.sleepQuality ?? 3,
    energy: today?.energy ?? 3,
    soreness: today?.soreness ?? 2,
    stress: today?.stress ?? 2,
    mood: today?.mood ?? 3,
  }
  if (today?.restingHr !== undefined) draft.restingHr = today.restingHr
  if (today?.hrvMs !== undefined) draft.hrvMs = today.hrvMs
  if (today?.steps !== undefined) draft.steps = today.steps
  return draft
}

/** The latest logged value of an optional reading, to start its stepper from. */
export function lastReading(recent: readonly DailyCheckin[], field: 'restingHr' | 'hrvMs' | 'steps'): number | undefined {
  for (let i = recent.length - 1; i >= 0; i--) {
    const value = (recent[i] as DailyCheckin)[field]
    if (value !== undefined) return value
  }
  return undefined
}

// ── Trends ──────────────────────────────────────────────────────────────────

export type TrendField = 'sleepHours' | 'restingHr' | 'hrvMs'

export interface TrendPoint {
  day: Day
  value: number | null
}

export interface TrendSeries {
  /** One point per day of the window, oldest first; `null` where nothing was logged. */
  points: TrendPoint[]
  /** The most recent logged value in the window. */
  latest?: { day: Day; value: number }
  /** Mean of the logged values in the window. */
  average?: number
  /** Mean of the window before this one, for "against the two weeks before". */
  previousAverage?: number
  /** Days with a value. */
  count: number
}

function mean(values: number[]): number | undefined {
  return values.length === 0 ? undefined : values.reduce((sum, v) => sum + v, 0) / values.length
}

/**
 * A field of the check-ins over the `days` days ending on `end`, with the
 * average of that window and of the one before it.
 */
export function checkinTrend(checkins: readonly DailyCheckin[], field: TrendField, end: Day, days = 14): TrendSeries {
  const byDay = new Map(checkins.map((c) => [c.day, c[field]]))
  const points: TrendPoint[] = []
  for (let i = days - 1; i >= 0; i--) {
    const day = addDays(end, -i)
    points.push({ day, value: byDay.get(day) ?? null })
  }
  const logged = points.filter((p): p is { day: Day; value: number } => p.value !== null)
  const from = addDays(end, -(days - 1))
  const before = addDays(from, -days)
  const previous = checkins.filter((c) => c.day >= before && c.day < from).map((c) => c[field]).filter((v): v is number => v !== undefined)

  const series: TrendSeries = { points, count: logged.length }
  const latest = logged[logged.length - 1]
  if (latest) series.latest = latest
  const average = mean(logged.map((p) => p.value))
  if (average !== undefined) series.average = average
  const previousAverage = mean(previous)
  if (previousAverage !== undefined) series.previousAverage = previousAverage
  return series
}

/**
 * The owner's own baseline for HRV or resting heart rate on a day: the mean of
 * the readings of the 30 days before it, five at least. This is the baseline
 * the readiness score judges those readings against.
 */
export function readingBaseline(checkins: readonly DailyCheckin[], field: 'restingHr' | 'hrvMs', day: Day): number | undefined {
  const from = addDays(day, -30)
  const values = checkins.filter((c) => c.day >= from && c.day < day).map((c) => c[field]).filter((v): v is number => v !== undefined && v > 0)
  return values.length >= 5 ? mean(values) : undefined
}

/** `7h 20m` from hours; `45m` under an hour. */
export function formatSleep(hours: number | undefined): string {
  if (hours === undefined || !Number.isFinite(hours)) return formatNumber(undefined)
  const minutes = Math.round(hours * 60)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

// ── Muscle freshness ────────────────────────────────────────────────────────

export interface FreshnessView {
  /** Freshness per muscle, 0 to 1, for the body map. */
  intensity: Record<MuscleId, number>
  /** Muscles at or above the "ready" threshold, in the order of the muscle list (chest first, legs last). */
  ready: MuscleRecovery[]
  /** The rest, soonest to be ready first. */
  recovering: MuscleRecovery[]
  /** True when nothing was trained in the model's window: everything reads fresh. */
  untrained: boolean
}

export function freshnessView(recovery: Record<MuscleId, MuscleRecovery>): FreshnessView {
  const all = MUSCLE_IDS.map((id) => recovery[id])
  const intensity = Object.fromEntries(all.map((m) => [m.muscle, m.freshness])) as Record<MuscleId, number>
  return {
    intensity,
    ready: all.filter((m) => m.freshness >= FRESH_THRESHOLD),
    recovering: all.filter((m) => m.freshness < FRESH_THRESHOLD).sort((a, b) => a.hoursToFresh - b.hoursToFresh),
    untrained: all.every((m) => m.lastTrainedAt === undefined),
  }
}

/** `ready`, `ready in 5 h`, `ready in 2 d`. */
export function formatHoursToFresh(hours: number): string {
  if (hours <= 0.5) return 'ready'
  if (hours < 36) return `ready in ${Math.max(1, Math.round(hours))} h`
  return `ready in ${Math.round(hours / 24)} d`
}

// ── Cardio ──────────────────────────────────────────────────────────────────

/** Activities read as a pace (time per distance) rather than a speed. */
const PACE_ACTIVITIES: ReadonlySet<CardioActivity> = new Set(['run', 'walk', 'hike'])
const SPEED_ACTIVITIES: ReadonlySet<CardioActivity> = new Set(['cycle', 'ski'])

const METRES: Record<DistanceUnit, number> = { km: 1000, mi: 1609.344 }

/**
 * Pace or speed of a session in the user's distance unit: `5:23 /km` for a
 * run, `27.4 km/h` for a ride. `undefined` without a distance, or for
 * activities where neither means much.
 */
export function formatPace(session: Pick<CardioSession, 'activity' | 'durationSec' | 'distanceM'>, unit: DistanceUnit): string | undefined {
  const { distanceM, durationSec, activity } = session
  if (!distanceM || distanceM <= 0 || durationSec <= 0) return undefined
  const distance = distanceM / METRES[unit]
  if (PACE_ACTIVITIES.has(activity)) {
    const seconds = Math.round(durationSec / distance)
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} /${unit}`
  }
  if (SPEED_ACTIVITIES.has(activity)) {
    return `${formatNumber(distance / (durationSec / 3600), { maxDecimals: 1 })} ${unit === 'km' ? 'km/h' : 'mph'}`
  }
  return undefined
}

export interface CardioTotals {
  sessions: number
  durationSec: number
  distanceM: number
}

/** Totals of the sessions from `from` to `to`, inclusive. */
export function cardioTotals(sessions: readonly Pick<CardioSession, 'day' | 'durationSec' | 'distanceM'>[], from: Day, to: Day): CardioTotals {
  const totals: CardioTotals = { sessions: 0, durationSec: 0, distanceM: 0 }
  for (const session of sessions) {
    if (session.day < from || session.day > to) continue
    totals.sessions += 1
    totals.durationSec += session.durationSec
    totals.distanceM += session.distanceM ?? 0
  }
  return totals
}
