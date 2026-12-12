/**
 * What the screens work out from a scan: the status of a value against its
 * range, the scan before it, fat-free mass, and the metrics worth charting.
 */
import { SCAN_METRICS, type BodyScan, type BodySegment, type ScanMetricKey, type ScanReferenceRange, type ScanSource } from '@/data/types'
import { ffmi, scanCore, type Ffmi, type ScanCore, type ScanDelta } from '@/domain/bodycomp'
import { formatNumber, formatRelativeDay, formatWeight, type WeightUnit } from '@/ui/format'
import type { Tone } from '@/ui/tone'
import { fieldById, rangePath, type FieldDef } from './fields'
import { scanMethod, type ScanDoc, type ScanFlag, type ScanMethod, type StoredScan } from './model'
import { getAt } from './paths'

type AnyScan = ScanDoc | StoredScan

/**
 * How the two methods are told apart in every chart, list and badge: by the
 * shape of the mark, a dot for impedance and a ring for DEXA. Not by hue: each
 * data hue means something, and none of them means DEXA.
 */
export const METHOD_MARK: Record<ScanMethod, 'dot' | 'ring'> = { bia: 'dot', dexa: 'ring' }

/**
 * The method a screen follows: that of the newest scan. Its series is the
 * highlighted one; the other method is drawn as context.
 */
export function leadMethod(scans: readonly Pick<BodyScan, 'source'>[]): ScanMethod {
  return scans[0] ? scanMethod(scans[0].source) : 'bia'
}

const METRIC_INFO = new Map(SCAN_METRICS.map((metric) => [metric.key, metric]))

/**
 * What a measurement is called wherever scans are read: the report of one
 * scan, the comparison of two, the trend chart. Plain words, the same on each
 * of them. `code` is the abbreviation printed reports use, for a mono line
 * under the name where there is room. (The editor keeps the report's formal
 * names from `fields.ts`: that is where a printed report is copied from.)
 */
const READ_NAMES: Partial<Record<ScanMetricKey, { name: string; code?: string }>> = {
  weightKg: { name: 'Weight' },
  leanBodyMassKg: { name: 'Lean mass' },
  subcutaneousFatKg: { name: 'Under the skin' },
  visceralFatKg: { name: 'Around organs' },
  waistHipRatio: { name: 'Waist-hip ratio', code: 'WHR' },
  intracellularFluidMl: { name: 'Inside cells', code: 'ICF' },
  extracellularFluidMl: { name: 'Outside cells', code: 'ECF' },
  bmrKcal: { name: 'Basal rate', code: 'BMR' },
  teeKcal: { name: 'Total expenditure', code: 'TEE' },
  wellnessScore: { name: 'Score' },
  bmi: { name: 'Body mass index', code: 'BMI' },
}

/** The same, where a source words it differently: a DEXA measures lean tissue apart from bone, and a resting rate. */
const READ_NAMES_BY_SOURCE: Partial<Record<ScanSource, Partial<Record<ScanMetricKey, { name: string; code?: string }>>>> = {
  dexa: { leanBodyMassKg: { name: 'Lean tissue' }, bmrKcal: { name: 'Resting rate', code: 'RMR' } },
  evolt: { wellnessScore: { name: 'Bio-wellness index', code: 'BWI' } },
}

/** The reading name of a field, and the abbreviation reports print for it. Give the source when every scan in view shares it. */
export function readName(fieldId: string, source?: ScanSource): { name: string; code?: string } {
  const key = fieldId as ScanMetricKey
  return (source ? READ_NAMES_BY_SOURCE[source]?.[key] : undefined) ?? READ_NAMES[key] ?? { name: fieldById(fieldId)?.label ?? fieldId }
}

/** Weight, lean mass, fat mass and body fat % of a scan that may not be stored yet, each derived from the others where missing. */
export function coreOf(scan: AnyScan): ScanCore {
  // `scanCore` reads only the four measurements, which a document has like a stored scan does.
  return scanCore(scan as BodyScan)
}

