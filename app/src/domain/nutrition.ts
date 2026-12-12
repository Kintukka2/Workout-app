/**
 * Nutrition maths: resting energy (Mifflin-St Jeor, or Katch-McArdle when lean
 * mass is known), TDEE from an activity level, macro targets by goal, and an
 * adaptive TDEE worked out from logged intake and the weight trend.
 *
 * Energy is kcal, mass is kg or grams as named. Results are unrounded unless
 * stated; round for display.
 */
import type { ActivityLevel, Day, Macros, NutritionGoal, Sex } from '@/data/types'
import { diffDays } from './dates'
import { linearRegression } from './trend'
import { clamp } from './units'

export const KCAL_PER_G_PROTEIN = 4
export const KCAL_PER_G_CARBS = 4

/** Water per kg of body weight that the default goal is built on, ml. */
export const WATER_ML_PER_KG = 35

/**
 * The water goal for a day when no target sets one: 35 ml per kg of body
 * weight, rounded to 50 ml, or 2.5 litres when the weight is not known.
 * Today and Fuel both use this, so they show the same goal.
 */
export function defaultWaterGoalMl(weightKg: number | null | undefined): number {
  return weightKg != null && weightKg > 0 ? Math.round((weightKg * WATER_ML_PER_KG) / 50) * 50 : 2500
}
export const KCAL_PER_G_FAT = 9
/** Energy in a kilogram of body-weight change, the usual planning figure. */
export const KCAL_PER_KG_BODY_WEIGHT = 7700

/** Mifflin-St Jeor resting energy, kcal per day. */
export function bmrMifflinStJeor(input: { sex: Sex; weightKg: number; heightCm: number; ageYears: number }): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.ageYears
  return input.sex === 'male' ? base + 5 : base - 161
}

/** Katch-McArdle resting energy from lean body mass, kcal per day. */
export function bmrKatchMcArdle(leanMassKg: number): number {
  return 370 + 21.6 * leanMassKg
}

export interface BmrInput {
  sex?: Sex
  weightKg?: number
  heightCm?: number
  ageYears?: number
  /** From a body scan, when there is one. Makes the estimate use Katch-McArdle. */
  leanMassKg?: number
}

export interface BmrEstimate {
  kcal: number
  method: 'katch_mcardle' | 'mifflin_st_jeor'
}

/**
 * Best available resting-energy estimate: Katch-McArdle when lean mass is
 * known, otherwise Mifflin-St Jeor. `undefined` when there is not enough
 * information for either.
 */
export function estimateBmr(input: BmrInput): BmrEstimate | undefined {
  if (input.leanMassKg !== undefined && input.leanMassKg > 0) {
    return { kcal: bmrKatchMcArdle(input.leanMassKg), method: 'katch_mcardle' }
  }
  const { sex, weightKg, heightCm, ageYears } = input
  if (sex === undefined || !weightKg || !heightCm || ageYears === undefined) return undefined
  return { kcal: bmrMifflinStJeor({ sex, weightKg, heightCm, ageYears }), method: 'mifflin_st_jeor' }
}

/** Multipliers that turn resting energy into total daily energy expenditure. */
export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
}

/** Total daily energy expenditure from resting energy and an activity level, kcal. */
export function tdeeFromBmr(bmrKcal: number, activity: ActivityLevel = 'moderate'): number {
  return bmrKcal * ACTIVITY_FACTORS[activity]
}

/** Energy adjustment per goal, as a fraction of TDEE. */
export const GOAL_ENERGY_ADJUSTMENT: Record<NutritionGoal, number> = {
  cut: -0.2,
  recomp: -0.1,
  maintain: 0,
  lean_bulk: 0.1,
  bulk: 0.18,
}

/** Protein per kg of body weight per goal, grams. */
export const GOAL_PROTEIN_G_PER_KG: Record<NutritionGoal, number> = {
  cut: 2.2,
  recomp: 2.2,
  maintain: 1.8,
  lean_bulk: 2,
  bulk: 1.8,
}

