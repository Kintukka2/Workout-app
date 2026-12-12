/**
 * Warm-up set generator: a short ramp of lighter sets leading to the working
 * weight, with fewer reps as the load climbs so the ramp prepares without
 * tiring.
 */
import { roundToStep } from './units'

export interface WarmupSet {
  weightKg: number
  reps: number
  /** Share of the working weight, 0-1. */
  percent: number
}

export interface WarmupOptions {
  /** Weight of the empty bar, the lightest possible load. Use 0 for dumbbells, machines and cables. Default 20. */
  barKg?: number
  /** Loads are rounded to this step. Default 2.5. */
  incrementKg?: number
  /** How many warm-up sets to aim for (1-5). Default: chosen from how heavy the work is relative to the bar. */
  count?: number
}

/** Ramps by number of sets: share of the working weight and reps for each step. */
const RAMPS: Record<number, readonly { percent: number; reps: number }[]> = {
  1: [{ percent: 0.6, reps: 5 }],
  2: [
    { percent: 0.5, reps: 5 },
    { percent: 0.75, reps: 3 },
  ],
  3: [
    { percent: 0.5, reps: 5 },
    { percent: 0.7, reps: 3 },
    { percent: 0.85, reps: 2 },
  ],
  4: [
    { percent: 0.3, reps: 10 },
    { percent: 0.5, reps: 5 },
    { percent: 0.7, reps: 3 },
    { percent: 0.85, reps: 2 },
  ],
  5: [
    { percent: 0.3, reps: 10 },
    { percent: 0.45, reps: 5 },
    { percent: 0.6, reps: 4 },
    { percent: 0.75, reps: 3 },
    { percent: 0.875, reps: 1 },
  ],
}

function defaultCount(workWeightKg: number, barKg: number): number {
  if (barKg <= 0) return 2
  const ratio = workWeightKg / barKg
  if (ratio < 1.5) return 1
  if (ratio < 2.5) return 2
  if (ratio < 4) return 3
  return 4
}

/**
 * Warm-up sets for a working weight, lightest first.
 *
 * Loads are rounded to `incrementKg`, never go below the bar, always rise, and
 * stay at least one increment under the working weight; steps that would break
 * those rules are dropped, so light working weights get fewer sets (or none).
 *
 * @example generateWarmupSets(100) // 30x10, 50x5, 70x3, 85x2
 */
export function generateWarmupSets(workWeightKg: number, options: WarmupOptions = {}): WarmupSet[] {
  const barKg = Math.max(0, options.barKg ?? 20)
  const incrementKg = options.incrementKg !== undefined && options.incrementKg > 0 ? options.incrementKg : 2.5
  if (!(workWeightKg > 0) || workWeightKg <= barKg) return []

  const count = Math.min(5, Math.max(1, Math.round(options.count ?? defaultCount(workWeightKg, barKg))))
  const ramp = RAMPS[count] as readonly { percent: number; reps: number }[]
  const ceiling = workWeightKg - incrementKg + 1e-9

  const out: WarmupSet[] = []
  let previous = -Infinity
  for (const step of ramp) {
    const weightKg = Math.max(barKg, roundToStep(workWeightKg * step.percent, incrementKg))
    if (!(weightKg > 0) || weightKg <= previous || weightKg > ceiling) continue
    out.push({ weightKg, reps: step.reps, percent: weightKg / workWeightKg })
    previous = weightKg
  }
  return out
}
