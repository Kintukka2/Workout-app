/**
 * The targets plan: how daily targets follow from a goal.
 *
 *   maintenance energy  +  weekly rate of weight change  ->  energy target
 *   protein per kg of body weight, fat as a share of energy, carbohydrate as the rest
 *   optionally more on training days and less on rest days, same weekly total
 *
 * Stored targets are plain `NutritionTargets` rows (the shared type). The plan
 * that produced them rides along on the row as `plan`, so the targets screen
 * can reopen with the same inputs and the diary can tell a training day from
 * a rest day. Rows without a plan (older ones, or ones written elsewhere)
 * still work: their inputs are inferred.
 *
 * Everything here is pure. Energy is kcal, mass kg or grams, rates kg per week.
 */
import type { Day, NutritionGoal, NutritionTargets } from '@/data/types'
import { weekday } from '@/domain/dates'
import {
  GOAL_PROTEIN_G_PER_KG,
  KCAL_PER_G_CARBS,
  KCAL_PER_G_FAT,
  KCAL_PER_G_PROTEIN,
  KCAL_PER_KG_BODY_WEIGHT,
  macroTargets,
  type MacroTargets,
} from '@/domain/nutrition'
import { clamp, round } from '@/domain/units'

/** Energy and the three macros of one day. */
export interface MacroSet {
  kcal: number
  proteinG: number
  carbsG: number
  fatG: number
}

export type GoalKind = 'cut' | 'maintain' | 'gain'

export const GOAL_KINDS: readonly GoalKind[] = ['cut', 'maintain', 'gain']

export const GOAL_KIND_LABELS: Record<GoalKind, { name: string; summary: string }> = {
  cut: { name: 'Cut', summary: 'Lose fat, keep muscle' },
  maintain: { name: 'Maintain', summary: 'Hold weight steady' },
  gain: { name: 'Gain', summary: 'Add muscle with a small surplus' },
}

/** Where the maintenance estimate behind a set of targets came from. */
export type TdeeSource = 'adaptive' | 'formula' | 'manual'

export interface DaySplit {
  /** How much more energy a training day gets than a rest day, kcal. */
  differenceKcal: number
  /** Planned training days, 0 Sunday to 6 Saturday. A day with a logged workout also counts. */
  trainingWeekdays: number[]
}

/** The inputs a set of targets was worked out from. */
export interface TargetsPlan {
  /** Planned change in body weight, kg per week. Negative loses, 0 maintains. */
  rateKgPerWeek: number
  proteinGPerKg: number
  /** Share of energy from fat, 0-1. */
  fatShare: number
  /** Body weight the targets were worked out for, kg. */
  weightKg: number
  tdeeSource: TdeeSource
  /** Present when training and rest days have different targets. */
  split?: DaySplit
}

/** A stored targets row together with the plan behind it, when it has one. */
export type FuelTargets = NutritionTargets & { plan?: TargetsPlan }

// --- rate and goal --------------------------------------------------------------

/** Daily energy surplus (or deficit, negative) that a weekly rate of weight change needs. */
export function rateToKcalPerDay(rateKgPerWeek: number): number {
  return (rateKgPerWeek * KCAL_PER_KG_BODY_WEIGHT) / 7
}

/** Weekly weight change a daily energy surplus (or deficit) produces, kg. */
export function kcalPerDayToRate(kcalPerDay: number): number {
  return (kcalPerDay * 7) / KCAL_PER_KG_BODY_WEIGHT
}

/** Rates closer to zero than this are maintenance. */
const MAINTAIN_BAND = 0.025

export function goalKind(rateKgPerWeek: number): GoalKind {
  if (rateKgPerWeek < -MAINTAIN_BAND) return 'cut'
  if (rateKgPerWeek > MAINTAIN_BAND) return 'gain'
  return 'maintain'
}

/** The shared `NutritionGoal` that best names a rate: a gain of up to 0.3 kg a week is a lean bulk. */
export function storedGoal(rateKgPerWeek: number): NutritionGoal {
  const kind = goalKind(rateKgPerWeek)
  if (kind === 'cut') return 'cut'
  if (kind === 'maintain') return 'maintain'
  return rateKgPerWeek <= 0.3 ? 'lean_bulk' : 'bulk'
}

/** Slider limits and the starting rate for each goal, as magnitudes in kg per week. */
export const RATE_LIMITS: Record<Exclude<GoalKind, 'maintain'>, { min: number; max: number; initial: number }> = {
  cut: { min: 0.1, max: 1, initial: 0.5 },
  gain: { min: 0.05, max: 0.5, initial: 0.25 },
}