export interface MacroTargetInput {
  tdeeKcal: number
  weightKg: number
  goal: NutritionGoal
  /** Override the goal's protein level, grams per kg of body weight. */
  proteinGPerKg?: number
  /** Share of energy from fat, 0-1. Default 0.25. Never lets fat fall under 0.6 g per kg. */
  fatShare?: number
}

export interface MacroTargets {
  kcal: number
  proteinG: number
  carbsG: number
  fatG: number
  fiberG: number
  waterMl: number
}

/**
 * Daily targets for a goal. Energy is TDEE adjusted for the goal; protein is
 * set per kg of body weight; fat takes a quarter of energy (with a floor); the
 * remainder is carbohydrate. Fibre is 14 g per 1000 kcal and water 35 ml per
 * kg. All values are rounded: kcal to 10, grams to 1, water to 50 ml.
 */
export function macroTargets(input: MacroTargetInput): MacroTargets {
  const kcal = Math.max(0, input.tdeeKcal * (1 + GOAL_ENERGY_ADJUSTMENT[input.goal]))
  const proteinG = (input.proteinGPerKg ?? GOAL_PROTEIN_G_PER_KG[input.goal]) * input.weightKg
  const fatShare = clamp(input.fatShare ?? 0.25, 0.1, 0.6)
  const fatG = Math.max((kcal * fatShare) / KCAL_PER_G_FAT, 0.6 * input.weightKg)
  const carbsG = Math.max(0, (kcal - proteinG * KCAL_PER_G_PROTEIN - fatG * KCAL_PER_G_FAT) / KCAL_PER_G_CARBS)
  return {
    kcal: Math.round(kcal / 10) * 10,
    proteinG: Math.round(proteinG),
    carbsG: Math.round(carbsG),
    fatG: Math.round(fatG),
    fiberG: Math.round((kcal / 1000) * 14),
    waterMl: Math.round((input.weightKg * 35) / 50) * 50,
  }
}

/** Energy of a set of macros from the 4-4-9 factors, kcal. */
export function macrosToKcal(macros: Pick<Macros, 'proteinG' | 'carbsG' | 'fatG'>): number {
  return (
    macros.proteinG * KCAL_PER_G_PROTEIN + macros.carbsG * KCAL_PER_G_CARBS + macros.fatG * KCAL_PER_G_FAT
  )
}

export function emptyMacros(): Macros {
  return { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 }
}

const OPTIONAL_MACROS = ['fiberG', 'sugarG', 'saturatedFatG', 'saltG'] as const

/** Sum of several macro sets. Optional nutrients appear in the total only if at least one input has them. */
export function sumMacros(items: readonly Macros[]): Macros {
  const total = emptyMacros()
  for (const item of items) {
    total.kcal += item.kcal
    total.proteinG += item.proteinG
    total.carbsG += item.carbsG
    total.fatG += item.fatG
    for (const key of OPTIONAL_MACROS) {
      const value = item[key]
      if (value !== undefined) total[key] = (total[key] ?? 0) + value
    }
  }
  return total
}

/** Macros multiplied by a factor. */
export function scaleMacros(macros: Macros, factor: number): Macros {
  const out: Macros = {
    kcal: macros.kcal * factor,
    proteinG: macros.proteinG * factor,
    carbsG: macros.carbsG * factor,
    fatG: macros.fatG * factor,
  }
  for (const key of OPTIONAL_MACROS) {
    const value = macros[key]
    if (value !== undefined) out[key] = value * factor
  }
  return out
}

/** What an amount of a food contains, given its per-100 g (or per-100 ml) values. */
export function macrosForAmount(per100: Macros, amountG: number): Macros {
  return scaleMacros(per100, amountG / 100)
}

