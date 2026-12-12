/**
 * Estimated one-rep max (e1RM) and rep-max tables.
 *
 * Three estimators:
 * - Epley:   `w * (1 + reps / 30)`
 * - Brzycki: `w * 36 / (37 - reps)`
 * - RPE-adjusted: divides the weight by the share of 1RM that the reps at that
 *   effort represent, from the widely used RPE chart (5 reps at RPE 8 is about
 *   81% of 1RM). Use it when the set was not taken to failure.
 *
 * All estimates get less reliable as reps climb; `E1RM_MAX_REPS` (12) is the
 * cut-off used for records and charts.
 */

export type E1rmFormula = 'epley' | 'brzycki'

/** Sets with more reps than this are not used for e1RM records or charts. */
export const E1RM_MAX_REPS = 12

/** Epley estimate. A single is its own max. */
export function epley1RM(weightKg: number, reps: number): number {
  if (!(weightKg > 0) || !(reps > 0)) return 0
  if (reps === 1) return weightKg
  return weightKg * (1 + reps / 30)
}

/** Brzycki estimate. Falls back to Epley at 30 reps and above, where the formula breaks down. */
export function brzycki1RM(weightKg: number, reps: number): number {
  if (!(weightKg > 0) || !(reps > 0)) return 0
  if (reps >= 30) return epley1RM(weightKg, reps)
  return (weightKg * 36) / (37 - reps)
}

/** Reps in reserve implied by an RPE: RPE 8 leaves 2. */
export function rpeToRir(rpe: number): number {
  return Math.max(0, 10 - rpe)
}

/**
 * Share of 1RM by "reps to failure" (reps performed plus reps in reserve), in
 * half-rep steps from 1 to 16. Index 0 is 1.0 reps, index 1 is 1.5 reps, ...
 */
const RPE_CHART = [
  100, 97.8, 95.5, 93.9, 92.2, 90.7, 89.2, 87.8, 86.3, 85, 83.7, 82.4, 81.1, 79.9, 78.6, 77.4, 76.2, 75.1, 73.9,
  72.3, 70.7, 69.4, 68, 66.7, 65.3, 64, 62.6, 61.3, 59.9, 58.6, 57.4,
] as const

/** Reps to failure at the last chart entry. */
const RPE_CHART_END = 1 + (RPE_CHART.length - 1) / 2

/**
 * Fraction of 1RM (0-1) that `reps` at `rpe` represents, from the RPE chart.
 * `rpePercent(5, 8)` is 0.811. Past the end of the chart (more than 16 reps to
 * failure) it continues along an Epley-shaped curve joined to the last entry,
 * so the result always falls as reps rise.
 */
export function rpePercent(reps: number, rpe = 10): number {
  if (!(reps > 0)) return 0
  const toFailure = reps + rpeToRir(Math.min(10, rpe))
  const position = (toFailure - 1) * 2
  if (position <= 0) return 1
  if (position >= RPE_CHART.length - 1) {
    const last = (RPE_CHART[RPE_CHART.length - 1] as number) / 100
    return (last * (1 + RPE_CHART_END / 30)) / (1 + toFailure / 30)
  }
  const lower = Math.floor(position)
  const fraction = position - lower
  const a = RPE_CHART[lower] as number
  const b = RPE_CHART[Math.min(lower + 1, RPE_CHART.length - 1)] as number
  return (a + (b - a) * fraction) / 100
}

export interface E1rmOptions {
  /** Default `epley`. */
  formula?: E1rmFormula
  /** Effort of the set, RPE 6-10. When given (and below 10) the RPE chart is used instead of the formula. */
  rpe?: number
}

/**
 * Estimated 1RM of a set, kg. Returns 0 for an empty set.
 *
 * @example estimate1RM(100, 5)             // 116.7 (Epley)
 * @example estimate1RM(100, 5, { rpe: 8 }) // 123.3 (two reps in reserve)
 */
