/**
 * The Today feed: run every rule, then rank. Pure.
 */
import type { BodyScan, DailyCheckin, Day, NutritionGoal, Ts } from '@/data/types'
import type { ScanDelta } from '@/domain/bodycomp'
import { deloadAdvice } from '@/domain/plateau'
import type { WeekStreak } from '@/domain/streaks'
import type { WeekVolume } from '@/domain/volume'
import type { EnergyUnit, WeightUnit } from '@/ui/format'
import {
  balanceInsight,
  biomarkerInsight,
  deloadInsight,
  energyInsight,
  liftInsights,
  liftStatus,
  proteinInsight,
  recordsInsight,
  scanInsight,
  sleepInsight,
  streakInsights,
  volumeInsights,
  weightRateInsight,
  type BrokenRecord,
  type IntakeDay,
  type LiftSeries,
  type MarkerFlag,
  type WeightRateInput,
} from './rules'
import type { Insight } from './types'

/** The feed never shows more than this. */
export const FEED_LIMIT = 5
/** Insights of one category shown before other categories have had their turn. */
export const PER_CATEGORY = 2

/**
 * Order insights and cut the list to `limit`.
 *
 * Highest priority first; on a tie the earlier one in the input wins. A
 * category gets at most `perCategory` places while other categories still have
 * something to say, so five training notes cannot crowd out a lab result. If
 * that leaves places free, they go to the best of what was held back.
 */
export function rankInsights(insights: readonly Insight[], limit = FEED_LIMIT, perCategory = PER_CATEGORY): Insight[] {
  const unique = new Map<string, Insight>()
  for (const insight of insights) if (!unique.has(insight.id)) unique.set(insight.id, insight)
  const sorted = [...unique.values()]
    .map((insight, order) => ({ insight, order }))
    .sort((a, b) => b.insight.priority - a.insight.priority || a.order - b.order)
    .map((row) => row.insight)

  const picked: Insight[] = []
  const held: Insight[] = []
  const perCategoryCount = new Map<string, number>()
  for (const insight of sorted) {
    const count = perCategoryCount.get(insight.category) ?? 0
    if (count < perCategory) {
      picked.push(insight)
      perCategoryCount.set(insight.category, count + 1)
    } else {
      held.push(insight)
    }
  }
  const fill = picked.length < limit ? held.slice(0, limit - picked.length) : []
  return [...picked.slice(0, limit), ...fill].sort((a, b) => b.priority - a.priority || sorted.indexOf(a) - sorted.indexOf(b))
}

export interface InsightInput {
  today: Day
  now: Ts
  weekStartsOn: 0 | 1
  units: { weight: WeightUnit; energy: EnergyUnit }

  /** The main lifts with their estimated-1RM series (`mainLifts()`). */
  lifts: readonly LiftSeries[]
  /** Complete weeks, oldest first: the week in progress is left out. */
  weeks: readonly WeekVolume[]
  /** Readiness scores of the last seven days that had a check-in. */
  recentReadiness: readonly number[]
  /** The running program's next session falls in a planned lighter week. */
  deloadPlanned: boolean
  /**
   * Records broken lately, any order, as the data layer counts them
   * (`brokenRecords()`): the first workout with an exercise is a baseline,
   * not a record.
   */
  records: readonly BrokenRecord[]
  exerciseName: (id: string) => string
  streak?: WeekStreak
  trainedToday: boolean

  /** Logged days among the last seven complete days. */
  intake: readonly IntakeDay[]
  /** Nutrition targets in force today. */
  targets?: { kcal: number; proteinG: number; goal?: NutritionGoal }

  weight?: WeightRateInput
  /** The last two scans compared, with the later of them. */
  scan?: { delta: ScanDelta; latest: Pick<BodyScan, 'day'> }
  /** Markers outside their reference range (`flagMarkers()`). */
  markers: readonly MarkerFlag[]
  /** Check-ins of the last seven days. */
  sleep: readonly Pick<DailyCheckin, 'day' | 'sleepHours'>[]
}

/** Every insight the rules produce for the data, unranked. */
export function collectInsights(input: InsightInput): Insight[] {
  const { today, now, units } = input
  const out: Insight[] = []
  const add = (insight: Insight | undefined): void => {
    if (insight) out.push(insight)
  }

  out.push(...liftInsights(input.lifts, { now, unit: units.weight }))
  add(
    deloadInsight(
      deloadAdvice({
        weeklySets: input.weeks.map((week) => week.sets),
        lifts: input.lifts.map((lift) => liftStatus(lift, now)),
        recentReadiness: input.recentReadiness,
      }),
      { planned: input.deloadPlanned },
    ),
  )
  out.push(...volumeInsights(input.weeks))
  add(balanceInsight(input.weeks))
  add(recordsInsight(input.records, { today, unit: units.weight, exerciseName: input.exerciseName }))
  if (input.streak) {
    out.push(...streakInsights(input.streak, { today, weekStartsOn: input.weekStartsOn, trainedToday: input.trainedToday }))
  }
  add(proteinInsight(input.intake, input.targets))
  add(energyInsight(input.intake, input.targets, units.energy))
  if (input.weight) {
    add(weightRateInsight({ ...input.weight, goal: input.weight.goal ?? input.targets?.goal }, units.weight, units.energy))
  }
  if (input.scan) add(scanInsight(input.scan.delta, input.scan.latest, { today, unit: units.weight }))
  add(biomarkerInsight(input.markers, today))
  add(sleepInsight(input.sleep))
  return out
}

/** The feed: at most five insights, most important first. */
export function buildInsights(input: InsightInput): Insight[] {
  return rankInsights(collectInsights(input))
}
