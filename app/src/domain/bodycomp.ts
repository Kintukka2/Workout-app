/**
 * Body-composition metrics derived from weight, height, tape and scans:
 * BMI, FFMI, fat and lean mass, what changed between two scans, left-right
 * symmetry, and the US Navy tape estimate of body fat.
 */
import {
  BODY_SEGMENTS,
  SCAN_METRICS,
  type BodyScan,
  type BodySegment,
  type ScanMetricKey,
  type Sex,
} from '@/data/types'
import { diffDays } from './dates'

/** Body mass index, kg/m2. */
export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100
  return m > 0 ? weightKg / (m * m) : 0
}

/** Fat mass from weight and body-fat percentage, kg. */
export function fatMassKg(weightKg: number, bodyFatPct: number): number {
  return (weightKg * bodyFatPct) / 100
}

/** Lean (fat-free) mass from weight and body-fat percentage, kg. */
export function leanMassKg(weightKg: number, bodyFatPct: number): number {
  return weightKg - fatMassKg(weightKg, bodyFatPct)
}

/** Body-fat percentage from weight and fat mass. */
export function bodyFatPct(weightKg: number, fatKg: number): number {
  return weightKg > 0 ? (fatKg / weightKg) * 100 : 0
}

export interface Ffmi {
  /** Fat-free mass index: lean mass / height squared, kg/m2. */
  ffmi: number
  /** Adjusted to a height of 1.80 m so tall and short people compare fairly. */
  normalized: number
}

/**
 * Fat-free mass index. The normalised value adds 6.1 x (1.8 - height in m),
 * the usual correction.
 */
export function ffmi(leanKg: number, heightCm: number): Ffmi {
  const m = heightCm / 100
  if (!(m > 0)) return { ffmi: 0, normalized: 0 }
  const value = leanKg / (m * m)
  return { ffmi: value, normalized: value + 6.1 * (1.8 - m) }
}

/** Fat mass index: fat mass / height squared, kg/m2. */
export function fmi(fatKg: number, heightCm: number): number {
  const m = heightCm / 100
  return m > 0 ? fatKg / (m * m) : 0
}

export type FfmiCategory = 'below_average' | 'average' | 'above_average' | 'muscular' | 'very_muscular' | 'exceptional'

export const FFMI_CATEGORY_LABELS: Record<FfmiCategory, string> = {
  below_average: 'Below average',
  average: 'Average',
  above_average: 'Above average',
  muscular: 'Muscular',
  very_muscular: 'Very muscular',
  exceptional: 'Exceptional',
}

/**
 * Rough description of a normalised FFMI. The bands are a few points lower for
 * women. An estimate for orientation only.
 */
export function ffmiCategory(normalizedFfmi: number, sex: Sex): FfmiCategory {
  const x = sex === 'female' ? normalizedFfmi + 3.5 : normalizedFfmi
  if (x < 18) return 'below_average'
  if (x < 20) return 'average'
  if (x < 22) return 'above_average'
  if (x < 23.5) return 'muscular'
  if (x < 25.5) return 'very_muscular'
  return 'exceptional'
}

/** Waist-to-height ratio. Under 0.5 is the usual health guideline. */
export function waistToHeight(waistCm: number, heightCm: number): number {
  return heightCm > 0 ? waistCm / heightCm : 0
}

/**
 * US Navy tape estimate of body-fat percentage. Women also need a hip
 * measurement. Returns `undefined` when the measurements cannot be right
 * (waist not larger than neck, for example).
 */
export function navyBodyFatPct(input: {
  sex: Sex
  heightCm: number
  neckCm: number
  waistCm: number
  hipCm?: number
}): number | undefined {
  const { sex, heightCm, neckCm, waistCm, hipCm } = input
  if (!(heightCm > 0)) return undefined
  let value: number
  if (sex === 'male') {
    const girth = waistCm - neckCm
    if (!(girth > 0)) return undefined
    value = 495 / (1.0324 - 0.19077 * Math.log10(girth) + 0.15456 * Math.log10(heightCm)) - 450
  } else {
    if (hipCm === undefined) return undefined
    const girth = waistCm + hipCm - neckCm
    if (!(girth > 0)) return undefined
    value = 495 / (1.29579 - 0.35004 * Math.log10(girth) + 0.221 * Math.log10(heightCm)) - 450
  }
  return Number.isFinite(value) && value > 0 && value < 75 ? value : undefined
}

/** The numbers used for comparisons, filled in from each other where a scan left one out. */
export interface ScanCore {
  weightKg?: number
  leanKg?: number
  fatKg?: number
  bodyFatPct?: number
}