/** The signed rate for a goal and a magnitude. Maintain is always 0. */
export function signedRate(kind: GoalKind, magnitudeKgPerWeek: number): number {
  if (kind === 'maintain') return 0
  const limits = RATE_LIMITS[kind]
  const magnitude = clamp(Math.abs(magnitudeKgPerWeek), limits.min, limits.max)
  return kind === 'cut' ? -magnitude : magnitude
}

// --- targets from a plan ----------------------------------------------------------

export const PROTEIN_G_PER_KG_LIMITS = { min: 1.2, max: 3, step: 0.1 } as const
export const FAT_SHARE_LIMITS = { min: 0.15, max: 0.45, step: 0.01 } as const
export const DEFAULT_FAT_SHARE = 0.25

export interface PlanInput {
  /** Maintenance energy, kcal per day. */
  tdeeKcal: number
  weightKg: number
  rateKgPerWeek: number
  proteinGPerKg: number
  fatShare: number
}

/**
 * Daily targets for a plan. Energy is maintenance plus what the weekly rate
 * needs; the macro split, fibre and water come from the shared
 * `macroTargets()` so rounding and floors are the same everywhere.
 */
export function planTargets(input: PlanInput): MacroTargets {
  return macroTargets({
    tdeeKcal: Math.max(0, input.tdeeKcal + rateToKcalPerDay(input.rateKgPerWeek)),
    weightKg: input.weightKg,
    goal: 'maintain',
    proteinGPerKg: input.proteinGPerKg,
    fatShare: input.fatShare,
  })
}

/** Share of energy each macro of a set provides, 0-1 each, measured against the set's own energy target. */
export function energyShares(set: MacroSet): { protein: number; carbs: number; fat: number } {
  if (!(set.kcal > 0)) return { protein: 0, carbs: 0, fat: 0 }
  return {
    protein: (set.proteinG * KCAL_PER_G_PROTEIN) / set.kcal,
    carbs: (set.carbsG * KCAL_PER_G_CARBS) / set.kcal,
    fat: (set.fatG * KCAL_PER_G_FAT) / set.kcal,
  }
}

/** Default protein level for a rate, grams per kg: higher in a deficit. */
export function defaultProteinGPerKg(rateKgPerWeek: number): number {
  return GOAL_PROTEIN_G_PER_KG[storedGoal(rateKgPerWeek)]
}

const GOAL_DEFAULT_RATE: Record<NutritionGoal, number> = {
  cut: -0.5,
  recomp: -0.25,
  maintain: 0,
  lean_bulk: 0.25,
  bulk: 0.5,
}

/**
 * The plan behind a stored row. Rows saved by the targets screen carry it;
 * for any other row it is inferred from the numbers: the rate from the gap
 * between the target and the maintenance it was derived from, protein per kg
 * from the body weight given, fat share from the fat target.
 */
export function planOf(targets: FuelTargets, weightKg: number | undefined): TargetsPlan {
  if (targets.plan) return targets.plan
  const rate =
    targets.tdeeKcal !== undefined
      ? kcalPerDayToRate(targets.kcal - targets.tdeeKcal)
      : GOAL_DEFAULT_RATE[targets.goal ?? 'maintain']
  const weight = weightKg !== undefined && weightKg > 0 ? weightKg : undefined
  return {
    rateKgPerWeek: clamp(round(rate / 0.05) * 0.05, -RATE_LIMITS.cut.max, RATE_LIMITS.gain.max),
    proteinGPerKg: weight
      ? clamp(round(targets.proteinG / weight, 1), PROTEIN_G_PER_KG_LIMITS.min, PROTEIN_G_PER_KG_LIMITS.max)
      : defaultProteinGPerKg(rate),
    fatShare:
      targets.kcal > 0
        ? clamp(round((targets.fatG * KCAL_PER_G_FAT) / targets.kcal, 2), FAT_SHARE_LIMITS.min, FAT_SHARE_LIMITS.max)
        : DEFAULT_FAT_SHARE,
    weightKg: weight ?? 0,
    tdeeSource: 'manual',
  }
}

// --- training and rest days -------------------------------------------------------

export const SPLIT_DIFFERENCE_LIMITS = { min: 100, max: 800, step: 50, initial: 300 } as const

export type DayType = 'training' | 'rest'

export interface DayTypeTargets {
  training: MacroSet
  rest: MacroSet
}