/** Which direction is usually an improvement for a field, if either. */
export function betterOf(fieldId: string): 'higher' | 'lower' | undefined {
  if (fieldId.startsWith('segmentalLeanKg.')) return 'higher'
  if (fieldId.startsWith('segmentalFatKg.')) return 'lower'
  return METRIC_INFO.get(fieldId as ScanMetricKey)?.better
}

export function numberAt(scan: AnyScan, fieldId: string): number | undefined {
  const value = getAt(scan, fieldId)
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

export function rangeOf(scan: AnyScan, fieldId: string): ScanReferenceRange | undefined {
  const range = getAt(scan, rangePath(fieldId)) as ScanReferenceRange | undefined
  return range && (range.low !== undefined || range.high !== undefined) ? range : undefined
}

/**
 * The status of a value: the word the report printed, or else where the
 * value sits against its range. An Evolt visceral fat level has no range; its
 * bands are the report's own (1-5 optimal, 6-9 balanced, 10 and up over).
 */
export function flagOf(scan: AnyScan, fieldId: string): ScanFlag | undefined {
  const printed = scan.report?.flags?.[fieldId]
  if (printed) return printed
  const value = numberAt(scan, fieldId)
  if (value === undefined) return undefined
  const range = rangeOf(scan, fieldId)
  if (!range) {
    if (fieldId === 'visceralFatLevel' && scan.source === 'evolt') return value <= 5 ? 'optimal' : value <= 9 ? 'balanced' : 'over'
    return undefined
  }
  if (range.low !== undefined && value < range.low) return 'under'
  if (range.high !== undefined && value > range.high) return 'high'
  return 'optimal'
}

/**
 * Colour of a status. In range is mint. Out of range is amber, except where
 * the direction has a clear reading: more lean mass than the range is a good
 * thing, more fat than the range is not.
 */
export function flagTone(flag: ScanFlag, better?: 'higher' | 'lower'): Tone {
  if (flag === 'optimal') return 'mint'
  if (flag === 'balanced') return 'neutral'
  if (flag === 'over') return 'coral'
  if (flag === 'high') return better === 'higher' ? 'mint' : better === 'lower' ? 'coral' : 'amber'
  return 'amber'
}

/** The scan before this one made with the same method. `scans` is newest first. */
export function previousScan<T extends BodyScan>(scans: readonly T[], scan: Pick<BodyScan, 'id' | 'ts' | 'source'>): T | undefined {
  const method = scanMethod(scan.source)
  return scans.find((other) => other.id !== scan.id && other.ts < scan.ts && scanMethod(other.source) === method)
}

/**
 * Fat-free mass, kg: everything that is not fat. An impedance scan's lean
 * body mass already is that; a DEXA reports lean tissue and bone apart.
 */
export function fatFreeMassKg(scan: AnyScan): number | undefined {
  const lean = scan.leanBodyMassKg
  if (scan.source === 'dexa') {
    const bone = scan.dexa?.boneMineralContentKg
    if (lean !== undefined && bone !== undefined) return lean + bone
    if (scan.weightKg !== undefined && scan.fatMassKg !== undefined) return scan.weightKg - scan.fatMassKg
  }
  if (lean !== undefined) return lean
  if (scan.weightKg !== undefined && scan.fatMassKg !== undefined) return scan.weightKg - scan.fatMassKg
  if (scan.weightKg !== undefined && scan.bodyFatPct !== undefined) return scan.weightKg * (1 - scan.bodyFatPct / 100)
  return undefined
}

/** Fat-free mass index of a scan, with the height from the scan or the profile. */
export function ffmiOf(scan: AnyScan, profileHeightCm?: number): Ffmi | undefined {
  const mass = fatFreeMassKg(scan)
  const height = scan.heightCm ?? profileHeightCm
  if (mass === undefined || !height) return undefined
  return ffmi(mass, height)
}

export interface TrendMetric {
  key: ScanMetricKey
  /** Chip label. */
  label: string
  field: FieldDef
  better?: 'higher' | 'lower'
}

const TREND_KEYS: [ScanMetricKey, string][] = [
  ['leanBodyMassKg', 'Lean mass'],
  ['skeletalMuscleMassKg', 'Muscle'],
  ['fatMassKg', 'Fat mass'],
  ['bodyFatPct', 'Body fat'],
  ['visceralFatAreaCm2', 'Visceral fat'],
  ['totalBodyWaterMl', 'Water'],
  ['bmrKcal', 'Basal rate'],
  ['wellnessScore', 'Score'],
  ['weightKg', 'Weight'],
  ['abdominalCircumferenceCm', 'Abdomen'],
  ['bioAge', 'Bio age'],
]

/** The metrics the scans screen can chart, in switch order. */
export const TREND_METRICS: readonly TrendMetric[] = TREND_KEYS.flatMap(([key, label]) => {
  const field = fieldById(key)
  return field ? [{ key, label, field, better: METRIC_INFO.get(key)?.better }] : []
})

/** Map between the data layer's segment names and the body figure's. */
export const FIGURE_SEGMENT: Record<BodySegment, 'right_arm' | 'left_arm' | 'torso' | 'right_leg' | 'left_leg'> = {
  rightArm: 'right_arm',
  leftArm: 'left_arm',
  torso: 'torso',
  rightLeg: 'right_leg',
  leftLeg: 'left_leg',
}

/** True when a scan has lean or fat mass for at least one body segment. */
export function hasSegments(scan: AnyScan): boolean {
  return Object.keys(scan.segmentalLeanKg ?? {}).length > 0 || Object.keys(scan.segmentalFatKg ?? {}).length > 0
}

/** A file size for people: `574 KB`, `2.1 MB`. */
export function formatBytes(bytes: number): string {
  return bytes < 1_048_576 ? `${formatNumber(Math.max(1, bytes / 1024), { maxDecimals: 0 })} KB` : `${formatNumber(bytes / 1_048_576, { maxDecimals: 1 })} MB`
}

/**
 * One sentence on what changed between two scans, in the user's weight unit.
 * It says what `ScanDelta.summary` says, which is always in kilograms.
 */
export function changeSummary(delta: Pick<ScanDelta, 'kind' | 'leanKg' | 'fatKg'>, unit: WeightUnit): string {
  const mass = (kg: number | undefined) => formatWeight(Math.abs(kg ?? 0), unit, { decimals: 1 })
  const lean = mass(delta.leanKg)
  const fat = mass(delta.fatKg)
  // The same threshold the comparison uses to call a change real.
  const moved = (kg: number | undefined) => Math.abs(kg ?? 0) > 0.3
  switch (delta.kind) {
    case 'recomposition':
      return `Gained ${lean} lean mass and lost ${fat} fat.`
    case 'lean_gain':
      return `Gained ${lean} lean mass with fat about level.`
    case 'fat_loss':
      return `Lost ${fat} fat while holding lean mass.`
    case 'bulk':
      return moved(delta.leanKg) ? `Gained ${lean} lean mass and ${fat} fat.` : `Gained ${fat} fat with lean mass about level.`
    case 'cut':
      return `Lost ${fat} fat and ${lean} lean mass.`
    case 'regression':
      return moved(delta.fatKg) ? `Lost ${lean} lean mass and gained ${fat} fat.` : `Lost ${lean} lean mass with fat about level.`
    case 'stable':
      return 'Lean mass and fat are about where they were.'
    case 'unknown':
      return 'Not enough data in both scans to compare lean mass and fat.'
  }
}

/** A relative day for the middle of a sentence: `today`, `yesterday`, `3d ago`, `2 Dec`. */
export function relativeDay(day: string): string {
  const text = formatRelativeDay(day)
  return /^[A-Z][a-z]+$/.test(text) ? text.toLowerCase() : text
}