/**
 * A scan's weight, lean mass, fat mass and body-fat %, deriving any one that
 * is missing from the others where the arithmetic allows.
 */
export function scanCore(scan: BodyScan): ScanCore {
  let { weightKg, fatMassKg: fat, leanBodyMassKg: lean, bodyFatPct: pct } = scan
  if (fat === undefined && weightKg !== undefined && pct !== undefined) fat = fatMassKg(weightKg, pct)
  if (fat === undefined && weightKg !== undefined && lean !== undefined) fat = weightKg - lean
  if (lean === undefined && weightKg !== undefined && fat !== undefined) lean = weightKg - fat
  if (weightKg === undefined && lean !== undefined && fat !== undefined) weightKg = lean + fat
  if (pct === undefined && weightKg !== undefined && fat !== undefined) pct = bodyFatPct(weightKg, fat)
  const out: ScanCore = {}
  if (weightKg !== undefined) out.weightKg = weightKg
  if (lean !== undefined) out.leanKg = lean
  if (fat !== undefined) out.fatKg = fat
  if (pct !== undefined) out.bodyFatPct = pct
  return out
}

export type CompositionChange =
  /** Lean up, fat down. */
  | 'recomposition'
  /** Lean up, fat roughly level. */
  | 'lean_gain'
  /** Fat down, lean roughly level. */
  | 'fat_loss'
  /** Both up. */
  | 'bulk'
  /** Both down. */
  | 'cut'
  /** Lean down, fat up or level. */
  | 'regression'
  | 'stable'
  | 'unknown'

export interface ScanDelta {
  /** Days from the earlier scan to the later one. */
  days: number
  /** Later minus earlier for every metric both scans have. */
  metrics: Partial<Record<ScanMetricKey, number>>
  /** Changes in weight, lean mass, fat mass (kg) and body fat (percentage points), using derived values where needed. */
  weightKg?: number
  leanKg?: number
  fatKg?: number
  bodyFatPct?: number
  /** Lean and fat change per week, kg. Absent when the scans are on the same day. */
  leanKgPerWeek?: number
  fatKgPerWeek?: number
  /** Lean and fat change per segment, kg. */
  segmentalLeanKg: Partial<Record<BodySegment, number>>
  segmentalFatKg: Partial<Record<BodySegment, number>>
  /** Share of the weight change that was lean mass, 0-1. Absent when weight barely moved. */
  leanShareOfChange?: number
  kind: CompositionChange
  /** One sentence describing the change. */
  summary: string
}

/** Changes smaller than this are treated as no change, kg. Scan-to-scan noise is about this large. */
const NOISE_KG = 0.3

function classify(lean: number | undefined, fat: number | undefined): CompositionChange {
  if (lean === undefined || fat === undefined) return 'unknown'
  const leanUp = lean > NOISE_KG
  const leanDown = lean < -NOISE_KG
  const fatUp = fat > NOISE_KG
  const fatDown = fat < -NOISE_KG
  if (leanUp && fatDown) return 'recomposition'
  if (leanUp && fatUp) return 'bulk'
  if (leanUp) return 'lean_gain'
  if (leanDown && fatDown) return 'cut'
  if (leanDown) return 'regression'
  if (fatDown) return 'fat_loss'
  if (fatUp) return 'bulk'
  return 'stable'
}

const kg = (value: number): string => `${Math.abs(value).toFixed(1)} kg`

function summarize(kind: CompositionChange, lean: number | undefined, fat: number | undefined): string {
  switch (kind) {
    case 'recomposition':
      return `Gained ${kg(lean as number)} lean mass and lost ${kg(fat as number)} fat.`
    case 'lean_gain':
      return `Gained ${kg(lean as number)} lean mass with fat about level.`
    case 'fat_loss':
      return `Lost ${kg(fat as number)} fat while holding lean mass.`
    case 'bulk':
      return (lean as number) > NOISE_KG
        ? `Gained ${kg(lean as number)} lean mass and ${kg(fat as number)} fat.`
        : `Gained ${kg(fat as number)} fat with lean mass about level.`
    case 'cut':
      return `Lost ${kg(fat as number)} fat and ${kg(lean as number)} lean mass.`
    case 'regression':
      return (fat as number) > NOISE_KG
        ? `Lost ${kg(lean as number)} lean mass and gained ${kg(fat as number)} fat.`
        : `Lost ${kg(lean as number)} lean mass with fat about level.`
    case 'stable':
      return 'Lean mass and fat are about where they were.'
    case 'unknown':
      return 'Not enough data in both scans to compare lean mass and fat.'
  }
}

const SCAN_KEYS = SCAN_METRICS.map((m) => m.key)

