/**
 * The body feature's view of a scan.
 *
 * A stored scan is a `BodyScan` (shared data layer) plus `report`: the parts
 * of a printed report that the shared type has no field for, such as the
 * reference ranges of each body segment, the balance verdicts and the
 * nutrition recommendations of an Evolt 360 report, or the lumbar-spine bone
 * density of a DEXA report. `report` lives on the same row, so it is saved,
 * backed up and deleted with the scan.
 */
import type { BodyScanInput } from '@/data/repos'
import type { BodyScan, BodySegment, ScanReferenceRange, Sex } from '@/data/types'

/** How a report words a value against its reference range. */
export type ScanFlag = 'under' | 'optimal' | 'high' | 'balanced' | 'over'

export const SCAN_FLAG_LABELS: Record<ScanFlag, string> = {
  under: 'Under',
  optimal: 'Optimal',
  high: 'High',
  balanced: 'Balanced',
  over: 'Over range',
}

export type BalanceVerdict = 'balanced' | 'unbalanced'

export const BALANCE_LABELS: Record<BalanceVerdict, string> = {
  balanced: 'Balanced',
  unbalanced: 'Unbalanced',
}

/** A recommended span, e.g. 1,760 to 1,870 kcal. */
export interface Span {
  min?: number
  max?: number
}

export const SCAN_GOALS = ['fat_loss', 'muscle_gain', 'optimal_health'] as const
/** The profile a report's recommendations are written for. */
export type ScanGoal = (typeof SCAN_GOALS)[number]

export const SCAN_GOAL_LABELS: Record<ScanGoal, string> = {
  fat_loss: 'Fat loss',
  muscle_gain: 'Muscle gain',
  optimal_health: 'Optimal health',
}

/** Daily energy and macronutrient recommendation printed on a report. */
export interface ScanNutrition {
  kcal?: Span
  proteinG?: Span
  /** Share of energy, 0-100. */
  proteinPct?: number
  carbsG?: Span
  carbsPct?: number
  fatG?: Span
  fatPct?: number
}

/** Bone density of one region, g/cm2. */
export interface BoneRegion {
  region: string
  bmdGCm2: number
}

/** Report content beyond the shared `BodyScan` fields. Everything is optional. */
export interface ScanReportExtras {
  /** Age and sex as entered on the device. */
  ageYears?: number
  sex?: Sex
  /**
   * Status words as printed, by field id (`leanBodyMassKg`,
   * `segmentalFatKg.torso`). A flag is dropped when its value is edited, and
   * the status is then worked out from the value and its range.
   */
  flags?: Record<string, ScanFlag>
  /** Reference ranges of the segmental values, kg. */
  segmentRanges?: {
    lean?: Partial<Record<BodySegment, ScanReferenceRange>>
    fat?: Partial<Record<BodySegment, ScanReferenceRange>>
  }
  /** Printed balance verdicts. */
  balance?: { upperLower?: BalanceVerdict; leftRight?: BalanceVerdict }
  nutrition?: ScanNutrition
  /** The profile the recommendations are for. */
  goal?: ScanGoal
  supplements?: string[]
  /** DEXA: lumbar spine (L1-L4) bone density. */
  spine?: { bmdGCm2?: number; tScore?: number; zScore?: number }
  /** DEXA: bone density by region. */
  boneRegions?: BoneRegion[]
  /** DEXA: estimated visceral fat volume, cm3. */
  visceralFatVolumeCm3?: number
  /** Name of the file the scan was read from. */
  fileName?: string
}

/** A scan as this feature stores it. */
export type StoredScan = BodyScan & { report?: ScanReportExtras }

/** A scan being entered, imported or edited: everything but the source is optional. */
export type ScanDoc = BodyScanInput & { report?: ScanReportExtras }

/** Read a scan from the data layer with its report extras typed. */
export function asStored(scan: BodyScan): StoredScan {
  return scan as StoredScan
}

/** Something about a field that the user should look at before saving. */
export interface ScanIssue {
  /** Field id, see `fields.ts`. */
  field: string
  /** `missing`: the report should have it and it was not found. `check`: found, but doubtful. */
  level: 'missing' | 'check'
  message: string
}

/** The two families of measurement. Values are comparable within a family, not across. */
export type ScanMethod = 'bia' | 'dexa'

export function scanMethod(source: BodyScan['source']): ScanMethod {
  return source === 'dexa' ? 'dexa' : 'bia'
}

export const SCAN_METHOD_LABELS: Record<ScanMethod, string> = {
  bia: 'Bioimpedance',
  dexa: 'DEXA',
}

/** One line on why the two methods read differently. */
export const METHOD_NOTE =
  'DEXA images fat, lean tissue and bone with X-rays; impedance estimates them from electrical resistance and counts bone as lean. Compare each method with itself.'
