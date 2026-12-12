/**
 * The rules behind the Today feed. Each rule is a pure function from data to
 * zero or more insights, with its thresholds written down next to it. Nothing
 * here reads storage or the clock.
 *
 * Priorities (0-100) decide the order of the feed. They are fixed per rule,
 * nudged by how strong the signal is:
 *
 *   90  a biomarker outside its reference range (72 when the test is old)
 *   85  a deload the engine recommends (60 when it only suggests considering one)
 *   75  a main lift going backwards
 *   74  weight falling faster than 1% of body weight a week
 *   72  a streak that needs every remaining day of the week
 *   70+ protein under 90% of target for the week
 *   68  a change between the last two scans (higher when new, or when lean mass fell)
 *   65+ a main lift that has stalled
 *   66  a streak milestone
 *   62+ sleep averaging under 6.5 hours
 *   58  records broken this week
 *   55+ a muscle under the weekly set band
 *   50+ a main lift progressing
 *   45  pushing far ahead of pulling
 */
import type {
  BiomarkerDef,
  BiomarkerRange,
  BiomarkerResult,
  BodyScan,
  DailyCheckin,
  Day,
  MuscleId,
  NutritionGoal,
  PersonalRecord,
  Sex,
  Ts,
} from '@/data/types'
import { MUSCLES, MUSCLE_GROUPS } from '@/data/types'
import { evaluateResult } from '@/domain/biomarkers'
import type { ScanDelta } from '@/domain/bodycomp'
import { addDays, diffDays, endOfWeek } from '@/domain/dates'
import { detectPlateau, type DeloadAdvice, type PerformancePoint, type PlateauStatus } from '@/domain/plateau'
import type { WeekStreak } from '@/domain/streaks'
import {
  averageWeeklyMuscleSets,
  splitBalance,
  volumeStatus,
  WEEKLY_SET_TARGET,
  type MuscleSets,
  type WeekVolume,
} from '@/domain/volume'
import { formatDate, formatEnergy, formatNumber, formatWeight, type EnergyUnit, type WeightUnit } from '@/ui/format'
import { RECORD_NEWS_DAYS } from './records'
import type { Insight } from './types'

const plural = (count: number, one: string, many = `${one}s`): string => (count === 1 ? one : many)

