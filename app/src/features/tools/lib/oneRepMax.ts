/**
 * One-rep-max estimators for the 1RM calculator.
 *
 * The app itself uses Epley or Brzycki (`@/domain/e1rm`, chosen in Settings)
 * for records and charts. The calculator shows those two beside five other
 * published formulas, because their spread is the honest answer to "what is
 * my max": the estimates agree at low reps and drift apart as reps climb.
 *
 * Every formula is written as a factor on the weight lifted, `1RM = w x f(reps)`,
 * and a single is always its own max, whatever the formula says about it.
 */
import { brzycki1RM, epley1RM } from '@/domain/e1rm'

export type OneRmFormulaId = 'epley' | 'brzycki' | 'lombardi' | 'oconner' | 'lander' | 'mayhew' | 'wathan'

export interface OneRmFormula {
  id: OneRmFormulaId
  name: string
  /** The formula as it is usually written, for the info line. */
  expression: string
  /** `1RM / weight` for a set of `reps` to failure. `reps` may be fractional. */
  factor: (reps: number) => number
}

/** Above this the formulas are extrapolating and some break down (Brzycki and Lander divide by zero near 37 reps). */
export const MAX_FORMULA_REPS = 30

export const ONE_RM_FORMULAS: readonly OneRmFormula[] = [
  { id: 'epley', name: 'Epley', expression: 'w × (1 + r ÷ 30)', factor: (r) => epley1RM(1, r) },
  { id: 'brzycki', name: 'Brzycki', expression: 'w × 36 ÷ (37 − r)', factor: (r) => brzycki1RM(1, r) },
  { id: 'lombardi', name: 'Lombardi', expression: 'w × r^0.10', factor: (r) => r ** 0.1 },
  { id: 'oconner', name: "O'Conner", expression: 'w × (1 + r ÷ 40)', factor: (r) => 1 + r / 40 },
  { id: 'lander', name: 'Lander', expression: '100 w ÷ (101.3 − 2.67 r)', factor: (r) => 100 / (101.3 - 2.67123 * r) },
  { id: 'mayhew', name: 'Mayhew', expression: '100 w ÷ (52.2 + 41.9 e^(−0.055 r))', factor: (r) => 100 / (52.2 + 41.9 * Math.exp(-0.055 * r)) },
  { id: 'wathan', name: 'Wathan', expression: '100 w ÷ (48.8 + 53.8 e^(−0.075 r))', factor: (r) => 100 / (48.8 + 53.8 * Math.exp(-0.075 * r)) },
]

export function getFormula(id: OneRmFormulaId): OneRmFormula {
  return ONE_RM_FORMULAS.find((formula) => formula.id === id) ?? (ONE_RM_FORMULAS[0] as OneRmFormula)
}

function clampReps(reps: number): number {
  return Math.min(MAX_FORMULA_REPS, Math.max(1, reps))
}

/**
 * `1RM / weight` for a set of `reps` to failure. Exactly 1 for a single, and
 * never below 1: a few formulas dip under it between one and two reps, where
 * they were never meant to be read.
 */
export function oneRmFactor(formula: OneRmFormula, reps: number): number {
  if (!(reps > 1)) return 1
  return Math.max(1, formula.factor(clampReps(reps)))
}

/** Estimated 1RM for a weight lifted for `reps` to failure. 0 for an empty set. */
export function estimateWith(formula: OneRmFormula, weight: number, reps: number): number {
  if (!(weight > 0) || !(reps > 0)) return 0
  return weight * oneRmFactor(formula, reps)
}

/**
 * Reps to failure that a set stands for when it was stopped short: reps done
 * plus reps in reserve. RPE 8 leaves two in the tank, so 5 reps at RPE 8
 * counts as a 7-rep max. RPE 10 (or none) is the reps as done.
 */
export function repsToFailure(reps: number, rpe?: number): number {
  if (rpe === undefined || !(rpe < 10)) return reps
  return reps + Math.max(0, 10 - Math.max(1, rpe))
}

export interface FormulaEstimate {
  id: OneRmFormulaId
  name: string
  value: number
}

/** Every formula's estimate, in the listed order. */
export function estimateAll(weight: number, reps: number): FormulaEstimate[] {
  return ONE_RM_FORMULAS.map((formula) => ({ id: formula.id, name: formula.name, value: estimateWith(formula, weight, reps) }))
}

export interface EstimateSpread {
  min: number
  max: number
  mean: number
}

/** Lowest, highest and mean of a set of estimates. `undefined` when there are none above zero. */
export function spreadOf(estimates: readonly { value: number }[]): EstimateSpread | undefined {
  const values = estimates.map((estimate) => estimate.value).filter((value) => value > 0)
  if (values.length === 0) return undefined
  return {
    min: Math.min(...values),
    max: Math.max(...values),
    mean: values.reduce((sum, value) => sum + value, 0) / values.length,
  }
}

/**
 * Reps to failure a formula predicts at a share of 1RM (0 to 1): the inverse
 * of its factor, found by bisection so that it holds for every formula.
 * 1 at 100% and above; capped at `MAX_FORMULA_REPS`.
 */
export function repsAtPercent(formula: OneRmFormula, fraction: number): number {
  if (!(fraction < 1)) return 1
  if (!(fraction > 0)) return MAX_FORMULA_REPS
  const target = 1 / fraction
  if (oneRmFactor(formula, MAX_FORMULA_REPS) <= target) return MAX_FORMULA_REPS
  let low = 1
  let high = MAX_FORMULA_REPS
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2
    if (oneRmFactor(formula, mid) < target) low = mid
    else high = mid
  }
  return (low + high) / 2
}

export interface PercentRow {
  /** Share of 1RM, 0 to 100. */
  percent: number
  weight: number
  /** Reps to failure the formula predicts at that share, rounded down: the reps you should get. */
  reps: number
}

export const DEFAULT_PERCENTS = [100, 95, 90, 85, 80, 75, 70, 65, 60, 55, 50] as const

/** Weight and expected reps at each share of a 1RM. Weights are unrounded. */
export function percentTable(oneRm: number, formula: OneRmFormula, percents: readonly number[] = DEFAULT_PERCENTS): PercentRow[] {
  return percents.map((percent) => ({
    percent,
    weight: (oneRm * percent) / 100,
    // A hair of tolerance so that a share sitting exactly on a rep count is not rounded down past it.
    reps: Math.max(1, Math.floor(repsAtPercent(formula, percent / 100) + 1e-6)),
  }))
}

export interface RepMaxRow {
  reps: number
  /** Share of 1RM, 0 to 100. */
  percent: number
  weight: number
}

/** Predicted best weight for 1 to `maxReps` reps from a 1RM. Weights are unrounded. */
export function repMaxTable(oneRm: number, formula: OneRmFormula, maxReps = 12): RepMaxRow[] {
  const rows: RepMaxRow[] = []
  for (let reps = 1; reps <= maxReps; reps++) {
    const fraction = 1 / oneRmFactor(formula, reps)
    rows.push({ reps, percent: fraction * 100, weight: oneRm * fraction })
  }
  return rows
}