/**
 * What changed from one scan to another. Pass them in either order; the result
 * is always later minus earlier.
 */
export function compareScans(a: BodyScan, b: BodyScan): ScanDelta {
  const [earlier, later] = a.ts <= b.ts ? [a, b] : [b, a]
  const days = diffDays(earlier.day, later.day)

  const metrics: Partial<Record<ScanMetricKey, number>> = {}
  for (const key of SCAN_KEYS) {
    const before = earlier[key]
    const after = later[key]
    if (before !== undefined && after !== undefined) metrics[key] = after - before
  }

  const before = scanCore(earlier)
  const after = scanCore(later)
  const diff = (x: number | undefined, y: number | undefined): number | undefined =>
    x !== undefined && y !== undefined ? y - x : undefined
  const weightKg = diff(before.weightKg, after.weightKg)
  const leanKg = diff(before.leanKg, after.leanKg)
  const fatKg = diff(before.fatKg, after.fatKg)
  const pct = diff(before.bodyFatPct, after.bodyFatPct)

  const segmentalLeanKg: Partial<Record<BodySegment, number>> = {}
  const segmentalFatKg: Partial<Record<BodySegment, number>> = {}
  for (const segment of BODY_SEGMENTS) {
    const lean = diff(earlier.segmentalLeanKg?.[segment], later.segmentalLeanKg?.[segment])
    if (lean !== undefined) segmentalLeanKg[segment] = lean
    const fat = diff(earlier.segmentalFatKg?.[segment], later.segmentalFatKg?.[segment])
    if (fat !== undefined) segmentalFatKg[segment] = fat
  }

  const kind = classify(leanKg, fatKg)
  const out: ScanDelta = {
    days,
    metrics,
    segmentalLeanKg,
    segmentalFatKg,
    kind,
    summary: summarize(kind, leanKg, fatKg),
  }
  if (weightKg !== undefined) out.weightKg = weightKg
  if (leanKg !== undefined) out.leanKg = leanKg
  if (fatKg !== undefined) out.fatKg = fatKg
  if (pct !== undefined) out.bodyFatPct = pct
  if (days > 0) {
    if (leanKg !== undefined) out.leanKgPerWeek = (leanKg / days) * 7
    if (fatKg !== undefined) out.fatKgPerWeek = (fatKg / days) * 7
  }
  if (weightKg !== undefined && leanKg !== undefined && Math.abs(weightKg) > NOISE_KG) {
    out.leanShareOfChange = Math.min(1, Math.max(0, leanKg / weightKg))
  }
  return out
}

export interface Symmetry {
  leftKg: number
  rightKg: number
  /** Right minus left, kg. */
  differenceKg: number
  /** Difference as a share of the larger side, 0-1. */
  imbalance: number
  /** The larger side, or `even` under 3%. */
  dominant: 'left' | 'right' | 'even'
}

function side(left: number | undefined, right: number | undefined): Symmetry | undefined {
  if (left === undefined || right === undefined || !(left > 0) || !(right > 0)) return undefined
  const imbalance = Math.abs(right - left) / Math.max(left, right)
  return {
    leftKg: left,
    rightKg: right,
    differenceKg: right - left,
    imbalance,
    dominant: imbalance < 0.03 ? 'even' : right > left ? 'right' : 'left',
  }
}

/** Left-right lean-mass balance of the arms and legs from a scan's segmental data. */
export function segmentSymmetry(scan: BodyScan): { arms?: Symmetry; legs?: Symmetry } {
  const lean = scan.segmentalLeanKg
  const out: { arms?: Symmetry; legs?: Symmetry } = {}
  const arms = side(lean?.leftArm, lean?.rightArm)
  const legs = side(lean?.leftLeg, lean?.rightLeg)
  if (arms) out.arms = arms
  if (legs) out.legs = legs
  return out
}

/** Share of lean mass that is water, 0-1. Around 0.73 is typical. `undefined` without both values. */
export function leanHydration(scan: BodyScan): number | undefined {
  const lean = scan.leanBodyMassKg
  const water = scan.totalBodyWaterMl
  return lean !== undefined && lean > 0 && water !== undefined ? water / 1000 / lean : undefined
}

/** Extracellular share of total body water, 0-1. Around 0.38 is typical; higher can mean fluid retention. */
export function ecwRatio(scan: BodyScan): number | undefined {
  const ecf = scan.extracellularFluidMl
  const total = scan.totalBodyWaterMl ?? (scan.intracellularFluidMl !== undefined && ecf !== undefined ? scan.intracellularFluidMl + ecf : undefined)
  return ecf !== undefined && total !== undefined && total > 0 ? ecf / total : undefined
}