/** `a`, `a and b`, `a, b and c`. */
function listOf(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

const percent = (fraction: number, decimals = 0): string => `${formatNumber(Math.abs(fraction) * 100, { maxDecimals: decimals })}%`

// ── Main lifts: trend, plateau, regression ─────────────────────────────────

export interface LiftSeries {
  exerciseId: string
  /** Display name in sentence case: `Bench press`. */
  name: string
  /** Best estimated 1RM per session in kg, oldest first, deload sessions left out. */
  points: readonly PerformancePoint[]
}

/** Sessions compared against everything before them. Matches the engine's default. */
const PLATEAU_WINDOW = 4
/** A gain smaller than this is not worth a line in the feed. */
const MIN_PROGRESS = 0.01

/** What the plateau engine says about a lift, for the deload rule. */
export function liftStatus(lift: LiftSeries, now: Ts): PlateauStatus {
  return detectPlateau(lift.points, { window: PLATEAU_WINDOW, now }).status
}

/** A lift with what the plateau engine made of it. */
interface JudgedLift {
  lift: LiftSeries
  result: ReturnType<typeof detectPlateau>
  /** Mean of the last sessions against the best before them, as a fraction: -0.04 is 4% under. */
  recentVsBest: number
}

function judge(lift: LiftSeries, now: Ts): JudgedLift {
  const result = detectPlateau(lift.points, { window: PLATEAU_WINDOW, now })
  const valid = lift.points.filter((p) => p.value > 0)
  const recent = valid.slice(-PLATEAU_WINDOW)
  const earlier = valid.slice(0, -PLATEAU_WINDOW)
  const earlierBest = earlier.length > 0 ? Math.max(...earlier.map((p) => p.value)) : 0
  const average = recent.length > 0 ? recent.reduce((sum, p) => sum + p.value, 0) / recent.length : 0
  return { lift, result, recentVsBest: earlierBest > 0 ? average / earlierBest - 1 : 0 }
}

/** ` Also stalled: barbell row and overhead press.` for the lifts after the first. */
function alsoLine(verb: string, others: readonly JudgedLift[], detail?: (row: JudgedLift) => string): string {
  if (others.length === 0) return ''
  const names = others.slice(0, 3).map((row) => `${row.lift.name.toLowerCase()}${detail ? ` ${detail(row)}` : ''}`)
  return ` Also ${verb}: ${listOf(names)}.`
}

/**
 * The main lifts as the plateau engine sees them (`detectPlateau`): the best
 * of the last four sessions against the best before them. One insight per
 * verdict, led by the lift it applies to most and naming the others:
 *
 * - regressing: the last four sessions average 3% or more under the earlier best
 * - plateau: no improvement over those sessions
 * - progressing: up by 1% or more
 */
export function liftInsights(lifts: readonly LiftSeries[], options: { now: Ts; unit: WeightUnit }): Insight[] {
  const judged = lifts.map((lift) => judge(lift, options.now))
  const weight = (kg: number): string => formatWeight(kg, options.unit, { maxDecimals: 1 })
  const link = (row: JudgedLift): string => `/stats/exercise/${row.lift.exerciseId}`
  const out: Insight[] = []

  const slipping = judged.filter((row) => row.result.status === 'regressing').sort((a, b) => a.recentVsBest - b.recentVsBest)
  const worst = slipping[0]
  if (worst) {
    out.push({
      id: `lift_regress:${worst.lift.exerciseId}`,
      kind: 'lift_regress',
      category: 'training',
      tone: 'coral',
      eyebrow: 'Lift trend',
      title: `${worst.lift.name} is slipping`,
      body: `The last ${PLATEAU_WINDOW} workouts average ${percent(worst.recentVsBest, 1)} under the best of ${weight(worst.result.best)}.${alsoLine('slipping', slipping.slice(1))} Fatigue is outrunning recovery: check sleep and food, or take a lighter week.`,
      to: link(worst),
      priority: 75,
    })
  }

  const stalled = judged
    .filter((row) => row.result.status === 'plateau')
    .sort((a, b) => b.result.sessionsSinceBest - a.result.sessionsSinceBest)
  const longest = stalled[0]
  if (longest) {
    const sessions = longest.result.sessionsSinceBest || PLATEAU_WINDOW
    const days = longest.result.daysSinceBest
    const ago = days !== undefined && days > 0 ? `, set ${days} ${plural(days, 'day')} ago` : ''
    out.push({
      id: `lift_plateau:${longest.lift.exerciseId}`,
      kind: 'lift_plateau',
      category: 'training',
      tone: 'neutral',
      eyebrow: 'Plateau',
      title: `${longest.lift.name} has stalled for ${sessions} ${plural(sessions, 'workout')}`,
      body: `The best estimated 1RM is still ${weight(longest.result.best)}${ago}.${alsoLine('stalled', stalled.slice(1))} Change the rep range, add a set or take a lighter week.`,
      to: link(longest),
      priority: 65 + Math.min(8, Math.max(0, sessions - PLATEAU_WINDOW)),
    })
  }

  const rising = judged
    .filter((row) => row.result.status === 'progressing' && row.result.change >= MIN_PROGRESS)
    .sort((a, b) => b.result.change - a.result.change)
  const fastest = rising[0]
  if (fastest) {
    out.push({
      id: `lift_progress:${fastest.lift.exerciseId}`,
      kind: 'lift_progress',
      category: 'training',
      tone: 'mint',
      eyebrow: 'Lift trend',
      title: `${fastest.lift.name} e1RM is up ${percent(fastest.result.change, 1)}`,
      body: `Now ${weight(fastest.result.best)}, the best of the last ${PLATEAU_WINDOW} workouts.${alsoLine('up', rising.slice(1), (row) => percent(row.result.change, 1))} Load and recovery are in step: leave the progression alone.`,
      to: link(fastest),
      priority: 50 + Math.min(12, Math.round(fastest.result.change * 200)),
    })
  }
  return out
}

// ── Deload ─────────────────────────────────────────────────────────────────

/**
 * The engine's deload advice (`deloadAdvice`: hard weeks in a row, stalled
 * lifts, poor readiness) as an insight. Nothing is said when the running
 * program already has a lighter week coming up.
 */
export function deloadInsight(advice: DeloadAdvice, options: { planned: boolean; to?: string }): Insight | undefined {
  if (advice.level === 'none' || options.planned) return undefined
  const recommended = advice.level === 'recommended'
  return {
    id: 'deload',
    kind: 'deload',
    category: 'recovery',
    tone: 'cyan',
    eyebrow: 'Deload',
    title: recommended ? 'A lighter week is due' : 'A lighter week is worth considering',
    body: [...advice.reasons, advice.suggestion].join(' '),
    to: options.to ?? '/stats',
    priority: recommended ? 85 : 60,
  }
}

// ── Weekly volume per muscle ───────────────────────────────────────────────

/**
 * The muscles the weekly set band is applied to: the ones a lifter programs
 * direct work for. Small assisting muscles (forearms, neck, adductors and the
 * like) sit under the band in almost every program and would only be noise.
 */
export const BAND_MUSCLES: readonly MuscleId[] = [
  'chest',
  'lats',
  'upper_back',
  'side_delts',
  'biceps',
  'triceps',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'abs',
]

/** Complete weeks looked at, and how many of them must contain training. */
const VOLUME_WEEKS = 4
const MIN_TRAINING_WEEKS = 2

/** The training weeks among the last four complete weeks. */
function trainingWeeks(weeks: readonly WeekVolume[]): WeekVolume[] {
  return weeks.slice(-VOLUME_WEEKS).filter((week) => week.workouts > 0)
}

const sets = (value: number): string => formatNumber(value, { maxDecimals: 1 })
const lower = (muscle: MuscleId): string => MUSCLES[muscle].name.toLowerCase()

/**
 * Average weekly sets per muscle over the training weeks among the last four
 * complete weeks, against the 10-20 band (`WEEKLY_SET_TARGET`).
 *
 * - under the band: one insight for the lowest muscle, naming the others
 * - no sets at all: one insight listing the muscles nothing trains
 * - over the band: one insight for the highest muscle
 *
 * @param weeks complete weeks, oldest first: leave out the week in progress
 */
export function volumeInsights(weeks: readonly WeekVolume[]): Insight[] {
  const counted = trainingWeeks(weeks)
  if (counted.length < MIN_TRAINING_WEEKS) return []
  const average: MuscleSets = averageWeeklyMuscleSets(counted)
  const span = `${counted.length} ${plural(counted.length, 'week')}`
  const band = `${WEEKLY_SET_TARGET.min} to ${WEEKLY_SET_TARGET.max}`

  const low = BAND_MUSCLES.filter((m) => volumeStatus(average[m]) === 'low').sort((a, b) => average[a] - average[b])
  const none = BAND_MUSCLES.filter((m) => volumeStatus(average[m]) === 'none')
  const high = BAND_MUSCLES.filter((m) => volumeStatus(average[m]) === 'high').sort((a, b) => average[b] - average[a])
  const out: Insight[] = []

  const lowest = low[0]
  if (lowest) {
    const others = low.slice(1, 4).map(lower)
    out.push({
      id: `volume_low:${lowest}`,
      kind: 'volume_low',
      category: 'training',
      tone: 'neutral',
      eyebrow: `Volume · ${MUSCLE_GROUPS[MUSCLES[lowest].group].name}`,
      title: `${MUSCLES[lowest].name}: ${sets(average[lowest])} sets a week`,
      body: `Under the ${band} weekly sets most lifters grow on, averaged over ${span}.${others.length > 0 ? ` Also low: ${listOf(others)}.` : ''} One or two more sets of direct work closes the gap.`,
      to: '/stats/muscles',
      priority: 55 + Math.min(8, low.length * 2),
    })
  }

  if (none.length > 0) {
    out.push({
      id: `volume_none:${none.join('+')}`,
      kind: 'volume_none',
      category: 'training',
      tone: 'neutral',
      eyebrow: 'Volume',
      title: `No sets for ${listOf(none.slice(0, 3).map(lower))}`,
      body: `Nothing in the last ${span} trains ${none.length === 1 ? 'this muscle' : 'these muscles'}, directly or as an assisting one. If that is deliberate, ignore this; otherwise one exercise a week is enough to hold what is there.`,
      to: '/stats/muscles',
      priority: 46,
    })
  }

  const highest = high[0]
  if (highest) {
    out.push({
      id: `volume_high:${highest}`,
      kind: 'volume_high',
      category: 'training',
      tone: 'neutral',
      eyebrow: `Volume · ${MUSCLE_GROUPS[MUSCLES[highest].group].name}`,
      title: `${MUSCLES[highest].name}: ${sets(average[highest])} sets a week`,
      body: `Over the ${band} weekly sets most lifters grow on, averaged over ${span}. Past this point extra sets tend to add fatigue faster than growth: trimming a few costs little.`,
      to: '/stats/muscles',
      priority: 52,
    })
  }
  return out
}

/** Pushing sets per pulling set from which the split counts as lopsided. */
const PUSH_PULL_LIMIT = 1.5

/**
 * Push against pull over the same weeks. Only pushing far ahead of pulling is
 * flagged (1.5 to 1 or more, with at least 20 sets a week between them): the
 * reverse is the direction shoulders tolerate.
 */
export function balanceInsight(weeks: readonly WeekVolume[]): Insight | undefined {
  const counted = trainingWeeks(weeks)
  if (counted.length < MIN_TRAINING_WEEKS) return undefined
  const split = splitBalance(averageWeeklyMuscleSets(counted))
  if (split.push + split.pull < 20) return undefined
  const ratio = split.pushPullRatio
  if (ratio !== undefined && ratio < PUSH_PULL_LIMIT) return undefined
  return {
    id: 'push_pull',
    kind: 'push_pull',
    category: 'training',
    tone: 'neutral',
    eyebrow: 'Balance',
    title: ratio === undefined ? 'All pushing, no pulling' : `Push outweighs pull ${formatNumber(ratio, { decimals: 1 })} to 1`,
    body: `${sets(split.push)} pushing sets a week against ${sets(split.pull)} pulling. Shoulders tend to stay healthier nearer one to one: add rows or pull-downs, or trim some pressing.`,
    to: '/stats/muscles',
    priority: ratio === undefined ? 50 : 45,
  }
}

// ── Records ────────────────────────────────────────────────────────────────

/** A record that was broken, as the feed reads it. The events of `brokenRecords()` fit as they are. */
export type BrokenRecord = Pick<PersonalRecord, 'exerciseId' | 'type' | 'value' | 'day' | 'ts'>

/**
 * Weight and estimated-1RM records broken in the last seven days (today
 * included), counted per exercise.
 *
 * @param records records as the data layer counts them: one per record flag
 *   stored on a workout (`brokenRecords()`). Not rows of the records cache,
 *   which also holds the bests of an exercise's first workout: that workout
 *   sets the baseline and breaks nothing, so it must not be announced.
 */
export function recordsInsight(
  records: readonly BrokenRecord[],
  options: { today: Day; unit: WeightUnit; exerciseName: (id: string) => string },
): Insight | undefined {
  const from = addDays(options.today, -(RECORD_NEWS_DAYS - 1))
  const recent = records.filter((r) => (r.type === 'e1rm' || r.type === 'weight') && r.day >= from && r.day <= options.today)
  // One line per exercise: its e1RM record if there is one, else its weight record; of several of a kind, the highest.
  const byExercise = new Map<string, BrokenRecord>()
  for (const record of recent) {
    const current = byExercise.get(record.exerciseId)
    const better = !current || (record.type === 'e1rm' && current.type !== 'e1rm') || (record.type === current.type && record.value > current.value)
    if (better) byExercise.set(record.exerciseId, record)
  }
  if (byExercise.size === 0) return undefined
  const rows = [...byExercise.values()].sort((a, b) => b.ts - a.ts)
  const describe = (record: BrokenRecord): string => {
    const value = formatWeight(record.value, options.unit, { maxDecimals: 1 })
    return `${options.exerciseName(record.exerciseId)} ${value}${record.type === 'e1rm' ? ' e1RM' : ''}`
  }
  const shown = rows.slice(0, 3).map(describe)
  const more = rows.length - shown.length
  const first = rows[0] as BrokenRecord
  return {
    id: 'records',
    kind: 'records',
    category: 'training',
    tone: 'mint',
    eyebrow: 'Records · 7 days',
    title: rows.length === 1 ? `New best on ${options.exerciseName(first.exerciseId)}` : `New bests on ${rows.length} lifts`,
    body: `${shown.join(', ')}${more > 0 ? ` and ${more} more` : ''}. A record is the progression paying out; the next targets already build on it.`,
    to: '/stats/records',
    priority: 58,
  }
}

// ── Streak ─────────────────────────────────────────────────────────────────

/** Streak lengths, in weeks, that get a line when they are reached. */
export const STREAK_MILESTONES: readonly number[] = [4, 8, 12, 16, 20, 26, 39, 52, 78, 104]

/**
 * The weekly streak (`weekStreak`: weeks in a row that met the weekly goal).
 *
 * - at risk: a streak of two weeks or more, this week not yet met, and the
 *   sessions still needed take every remaining day (or leave one spare)
 * - milestone: this week met the goal and brought the streak to a round number
 * - best: this week met the goal and the streak is the longest so far (3+)
 *
 * A week that can no longer be saved gets no insight: there is nothing to do.
 */
export function streakInsights(
  streak: WeekStreak,
  options: { today: Day; weekStartsOn: 0 | 1; trainedToday: boolean },
): Insight[] {
  const { today, weekStartsOn, trainedToday } = options
  const base = { category: 'habit', eyebrow: 'Streak', to: '/stats' } as const
  const goal = `${streak.target} training ${plural(streak.target, 'day')}`

  if (!streak.thisWeekMet) {
    if (streak.current < 2) return []
    const needed = streak.target - streak.thisWeek
    const daysLeft = diffDays(today, endOfWeek(today, weekStartsOn)) + (trainedToday ? 0 : 1)
    const spare = daysLeft - needed
    if (needed <= 0 || spare < 0 || spare > 1) return []
    return [
      {
        ...base,
        id: 'streak_at_risk',
        kind: 'streak_at_risk',
        tone: 'neutral',
        title: `${needed} training ${plural(needed, 'day')} to keep a ${streak.current}-week streak`,
        body:
          spare === 0
            ? `${daysLeft} ${plural(daysLeft, 'day')} left in the week, so ${daysLeft === 1 ? 'it has to be today' : 'every one of them counts'}. The streak stands at ${streak.current} weeks of ${goal} or more.`
            : `${daysLeft} days left in the week: one to spare. The streak stands at ${streak.current} weeks of ${goal} or more.`,
        priority: spare === 0 ? 72 : 56,
      },
    ]
  }

  if (STREAK_MILESTONES.includes(streak.current)) {
    return [
      {
        ...base,
        id: `streak_milestone:${streak.current}`,
        kind: 'streak_milestone',
        tone: 'mint',
        title: `${streak.current} weeks in a row`,
        body: `Each of them met the goal of ${goal}. Unbroken months do more for progress than any change of program.`,
        priority: 66,
      },
    ]
  }
  if (streak.current >= 3 && streak.current >= streak.longest) {
    return [
      {
        ...base,
        id: `streak_best:${streak.current}`,
        kind: 'streak_best',
        tone: 'mint',
        title: `Longest streak yet: ${streak.current} weeks`,
        body: `This week took it past the previous best. Each week met the goal of ${goal}.`,
        priority: 60,
      },
    ]
  }
  return []
}

// ── Nutrition: protein and energy for the week ─────────────────────────────

export interface IntakeDay {
  day: Day
  kcal: number
  proteinG: number
}

/** Logged days needed before a weekly average means anything. */
const MIN_LOGGED_DAYS = 4
/** Share of the protein target under which the week counts as short. */
const PROTEIN_SHORT = 0.9

const mean = (values: readonly number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length

/**
 * Protein over the last seven complete days: flagged when the average of the
 * logged days (four at least) is under 90% of the target.
 *
 * @param days logged days of the last seven complete days (today left out)
 */
export function proteinInsight(
  days: readonly IntakeDay[],
  targets: { proteinG: number; goal?: NutritionGoal } | undefined,
): Insight | undefined {
  if (!targets || !(targets.proteinG > 0) || days.length < MIN_LOGGED_DAYS) return undefined
  const average = mean(days.map((d) => d.proteinG))
  const share = average / targets.proteinG
  if (share >= PROTEIN_SHORT) return undefined
  const reached = days.filter((d) => d.proteinG >= targets.proteinG * 0.95).length
  const why =
    targets.goal === 'cut' || targets.goal === 'recomp'
      ? 'In a deficit, protein is what protects lean mass.'
      : targets.goal === 'bulk' || targets.goal === 'lean_bulk'
        ? 'In a surplus, protein decides how much of the gain is muscle.'
        : 'Training only turns into muscle when the protein is there.'
  return {
    id: 'protein_low',
    kind: 'protein_low',
    category: 'fuel',
    tone: 'amber',
    eyebrow: 'Protein · 7 days',
    title: `Protein averaged ${formatNumber(average)} g, ${percent(share)} of target`,
    body: `The target is ${formatNumber(targets.proteinG)} g, reached on ${reached} of ${days.length} logged days. ${why}`,
    to: '/fuel',
    priority: 70 + Math.min(10, Math.round((PROTEIN_SHORT - share) * 50)),
  }
}

/**
 * Energy over the same days, judged against the goal of the targets:
 *
 * - cut, recomp: flagged from 8% over target
 * - bulk, lean bulk: flagged from 8% under target
 * - maintain or no goal: flagged from 12% either way
 */
export function energyInsight(
  days: readonly IntakeDay[],
  targets: { kcal: number; goal?: NutritionGoal } | undefined,
  unit: EnergyUnit,
): Insight | undefined {
  if (!targets || !(targets.kcal > 0) || days.length < MIN_LOGGED_DAYS) return undefined
  const average = mean(days.map((d) => d.kcal))
  const off = average / targets.kcal - 1
  const cutting = targets.goal === 'cut' || targets.goal === 'recomp'
  const gaining = targets.goal === 'bulk' || targets.goal === 'lean_bulk'
  let body: string
  let priority: number
  if (cutting && off > 0.08) {
    body = 'On a cut the deficit is the whole plan, and at this intake most of it is gone. Tighten portions, or recheck the target.'
    priority = 64
  } else if (gaining && off < -0.08) {
    body = 'A surplus that is not eaten builds nothing. One more snack or a larger meal a day reaches the target.'
    priority = 60
  } else if (!cutting && !gaining && Math.abs(off) > 0.12) {
    body = 'If body weight is doing what you want, it is the target that needs changing; if not, the intake.'
    priority = 50
  } else {
    return undefined
  }
  return {
    id: 'energy_off',
    kind: 'energy_off',
    category: 'fuel',
    tone: 'amber',
    eyebrow: 'Energy · 7 days',
    title: `Energy averaged ${formatEnergy(average, unit)}, ${percent(off)} ${off > 0 ? 'over' : 'under'} target`,
    body,
    to: '/fuel',
    priority,
  }
}

// ── Body weight against the goal ───────────────────────────────────────────

export interface WeightRateInput {
  /** Change of the weight trend per week over the last 14 days, kg. */
  ratePerWeekKg?: number
  /** Latest trend value, kg. */
  trendKg?: number
  /** Weigh-ins in the last 14 days. */
  weighIns: number
  /** Goal of the nutrition targets in force. */
  goal?: NutritionGoal
}

/** Weigh-ins in 14 days needed before the rate is trusted. */
const MIN_WEIGH_INS = 6

/**
 * The 14-day weight trend against what the nutrition goal expects, as a share
 * of body weight per week:
 *
 * - cut: flat or rising (above -0.1%), or falling faster than 1%
 * - recomp: falling faster than 0.75%
 * - lean bulk: rising faster than 0.5%, or not rising (under 0.05%)
 * - bulk: rising faster than 1%, or not rising
 * - maintain: drifting more than 0.5% either way
 *
 * @param energyUnit the unit the suggested adjustment to intake is written in
 */
export function weightRateInsight(input: WeightRateInput, unit: WeightUnit, energyUnit: EnergyUnit = 'kcal'): Insight | undefined {
  const { ratePerWeekKg: rate, trendKg, goal } = input
  if (rate === undefined || trendKg === undefined || !(trendKg > 0) || !goal || input.weighIns < MIN_WEIGH_INS) return undefined
  const share = rate / trendKg
  const amount = formatWeight(Math.abs(rate), unit, { maxDecimals: 1, minDecimals: 1 })
  const moved = `${rate > 0 ? 'up' : 'down'} ${amount} a week`
  const base = { category: 'body', eyebrow: 'Weight · 14 days', to: '/body/weight' } as const
  // The usual size of an adjustment, 200 kcal, as a round number in the owner's energy unit.
  const nudge = energyUnit === 'kJ' ? '850 kJ' : '200 kcal'

  const fastLoss = (limit: string): Insight => ({
    ...base,
    id: 'weight_rate:fast_loss',
    kind: 'weight_rate',
    tone: 'coral',
    title: `Weight is falling ${amount} a week`,
    body: `That is more than ${limit} of body weight a week. Lean mass is hard to hold at this pace: eat a little more.`,
    priority: 74,
  })
  const stalledGain: Insight = {
    ...base,
    id: 'weight_rate:no_gain',
    kind: 'weight_rate',
    tone: 'amber',
    title: 'Weight is not moving on a bulk',
    body: `The trend is ${Math.abs(share) < 0.0005 ? 'flat' : moved} over the last two weeks, so the surplus is not there yet. Another ${nudge} a day usually does it.`,
    priority: 62,
  }
  const fastGain = (limit: string): Insight => ({
    ...base,
    id: 'weight_rate:fast_gain',
    kind: 'weight_rate',
    tone: 'amber',
    title: `Weight is rising ${amount} a week`,
    body: `That is more than ${limit} of body weight a week, faster than muscle can be built. The extra is mostly fat: trim the surplus.`,
    priority: 66,
  })

  switch (goal) {
    case 'cut':
      if (share < -0.01) return fastLoss('1%')
      if (share > -0.001) {
        return {
          ...base,
          id: 'weight_rate:no_loss',
          kind: 'weight_rate',
          tone: 'amber',
          title: 'Weight has held level on a cut',
          body: `The trend is ${Math.abs(share) < 0.0005 ? 'flat' : moved} over the last two weeks. Either the deficit is smaller than planned or some intake is going unlogged.`,
          priority: 68,
        }
      }
      return undefined
    case 'recomp':
      return share < -0.0075 ? fastLoss('0.75%') : undefined
    case 'lean_bulk':
      if (share > 0.005) return fastGain('0.5%')
      return share < 0.0005 ? stalledGain : undefined
    case 'bulk':
      if (share > 0.01) return fastGain('1%')
      return share < 0.0005 ? stalledGain : undefined
    case 'maintain':
      if (Math.abs(share) <= 0.005) return undefined
      return {
        ...base,
        id: 'weight_rate:drift',
        kind: 'weight_rate',
        tone: 'amber',
        title: `Weight is drifting ${moved}`,
        body: `At maintenance the trend should hold within ${unit === 'lb' ? 'half a pound' : 'a few hundred grams'}. Shift intake by about ${nudge} a day, or change the goal.`,
        priority: 55,
      }
  }
}

// ── Scans ──────────────────────────────────────────────────────────────────

/** A scan older than this is no longer news. */
const SCAN_NEWS_DAYS = 45

/**
 * What changed between the last two scans (`compareScans`), while the latest
 * scan is at most 45 days old. Changes within scan noise (`stable`) and scans
 * that cannot be compared say nothing.
 */
export function scanInsight(
  delta: ScanDelta,
  latest: Pick<BodyScan, 'day'>,
  options: { today: Day; unit: WeightUnit },
): Insight | undefined {
  const age = diffDays(latest.day, options.today)
  if (age < 0 || age > SCAN_NEWS_DAYS || delta.kind === 'stable' || delta.kind === 'unknown') return undefined
  const kg = (value: number | undefined): string => formatWeight(Math.abs(value ?? 0), options.unit, { maxDecimals: 1, minDecimals: 1 })
  const lean = kg(delta.leanKg)
  const fat = kg(delta.fatKg)
  const span = delta.days > 0 ? ` in ${delta.days} ${plural(delta.days, 'day')}` : ''

  let title: string
  let body: string
  let tone: Insight['tone'] = 'mint'
  let priority = 66
  switch (delta.kind) {
    case 'recomposition':
      title = `Lean mass up ${lean}, fat down ${fat}`
      body = `Both moved the right way${span}. Gaining muscle while losing fat only happens when training and intake are both on target: keep them where they are.`
      priority = 68
      break
    case 'lean_gain':
      title = `Lean mass up ${lean} since the last scan`
      body = `Fat stayed about level${span}. That is what a well-judged surplus looks like: no change needed.`
      break
    case 'fat_loss':
      title = `Fat down ${fat} since the last scan`
      body = `Lean mass held${span}. The deficit is coming out of fat rather than muscle, which is the point of it.`
      break
    case 'bulk':
      tone = 'neutral'
      priority = 60
      if ((delta.leanKg ?? 0) > 0.3) {
        title = `Lean mass up ${lean}, fat up ${fat}`
        body = `Both rose${span}. Some fat comes with a surplus; if it is gaining faster than lean mass, the surplus is larger than it needs to be.`
      } else {
        title = `Fat up ${fat} since the last scan`
        body = `Lean mass stayed about level${span}, so the extra energy is not becoming muscle. Trim the surplus or check that training is progressing.`
        tone = 'coral'
        priority = 72
      }
      break
    case 'cut':
      tone = 'neutral'
      priority = 70
      title = `Fat down ${fat}, lean mass down ${lean}`
      body = `Both fell${span}. Some lean loss on a cut is water and glycogen, but if it keeps going, slow the deficit and keep protein high.`
      break
    case 'regression':
      tone = 'coral'
      priority = 80
      title = `Lean mass down ${lean} since the last scan`
      body = `${(delta.fatKg ?? 0) > 0.3 ? `Fat rose ${fat}` : 'Fat stayed about level'}${span}. Losing lean mass without losing fat points at too little training stimulus, protein or sleep.`
      break
  }
  if (age <= 7) priority += 10
  else if (age > 21) priority -= 8
  return {
    id: 'scan_change',
    kind: 'scan_change',
    category: 'body',
    tone,
    eyebrow: `Scan · ${formatDate(latest.day, 'short')}`,
    title,
    body,
    to: '/body/scans/compare',
    priority,
  }
}

// ── Biomarkers ─────────────────────────────────────────────────────────────

export interface MarkerFlag {
  markerId: string
  name: string
  status: 'low' | 'high'
  /** In the marker's canonical unit. */
  value: number
  unit: string
  decimals: number
  /** The reference range the value was judged against. */
  range: BiomarkerRange
  /** Day of the test. */
  day: Day
  /** What the marker tells you, from the catalogue. */
  description?: string
  /** How to read it: what commonly moves the value, from the catalogue. */
  caveat?: string
  /** How far outside the range, as a share of the bound it crossed. */
  severity: number
}

/**
 * The latest result of every marker that sits outside its reference range,
 * worst first. The range printed on the report wins over the catalogue's.
 */
export function flagMarkers(
  latest: Iterable<BiomarkerResult>,
  getDef: (markerId: string) => BiomarkerDef | undefined,
  sex?: Sex,
): MarkerFlag[] {
  const out: MarkerFlag[] = []
  for (const result of latest) {
    const def = getDef(result.markerId)
    const evaluation = evaluateResult(def, result, sex)
    if ((evaluation.status !== 'low' && evaluation.status !== 'high') || !evaluation.range) continue
    const bound = evaluation.status === 'low' ? evaluation.range.low : evaluation.range.high
    if (bound === undefined) continue
    const flag: MarkerFlag = {
      markerId: result.markerId,
      name: def?.name ?? result.name ?? 'Marker',
      status: evaluation.status,
      value: result.value,
      unit: result.unit,
      decimals: def?.decimals ?? 1,
      range: evaluation.range,
      day: result.day,
      severity: bound !== 0 ? Math.abs(result.value - bound) / Math.abs(bound) : Math.abs(result.value - bound),
    }
    if (def?.description) flag.description = def.description
    if (def?.caveat) flag.caveat = def.caveat
    out.push(flag)
  }
  return out.sort((a, b) => b.severity - a.severity)
}

/** A test older than this is described as due for a retest, and ranks lower. */
const LAB_STALE_DAYS = 120

function rangeText(range: BiomarkerRange, decimals: number): string {
  const n = (value: number): string => formatNumber(value, { maxDecimals: decimals })
  if (range.low !== undefined && range.high !== undefined) return `a reference of ${n(range.low)} to ${n(range.high)}`
  if (range.low !== undefined) return `a reference of ${n(range.low)} or more`
  return `a reference of ${n(range.high as number)} or less`
}

/**
 * Markers outside their reference range, as one insight led by the worst.
 * Informational: the feed shows the biomarker disclaimer under it.
 */
export function biomarkerInsight(flags: readonly MarkerFlag[], today: Day): Insight | undefined {
  const worst = flags[0]
  if (!worst) return undefined
  const age = diffDays(worst.day, today)
  const stale = age > LAB_STALE_DAYS
  const others = flags.slice(1)
  const value = `${formatNumber(worst.value, { maxDecimals: worst.decimals })} ${worst.unit}`
  const parts = [`${value} against ${rangeText(worst.range, worst.decimals)}.`]
  // What commonly moves the value says more about a flagged result than what the marker is.
  const context = worst.caveat ?? worst.description
  if (context) parts.push(context.endsWith('.') ? context : `${context}.`)
  if (others.length > 0) {
    const names = others.slice(0, 2).map((flag) => flag.name)
    const rest = others.length - names.length
    parts.push(`Also outside range: ${listOf(rest > 0 ? [...names, `${rest} more`] : names)}.`)
  }
  if (stale) parts.push(`The test is ${Math.round(age / 30)} months old: a retest would show where it stands now.`)
  return {
    id: `biomarker:${worst.markerId}`,
    kind: 'biomarker',
    category: 'health',
    tone: 'coral',
    eyebrow: `Labs · ${formatDate(worst.day, 'short')}`,
    title: `${worst.name} is ${worst.status}`,
    body: parts.join(' '),
    to: `/body/vitals/${encodeURIComponent(worst.markerId)}`,
    priority: stale ? 72 : 90,
  }
}

// ── Sleep ──────────────────────────────────────────────────────────────────

/** Average hours under which the week's sleep is flagged. */
const SLEEP_SHORT_HOURS = 6.5

/**
 * Sleep over the last seven days of check-ins: flagged when the average of
 * the nights logged (four at least) is under 6.5 hours.
 */
export function sleepInsight(checkins: readonly Pick<DailyCheckin, 'day' | 'sleepHours'>[]): Insight | undefined {
  const hours = checkins.map((c) => c.sleepHours).filter((h): h is number => h !== undefined && h > 0)
  if (hours.length < MIN_LOGGED_DAYS) return undefined
  const average = mean(hours)
  if (average >= SLEEP_SHORT_HOURS) return undefined
  return {
    id: 'sleep_low',
    kind: 'sleep_low',
    category: 'recovery',
    tone: 'violet',
    eyebrow: 'Sleep · 7 days',
    title: `Sleep averaged ${formatNumber(average, { decimals: 1 })} h over ${hours.length} nights`,
    body: 'Under seven hours, recovery and strength gains both slow down. Sleep is also the largest part of the readiness score.',
    to: '/body/recovery',
    priority: 62 + Math.min(10, Math.round((SLEEP_SHORT_HOURS - average) * 8)),
  }
}