export function estimate1RM(weightKg: number, reps: number, options: E1rmOptions = {}): number {
  if (!(weightKg > 0) || !(reps > 0)) return 0
  const { formula = 'epley', rpe } = options
  if (rpe !== undefined && rpe < 10 && rpe >= 1) return weightKg / rpePercent(reps, rpe)
  return formula === 'brzycki' ? brzycki1RM(weightKg, reps) : epley1RM(weightKg, reps)
}

/** Fraction of 1RM (0-1) a formula predicts for an all-out set of `reps`. */
export function percentOf1RM(reps: number, formula: E1rmFormula = 'epley'): number {
  if (!(reps > 0)) return 0
  if (reps === 1) return 1
  if (formula === 'brzycki' && reps < 30) return (37 - reps) / 36
  return 1 / (1 + reps / 30)
}

/**
 * Weight predicted for `reps` given a 1RM, kg. With `rpe` it is the weight
 * that should feel like that effort rather than an all-out set.
 */
export function weightForReps(oneRmKg: number, reps: number, options: E1rmOptions = {}): number {
  if (!(oneRmKg > 0) || !(reps > 0)) return 0
  const { formula = 'epley', rpe } = options
  if (rpe !== undefined && rpe < 10 && rpe >= 1) return oneRmKg * rpePercent(reps, rpe)
  return oneRmKg * percentOf1RM(reps, formula)
}

export interface RepMaxRow {
  reps: number
  weightKg: number
  /** Share of 1RM, 0-100. */
  percent: number
}

/**
 * Predicted best weight for 1 to `maxReps` reps from a 1RM.
 * Weights are unrounded; round for display or loading as needed.
 */
export function repMaxTable(
  oneRmKg: number,
  options: { formula?: E1rmFormula; maxReps?: number } = {},
): RepMaxRow[] {
  const { formula = 'epley', maxReps = E1RM_MAX_REPS } = options
  const rows: RepMaxRow[] = []
  for (let reps = 1; reps <= maxReps; reps++) {
    const fraction = percentOf1RM(reps, formula)
    rows.push({ reps, weightKg: oneRmKg * fraction, percent: fraction * 100 })
  }
  return rows
}

/** The minimum a set needs for e1RM maths. */
export interface LiftedSet {
  weightKg?: number
  reps?: number
  rpe?: number
}

export interface BestE1rm {
  e1rmKg: number
  weightKg: number
  reps: number
  /** Index of the set in the input array. */
  index: number
}

/**
 * The set with the highest estimated 1RM. Sets above `E1RM_MAX_REPS` reps are
 * ignored. RPE is not used unless `useRpe` is set, so that records compare like
 * with like.
 */
export function bestE1RM(
  sets: readonly LiftedSet[],
  options: { formula?: E1rmFormula; useRpe?: boolean } = {},
): BestE1rm | undefined {
  let best: BestE1rm | undefined
  sets.forEach((set, index) => {
    const weightKg = set.weightKg ?? 0
    const reps = set.reps ?? 0
    if (!(weightKg > 0) || !(reps > 0) || reps > E1RM_MAX_REPS) return
    const e1rmKg = estimate1RM(weightKg, reps, {
      formula: options.formula,
      rpe: options.useRpe ? set.rpe : undefined,
    })
    if (!best || e1rmKg > best.e1rmKg) best = { e1rmKg, weightKg, reps, index }
  })
  return best
}

/**
 * Rep maxes actually achieved: for each rep count from 1 to `maxReps`, the
 * heaviest weight lifted for at least that many reps. Rep counts never reached
 * are absent.
 */
export function achievedRepMaxes(sets: readonly LiftedSet[], maxReps = E1RM_MAX_REPS): Map<number, number> {
  const out = new Map<number, number>()
  for (const set of sets) {
    const weightKg = set.weightKg ?? 0
    const reps = set.reps ?? 0
    if (!(weightKg > 0) || !(reps > 0)) continue
    for (let n = 1; n <= Math.min(reps, maxReps); n++) {
      if (weightKg > (out.get(n) ?? 0)) out.set(n, weightKg)
    }
  }
  return out
}
