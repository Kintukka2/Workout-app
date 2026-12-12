import type { Day, Timestamps, Ts } from './common'

export const SCAN_SOURCES = ['evolt', 'dexa', 'inbody', 'manual'] as const
export type ScanSource = (typeof SCAN_SOURCES)[number]

export const SCAN_SOURCE_LABELS: Record<ScanSource, string> = {
  evolt: 'Evolt 360',
  dexa: 'DEXA',
  inbody: 'InBody',
  manual: 'Manual entry',
}

export const BODY_SEGMENTS = ['leftArm', 'rightArm', 'torso', 'leftLeg', 'rightLeg'] as const
export type BodySegment = (typeof BODY_SEGMENTS)[number]

export const BODY_SEGMENT_LABELS: Record<BodySegment, string> = {
  leftArm: 'Left arm',
  rightArm: 'Right arm',
  torso: 'Torso',
  leftLeg: 'Left leg',
  rightLeg: 'Right leg',
}

/** A value per body segment, kg. */
export type Segmental = Partial<Record<BodySegment, number>>

/** A reference range exactly as the report printed it. */
export interface ScanReferenceRange {
  low?: number
  high?: number
  /** The printed text when the range is not a simple pair of numbers, e.g. `Normal`. */
  label?: string
}

/** One row of a DEXA regional table. */
export interface DexaRegion {
  /** Region as reported: `Arms`, `Legs`, `Trunk`, `Android`, `Gynoid`, `Total`, ... */
  region: string
  fatPct?: number
  totalMassKg?: number
  fatMassKg?: number
  leanMassKg?: number
  /** Bone mineral content, kg. */
  bmcKg?: number
}

/** Fields only a DEXA scan reports. */
export interface DexaDetails {
  /** Bone mineral content, kg (reports print grams; divide by 1000). */
  boneMineralContentKg?: number
  /** Bone mineral density, g/cm2. */
  boneDensityGCm2?: number
  tScore?: number
  zScore?: number
  androidFatPct?: number
  gynoidFatPct?: number
  /** Android / gynoid fat ratio. */
  agRatio?: number
  /** Relative skeletal muscle index: appendicular lean mass / height squared, kg/m2. */
  rsmi?: number
  regions?: DexaRegion[]
}

/**
 * A body-composition scan. Every measurement is optional because devices
 * report different subsets; fill what the report has and leave the rest out.
 * PDF parsing is done by the body feature; this is the shape it fills.
 */
export interface BodyScan extends Timestamps {
  id: string
  day: Day
  /** When the scan was taken. */
  ts: Ts
  source: ScanSource
  /** Device model or clinic as printed on the report. */
  device?: string

  weightKg?: number
  heightCm?: number
  bmi?: number

  leanBodyMassKg?: number
  skeletalMuscleMassKg?: number
  fatMassKg?: number
  /** 0-100. */
  bodyFatPct?: number
  subcutaneousFatKg?: number
  visceralFatKg?: number
  /** Device-specific index, typically 1-20. */
  visceralFatLevel?: number
  visceralFatAreaCm2?: number

  /** Reports print litres; stored in ml like every volume. */
  totalBodyWaterMl?: number
  intracellularFluidMl?: number
  extracellularFluidMl?: number
  proteinKg?: number
  mineralKg?: number

  /** Basal metabolic rate, kcal per day. */
  bmrKcal?: number
  /** Total energy expenditure, kcal per day. */
  teeKcal?: number
  abdominalCircumferenceCm?: number
  waistHipRatio?: number
  /** The device's overall score (Evolt BWI, InBody Score, ...). */
  wellnessScore?: number
  /** Top of the wellness score's scale, e.g. 10 or 100. */
  wellnessScoreMax?: number
  /** Device-estimated biological age, years. */
  bioAge?: number

  /** Lean mass per segment, kg. */
  segmentalLeanKg?: Segmental
  /** Fat mass per segment, kg. */
  segmentalFatKg?: Segmental

  dexa?: DexaDetails

  /** Reference ranges as reported, keyed by metric (see `SCAN_METRICS`). */
  referenceRanges?: Partial<Record<ScanMetricKey, ScanReferenceRange>>
  notes?: string
  /** Id of the stored original report, if kept (see `attachmentsRepo`). */
  attachmentId?: string
}

/** Top-level numeric measurements of a scan. */
export type ScanMetricKey =
  | 'weightKg'
  | 'heightCm'
  | 'bmi'
  | 'leanBodyMassKg'
  | 'skeletalMuscleMassKg'
  | 'fatMassKg'
  | 'bodyFatPct'
  | 'subcutaneousFatKg'
  | 'visceralFatKg'
  | 'visceralFatLevel'
  | 'visceralFatAreaCm2'
  | 'totalBodyWaterMl'
  | 'intracellularFluidMl'
  | 'extracellularFluidMl'
  | 'proteinKg'
  | 'mineralKg'
  | 'bmrKcal'
  | 'teeKcal'
  | 'abdominalCircumferenceCm'
  | 'waistHipRatio'
  | 'wellnessScore'
  | 'bioAge'