/** Share of energy from each macro, 0-1 each. Zeros when there is no energy. */
export function macroSplit(macros: Pick<Macros, 'proteinG' | 'carbsG' | 'fatG'>): {
  protein: number
  carbs: number
  fat: number
} {
  const total = macrosToKcal(macros)
  if (!(total > 0)) return { protein: 0, carbs: 0, fat: 0 }
  return {
    protein: (macros.proteinG * KCAL_PER_G_PROTEIN) / total,
    carbs: (macros.carbsG * KCAL_PER_G_CARBS) / total,
    fat: (macros.fatG * KCAL_PER_G_FAT) / total,
  }
}

/** One day of the energy-balance record. Either field may be missing. */
export interface EnergyDay {
  day: Day
  intakeKcal?: number
  weightKg?: number
}

export interface AdaptiveTdeeOptions {
  /** Days of intake needed inside the window. Default 10. */
  minIntakeDays?: number
  /** Weigh-ins needed inside the window. Default 5. */
  minWeighIns?: number
  /** Days the weigh-ins must span. Default 10. */
  minSpanDays?: number
}

export interface AdaptiveTdee {
  /** Estimated maintenance energy, kcal per day. */
  tdeeKcal: number
  /** Mean logged intake over the window, kcal per day. */
  averageIntakeKcal: number
  /** Trend of body weight over the window; negative when losing. */
  weightChangeKgPerWeek: number
  intakeDays: number
  weighIns: number
  /** Days from the first to the last weigh-in. */
  spanDays: number
  /** `high` from 21 logged days and 10 weigh-ins over 3 weeks; `medium` from 14, 7 and 2 weeks. */
  confidence: 'low' | 'medium' | 'high'
}

/**
 * Maintenance energy from what was eaten and how weight moved:
 *
 *   TDEE = average intake - (weight change per day x 7700 kcal/kg)
 *
 * The weight change is the slope of a least-squares line through the
 * weigh-ins, which shrugs off day-to-day water swings. Returns `undefined`
 * until there is enough data (by default 10 logged days and 5 weigh-ins
 * spanning 10 days). Pass the window you want judged, for example the last 28
 * days; days with no intake logged are skipped rather than counted as zero.
 */
export function adaptiveTdee(days: readonly EnergyDay[], options: AdaptiveTdeeOptions = {}): AdaptiveTdee | undefined {
  const { minIntakeDays = 10, minWeighIns = 5, minSpanDays = 10 } = options
  const intake = days.filter((d) => d.intakeKcal !== undefined && d.intakeKcal > 0)
  const weights = days
    .filter((d) => d.weightKg !== undefined && d.weightKg > 0)
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
  if (intake.length < minIntakeDays || weights.length < minWeighIns) return undefined

  const first = (weights[0] as EnergyDay).day
  const spanDays = diffDays(first, (weights[weights.length - 1] as EnergyDay).day)
  if (spanDays < minSpanDays) return undefined

  const fit = linearRegression(weights.map((d) => ({ x: diffDays(first, d.day), y: d.weightKg as number })))
  if (!fit) return undefined
  const averageIntakeKcal = intake.reduce((sum, d) => sum + (d.intakeKcal as number), 0) / intake.length
  const tdeeKcal = averageIntakeKcal - fit.slope * KCAL_PER_KG_BODY_WEIGHT

  const confidence: AdaptiveTdee['confidence'] =
    intake.length >= 21 && weights.length >= 10 && spanDays >= 21
      ? 'high'
      : intake.length >= 14 && weights.length >= 7 && spanDays >= 14
        ? 'medium'
        : 'low'

  return {
    tdeeKcal,
    averageIntakeKcal,
    weightChangeKgPerWeek: fit.slope * 7,
    intakeDays: intake.length,
    weighIns: weights.length,
    spanDays,
    confidence,
  }
}

/** Fraction of a target reached, 0 upward (1 is exactly on target). 0 when there is no target. */
export function targetProgress(value: number, target: number | undefined): number {
  return target !== undefined && target > 0 ? value / target : 0
}
