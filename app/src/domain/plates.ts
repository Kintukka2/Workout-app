/**
 * Plate calculator: which plates go on each side of the bar for a target
 * weight, given the bar and the plates actually available.
 *
 * Works for kg and lb inventories alike. Weights are in kg throughout (a 45 lb
 * plate is 20.41 kg); `defaultPlates('lb')` and `defaultBars('lb')` give a
 * pound set already converted. Show the result with the user's weight unit and
 * the plates read as 45, 25, 10 ...
 *
 * The search is exact rather than greedy, so it finds 15 + 15 for a 30 kg side
 * when a 25 is available but a 5 is not.
 */
import type { BarDef, PlateDef, WeightUnit } from '@/data/types'
import { lbToKg } from './units'

export interface PlateStack {
  weightKg: number
  /** Plates of this size on one side. */
  count: number
}

export interface PlateResult {
  /** Plates for one side, heaviest first. */
  perSide: PlateStack[]
  /** Total weight actually loaded, bar included. */
  totalKg: number
  /** Target minus `totalKg`; 0 when the target can be loaded exactly, positive when it falls short. */
  remainderKg: number
  /** The target was matched (within a few grams). */
  exact: boolean
  /** The target is lighter than the bar: nothing can be loaded. */
  belowBar: boolean
}

export interface PlateInput {
  targetKg: number
  barKg: number
  plates: readonly PlateDef[]
}

/** Work in whole grams; allow a few grams of slack for pound plates stored in kg. */
const GRAMS = 1000
const TOLERANCE_G = 5

interface Loading {
  /** Plates per size on one side, indexed like the size list (heaviest first). */
  counts: number[]
  plates: number
}

/** Fewer plates wins; with equal counts, the loading that uses more of the heavier plates wins. */
function isBetterLoading(a: Loading, b: Loading, sizes: number): boolean {
  if (a.plates !== b.plates) return a.plates < b.plates
  for (let i = 0; i < sizes; i++) {
    const diff = (a.counts[i] ?? 0) - (b.counts[i] ?? 0)
    if (diff !== 0) return diff > 0
  }
  return false
}

/**
 * The plate loading closest to the target without going over it.
 *
 * Among loadings of equal weight it prefers the fewest plates and, between
 * those, the one using the heaviest plates (25 + 15 rather than 20 + 20).
 */
export function calculatePlates({ targetKg, barKg, plates }: PlateInput): PlateResult {
  const bar = Math.max(0, barKg)
  if (!(targetKg > 0) || targetKg < bar - TOLERANCE_G / GRAMS) {
    return { perSide: [], totalKg: bar, remainderKg: targetKg - bar, exact: false, belowBar: true }
  }

  const sizes = plates
    .filter((p) => p.weightKg > 0 && p.count >= 2)
    .map((p) => ({ weightKg: p.weightKg, grams: Math.round(p.weightKg * GRAMS), pairs: Math.floor(p.count / 2) }))
    .sort((a, b) => b.grams - a.grams)

  const sideTarget = Math.round(((targetKg - bar) / 2) * GRAMS)
  const limit = sideTarget + TOLERANCE_G

  // Reachable side weights -> counts per size, keeping the fewest plates for each weight.
  let reachable = new Map<number, Loading>([[0, { counts: [], plates: 0 }]])
  sizes.forEach((size, i) => {
    const next = new Map(reachable)
    for (const [grams, entry] of reachable) {
      for (let n = 1; n <= size.pairs; n++) {
        const sum = grams + n * size.grams
        if (sum > limit) break
        const counts = entry.counts.slice()
        counts[i] = n
        const candidate = { counts, plates: entry.plates + n }
        const existing = next.get(sum)
        if (!existing || isBetterLoading(candidate, existing, sizes.length)) next.set(sum, candidate)
      }
    }
    reachable = next
  })

  let bestGrams = 0
  for (const grams of reachable.keys()) if (grams > bestGrams) bestGrams = grams
  // Prefer an equally good loading with fewer plates within the tolerance band.
  let best = reachable.get(bestGrams) as Loading
  for (const [grams, entry] of reachable) {
    if (bestGrams - grams <= TOLERANCE_G && isBetterLoading(entry, best, sizes.length)) {
      best = entry
      bestGrams = grams
    }
  }

  const perSide: PlateStack[] = []
  let sideKg = 0
  sizes.forEach((size, i) => {
    const count = best.counts[i] ?? 0
    if (count > 0) {
      perSide.push({ weightKg: size.weightKg, count })
      sideKg += size.weightKg * count
    }
  })

  const totalKg = bar + sideKg * 2
  const exact = Math.abs(sideTarget - bestGrams) <= TOLERANCE_G
  return {
    perSide,
    totalKg: exact ? targetKg : totalKg,
    remainderKg: exact ? 0 : targetKg - totalKg,
    exact,
    belowBar: false,
  }
}

/** Every weight that can be loaded with the bar and plates, ascending, up to `maxKg`. */
export function loadableWeights(barKg: number, plates: readonly PlateDef[], maxKg = 500): number[] {
  const sizes = plates
    .filter((p) => p.weightKg > 0 && p.count >= 2)
    .map((p) => ({ grams: Math.round(p.weightKg * GRAMS), pairs: Math.floor(p.count / 2) }))
  const limit = Math.round(((maxKg - barKg) / 2) * GRAMS)
  let sums = new Set<number>([0])
  for (const size of sizes) {
    const next = new Set(sums)
    for (const grams of sums) {
      for (let n = 1; n <= size.pairs; n++) {
        const sum = grams + n * size.grams
        if (sum > limit) break
        next.add(sum)
      }
    }
    sums = next
  }
  return [...sums].sort((a, b) => a - b).map((grams) => barKg + (grams * 2) / GRAMS)
}

const PLATES_KG: readonly [weight: number, count: number][] = [
  [25, 4],
  [20, 8],
  [15, 4],
  [10, 4],
  [5, 4],
  [2.5, 4],
  [1.25, 4],
]

const PLATES_LB: readonly [weight: number, count: number][] = [
  [45, 8],
  [35, 2],
  [25, 4],
  [10, 4],
  [5, 4],
  [2.5, 4],
]

/** A typical commercial-gym plate set in the given unit, stored in kg. */
export function defaultPlates(unit: WeightUnit = 'kg'): PlateDef[] {
  return unit === 'lb'
    ? PLATES_LB.map(([lb, count]) => ({ weightKg: lbToKg(lb), count }))
    : PLATES_KG.map(([weightKg, count]) => ({ weightKg, count }))
}

/** Common bars in the given unit, stored in kg. The first is the standard Olympic bar. */
export function defaultBars(unit: WeightUnit = 'kg'): BarDef[] {
  return unit === 'lb'
    ? [
        { id: 'olympic', name: 'Olympic bar', weightKg: lbToKg(45) },
        { id: 'womens', name: "Women's bar", weightKg: lbToKg(35) },
        { id: 'ez', name: 'EZ bar', weightKg: lbToKg(25) },
        { id: 'trap', name: 'Trap bar', weightKg: lbToKg(55) },
      ]
    : [
        { id: 'olympic', name: 'Olympic bar', weightKg: 20 },
        { id: 'womens', name: "Women's bar", weightKg: 15 },
        { id: 'ez', name: 'EZ bar', weightKg: 10 },
        { id: 'trap', name: 'Trap bar', weightKg: 25 },
      ]
}