/** How a metric is measured, so the UI can pick the right formatter. */
export type ScanMetricUnit =
  | 'kg'
  | 'cm'
  | 'pct'
  | 'ml'
  | 'kcal'
  | 'cm2'
  | 'index'
  | 'ratio'
  | 'score'
  | 'years'

export type ScanMetricGroup = 'overview' | 'muscle' | 'fat' | 'water' | 'energy' | 'other'

export interface ScanMetricInfo {
  key: ScanMetricKey
  name: string
  short: string
  unit: ScanMetricUnit
  group: ScanMetricGroup
  /** Direction that is usually an improvement, for colouring changes. Absent when it depends on the goal. */
  better?: 'higher' | 'lower'
  description: string
}

/** Catalogue of scan measurements in display order. */
export const SCAN_METRICS: readonly ScanMetricInfo[] = [
  { key: 'weightKg', name: 'Body weight', short: 'Weight', unit: 'kg', group: 'overview', description: 'Total body mass.' },
  { key: 'bodyFatPct', name: 'Body fat', short: 'Body fat', unit: 'pct', group: 'overview', better: 'lower', description: 'Share of body weight that is fat.' },
  { key: 'leanBodyMassKg', name: 'Lean body mass', short: 'Lean mass', unit: 'kg', group: 'overview', better: 'higher', description: 'Everything that is not fat: muscle, water, bone and organs.' },
  { key: 'fatMassKg', name: 'Fat mass', short: 'Fat mass', unit: 'kg', group: 'overview', better: 'lower', description: 'Total weight of body fat.' },
  { key: 'skeletalMuscleMassKg', name: 'Skeletal muscle mass', short: 'Muscle', unit: 'kg', group: 'muscle', better: 'higher', description: 'Muscle attached to the skeleton, the tissue training builds.' },
  { key: 'proteinKg', name: 'Protein', short: 'Protein', unit: 'kg', group: 'muscle', better: 'higher', description: 'Protein content of the body, mostly in muscle.' },
  { key: 'mineralKg', name: 'Mineral', short: 'Mineral', unit: 'kg', group: 'muscle', description: 'Mineral content, mostly in bone.' },
  { key: 'subcutaneousFatKg', name: 'Subcutaneous fat', short: 'Subcut. fat', unit: 'kg', group: 'fat', better: 'lower', description: 'Fat stored under the skin.' },
  { key: 'visceralFatKg', name: 'Visceral fat', short: 'Visceral fat', unit: 'kg', group: 'fat', better: 'lower', description: 'Fat stored around the organs.' },
  { key: 'visceralFatLevel', name: 'Visceral fat level', short: 'VF level', unit: 'index', group: 'fat', better: 'lower', description: 'Device index of visceral fat; lower is better.' },
  { key: 'visceralFatAreaCm2', name: 'Visceral fat area', short: 'VF area', unit: 'cm2', group: 'fat', better: 'lower', description: 'Cross-section of visceral fat at the navel.' },
  { key: 'abdominalCircumferenceCm', name: 'Abdominal circumference', short: 'Abdomen', unit: 'cm', group: 'fat', better: 'lower', description: 'Estimated waist circumference at the navel.' },
  { key: 'waistHipRatio', name: 'Waist-hip ratio', short: 'WHR', unit: 'ratio', group: 'fat', better: 'lower', description: 'Waist circumference divided by hip circumference.' },
  { key: 'totalBodyWaterMl', name: 'Total body water', short: 'Body water', unit: 'ml', group: 'water', description: 'All water in the body, inside and outside cells.' },
  { key: 'intracellularFluidMl', name: 'Intracellular fluid', short: 'ICF', unit: 'ml', group: 'water', description: 'Water inside cells; rises with muscle mass.' },
  { key: 'extracellularFluidMl', name: 'Extracellular fluid', short: 'ECF', unit: 'ml', group: 'water', description: 'Water outside cells: blood plasma and fluid between cells.' },
  { key: 'bmrKcal', name: 'Basal metabolic rate', short: 'BMR', unit: 'kcal', group: 'energy', description: 'Energy burned at complete rest per day.' },
  { key: 'teeKcal', name: 'Total energy expenditure', short: 'TEE', unit: 'kcal', group: 'energy', description: 'Estimated energy burned per day including activity.' },
  { key: 'wellnessScore', name: 'Wellness score', short: 'Score', unit: 'score', group: 'other', better: 'higher', description: 'The device\'s overall composition score.' },
  { key: 'bioAge', name: 'Bio age', short: 'Bio age', unit: 'years', group: 'other', better: 'lower', description: 'Device estimate of biological age from composition.' },
  { key: 'bmi', name: 'Body mass index', short: 'BMI', unit: 'index', group: 'other', description: 'Weight divided by height squared. Says little for muscular people.' },
  { key: 'heightCm', name: 'Height', short: 'Height', unit: 'cm', group: 'other', description: 'Standing height.' },
]