function uniqueWeekdays(weekdays: readonly number[]): number[] {
  return [...new Set(weekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b)
}

/**
 * Training-day and rest-day targets around a base day. Training days get
 * `differenceKcal` more than rest days, shared out so the weekly total stays
 * what seven base days would be. The difference is carbohydrate; protein and
 * fat are the same on both. With no training days, or seven, there is nothing
 * to contrast and both are the base.
 */
export function splitTargets(base: MacroSet, split: DaySplit): DayTypeTargets {
  const days = uniqueWeekdays(split.trainingWeekdays).length
  if (days === 0 || days === 7 || !(split.differenceKcal > 0)) return { training: { ...base }, rest: { ...base } }
  // Rest days cannot give up more carbohydrate than the base has.
  const maxBelow = base.carbsG * KCAL_PER_G_CARBS
  const below = Math.min((split.differenceKcal * days) / 7, maxBelow)
  const above = (below * (7 - days)) / days
  return {
    training: {
      ...base,
      kcal: Math.round((base.kcal + above) / 10) * 10,
      carbsG: Math.round(base.carbsG + above / KCAL_PER_G_CARBS),
    },
    rest: {
      ...base,
      kcal: Math.round((base.kcal - below) / 10) * 10,
      carbsG: Math.round(base.carbsG - below / KCAL_PER_G_CARBS),
    },
  }
}

/**
 * Whether a day is a training day under a split: a planned training weekday,
 * or any day with a logged workout. `undefined` when there is no split.
 */
export function dayTypeOf(day: Day, split: DaySplit | undefined, workoutDays: ReadonlySet<Day>): DayType | undefined {
  if (!split) return undefined
  return workoutDays.has(day) || split.trainingWeekdays.includes(weekday(day)) ? 'training' : 'rest'
}

/** The targets of one particular day: the stored row, adjusted for the kind of day when the plan has a split. */
export interface DayTargets extends MacroSet {
  fiberG?: number
  waterMl?: number
  /** Set when training and rest days differ. */
  dayType?: DayType
  /** The stored row these came from. */
  row: FuelTargets
}

export function dayTargets(
  row: FuelTargets | null | undefined,
  day: Day,
  workoutDays: ReadonlySet<Day> = new Set(),
): DayTargets | undefined {
  if (!row) return undefined
  const base: MacroSet = { kcal: row.kcal, proteinG: row.proteinG, carbsG: row.carbsG, fatG: row.fatG }
  const type = dayTypeOf(day, row.plan?.split, workoutDays)
  const set = type && row.plan?.split ? splitTargets(base, row.plan.split)[type] : base
  const out: DayTargets = { ...set, row }
  if (row.fiberG !== undefined) out.fiberG = row.fiberG
  if (row.waterMl !== undefined) out.waterMl = row.waterMl
  if (type) out.dayType = type
  return out
}

/** The row in force on a day, from a history sorted newest first: the latest that starts on or before it. */
export function targetsOn<T extends Pick<NutritionTargets, 'effectiveFrom'>>(history: readonly T[], day: Day): T | undefined {
  return history.find((row) => row.effectiveFrom <= day)
}

const WEEKDAY_PRESETS: Record<number, number[]> = {
  1: [1],
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 5, 6],
  6: [1, 2, 3, 4, 5, 6],
  7: [0, 1, 2, 3, 4, 5, 6],
}

/**
 * Training weekdays to start a split with: the weekdays trained on most often
 * in the workout days given (recent history), or an even spread when there is
 * no history. `perWeek` is how many days a week the owner aims to train.
 */
export function suggestTrainingWeekdays(workoutDays: readonly Day[], perWeek: number): number[] {
  const wanted = clamp(Math.round(perWeek) || 3, 1, 7)
  const counts = new Map<number, number>()
  for (const day of new Set(workoutDays)) counts.set(weekday(day), (counts.get(weekday(day)) ?? 0) + 1)
  if (counts.size === 0) return [...(WEEKDAY_PRESETS[wanted] as number[])]
  // Monday first, so ties resolve towards the start of the week.
  const order = (d: number): number => (d + 6) % 7
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1] || order(a[0]) - order(b[0])).map(([d]) => d)
  return uniqueWeekdays(ranked.slice(0, Math.max(wanted, 1)))
}

/** Share of body weight a rate changes per week, 0-1. Above about 1% a week a cut starts to cost muscle. */
export function rateShareOfBodyWeight(rateKgPerWeek: number, weightKg: number): number {
  return weightKg > 0 ? Math.abs(rateKgPerWeek) / weightKg : 0
}
