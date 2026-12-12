import type { Day, Timestamps } from './common'

export const BIOMARKER_CATEGORIES = [
  'lipids',
  'metabolic',
  'blood',
  'iron',
  'nutrients',
  'electrolytes',
  'liver',
  'kidney',
  'thyroid',
  'hormones',
  'inflammation',
  'muscle',
] as const

export type BiomarkerCategory = (typeof BIOMARKER_CATEGORIES)[number]

export const BIOMARKER_CATEGORY_LABELS: Record<BiomarkerCategory, string> = {
  lipids: 'Heart and lipids',
  metabolic: 'Blood sugar',
  blood: 'Blood count',
  iron: 'Iron',
  nutrients: 'Vitamins and minerals',
  electrolytes: 'Electrolytes',
  liver: 'Liver',
  kidney: 'Kidney',
  thyroid: 'Thyroid',
  hormones: 'Hormones',
  inflammation: 'Inflammation',
  muscle: 'Muscle and heart strain',
}

/** An interval; either bound may be open. Bounds are inclusive. */
export interface BiomarkerRange {
  low?: number
  high?: number
}

/** Ranges by sex. A missing sex means no fixed range applies (for example cycle-dependent hormones). */
export interface BiomarkerRanges {
  male?: BiomarkerRange
  female?: BiomarkerRange
}

/** Another unit the marker is reported in. `canonical = value * factor + (offset ?? 0)`. */
export interface BiomarkerAltUnit {
  unit: string
  factor: number
  offset?: number
}

/** One entry of the built-in catalogue (`BIOMARKERS` in `@/data/biomarkers`). */
export interface BiomarkerDef {
  /** Stable slug, e.g. `ldl_cholesterol`. */
  id: string
  name: string
  /** Common abbreviation, e.g. `LDL-C`. */
  short?: string
  /** Other names and lab codes it appears under, for matching report rows. */
  aliases: string[]
  category: BiomarkerCategory
  /** Canonical unit. Results are stored in it. */
  unit: string
  altUnits?: BiomarkerAltUnit[]
  /** Typical adult reference interval. A range printed on the user's own report takes precedence. */
  reference: BiomarkerRanges
  /** Tighter range often used as a target. Informational, not medical advice. */
  optimal?: BiomarkerRanges
  /** One plain-English line on what the marker tells you. */
  description: string
  /** Decimals to show. */
  decimals: number
  /** Direction that is generally favourable, for colouring changes. Absent when in-range is all that matters. */
  better?: 'lower' | 'higher'
  /** Caveat worth showing next to the range, e.g. that it varies with age or training. */
  caveat?: string
}

export type LabReportSource = 'manual' | 'pdf' | 'demo'

/** One blood draw. Its results are separate rows (`BiomarkerResult`). */
export interface LabReport extends Timestamps {
  id: string
  /** Day the sample was taken. */
  day: Day
  /** Laboratory or clinic name. */
  lab?: string
  source: LabReportSource
  fasting?: boolean
  note?: string
  /** Id of the stored original report, if kept (see `attachmentsRepo`). */
  attachmentId?: string
}

/** One measured value from a lab report. */
export interface BiomarkerResult {
  id: string
  reportId: string
  /** Catalogue id, or `custom:<slug>` for a marker the catalogue does not know. */
  markerId: string
  /** Copied from the report so results can be queried by day. */
  day: Day
  /** Value in the marker's canonical unit. */
  value: number
  /** The canonical unit (copied from the catalogue, or as reported for custom markers). */
  unit: string
  /** Value exactly as printed, when it was converted. */
  rawValue?: number
  rawUnit?: string
  /** Set when the report printed a bound instead of a value, e.g. `<0.3`. */
  comparator?: '<' | '>'
  /** Reference range as reported, converted to the canonical unit. Preferred over the catalogue's. */
  refLow?: number
  refHigh?: number
  /** Display name for custom markers. */
  name?: string
  note?: string
}

export type BiomarkerStatus = 'low' | 'high' | 'in_range' | 'optimal' | 'unknown'
