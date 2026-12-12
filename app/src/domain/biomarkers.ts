/**
 * Biomarker evaluation: is a lab value low, in range, optimal or high; how to
 * convert between the units labs report in; and how to match a row of a lab
 * report to the catalogue.
 *
 * The catalogue itself (`BIOMARKERS`) lives in `@/data/biomarkers`. Everything
 * here is informational and not medical advice: a range printed on the user's
 * own report always takes precedence over the catalogue's typical range.
 */
import type {
  BiomarkerDef,
  BiomarkerRange,
  BiomarkerRanges,
  BiomarkerResult,
  BiomarkerStatus,
  Sex,
} from '@/data/types'

export const BIOMARKER_STATUS_LABELS: Record<BiomarkerStatus, string> = {
  low: 'Low',
  high: 'High',
  in_range: 'In range',
  optimal: 'Optimal',
  unknown: 'No range',
}

export const BIOMARKER_DISCLAIMER =
  'Reference ranges are typical adult values and differ between laboratories. This is information, not medical advice.'

/**
 * The range for a sex. When the sex is unknown and the two differ, the widest
 * span covering both is used so nothing is flagged that would be normal for
 * either.
 */
export function rangeForSex(ranges: BiomarkerRanges | undefined, sex: Sex | undefined): BiomarkerRange | undefined {
  if (!ranges) return undefined
  if (sex) return ranges[sex]
  const { male, female } = ranges
  if (!male || !female) return male ?? female
  const low = male.low !== undefined && female.low !== undefined ? Math.min(male.low, female.low) : undefined
  const high = male.high !== undefined && female.high !== undefined ? Math.max(male.high, female.high) : undefined
  const out: BiomarkerRange = {}
  if (low !== undefined) out.low = low
  if (high !== undefined) out.high = high
  return out
}

function hasBounds(range: BiomarkerRange | undefined): range is BiomarkerRange {
  return range !== undefined && (range.low !== undefined || range.high !== undefined)
}

function within(value: number, range: BiomarkerRange): boolean {
  return (range.low === undefined || value >= range.low) && (range.high === undefined || value <= range.high)
}

export interface BiomarkerEvaluation {
  status: BiomarkerStatus
  label: string
  /** The reference range the status was judged against. */
  range?: BiomarkerRange
  /** Where that range came from. */
  rangeSource: 'report' | 'catalogue' | 'none'
  /** The catalogue's optimal range for the sex, if it has one. */
  optimal?: BiomarkerRange
  /** A sensible axis for drawing the value against its range: includes the range, the optimal band and the value. */
  scale?: { min: number; max: number }
}

export interface EvaluateOptions {
  sex?: Sex
  /** Reference range printed on the report, in the canonical unit. Either bound may be missing. */
  refLow?: number
  refHigh?: number
}

/**
 * Judge a value (in the marker's canonical unit).
 *
 * - `low` / `high`  outside the reference range
 * - `optimal`       inside the reference range and inside the optimal range
 * - `in_range`      inside the reference range (and outside the optimal one, if there is one)
 * - `unknown`       no range to judge against
 *
 * `def` may be omitted for markers outside the catalogue; the report's own
 * range is then the only thing to go on.
 */
export function evaluateBiomarker(
  def: BiomarkerDef | undefined,
  value: number,
  options: EvaluateOptions = {},
): BiomarkerEvaluation {
  const reported: BiomarkerRange = {}
  if (options.refLow !== undefined) reported.low = options.refLow
  if (options.refHigh !== undefined) reported.high = options.refHigh

  const catalogue = rangeForSex(def?.reference, options.sex)
  const optimalRange = rangeForSex(def?.optimal, options.sex)
  const range = hasBounds(reported) ? reported : hasBounds(catalogue) ? catalogue : undefined
  const rangeSource: BiomarkerEvaluation['rangeSource'] = hasBounds(reported)
    ? 'report'
    : hasBounds(catalogue)
      ? 'catalogue'
      : 'none'

  let status: BiomarkerStatus
  if (!range || !Number.isFinite(value)) status = 'unknown'
  else if (range.low !== undefined && value < range.low) status = 'low'
  else if (range.high !== undefined && value > range.high) status = 'high'
  else if (hasBounds(optimalRange) && within(value, optimalRange)) status = 'optimal'
  else status = 'in_range'

  const out: BiomarkerEvaluation = { status, label: BIOMARKER_STATUS_LABELS[status], rangeSource }
  if (range) out.range = range
  if (hasBounds(optimalRange)) out.optimal = optimalRange
  const scale = rangeScale(value, range, optimalRange)
  if (scale) out.scale = scale
  return out
}

/** Evaluate a stored result against the catalogue entry it belongs to. */
export function evaluateResult(
  def: BiomarkerDef | undefined,
  result: Pick<BiomarkerResult, 'value' | 'refLow' | 'refHigh'>,
  sex?: Sex,
): BiomarkerEvaluation {
  return evaluateBiomarker(def, result.value, { sex, refLow: result.refLow, refHigh: result.refHigh })
}

/**
 * An axis that fits a value and its ranges, with some room either side.
 * `undefined` when there is no range at all.
 */
export function rangeScale(
  value: number,
  range: BiomarkerRange | undefined,
  optimal?: BiomarkerRange,
): { min: number; max: number } | undefined {
  const bounds = [range?.low, range?.high, optimal?.low, optimal?.high].filter(
    (b): b is number => b !== undefined,
  )
  if (bounds.length === 0) return undefined
  const low = Math.min(...bounds)
  const high = Math.max(...bounds)
  let min: number
  let max: number
  if (low === high) {
    // A single bound: "under 5" or "over 60".
    const isCeiling = range?.high !== undefined || optimal?.high !== undefined
    min = isCeiling ? 0 : low * 0.5
    max = isCeiling ? high * 1.5 : low * 2
  } else {
    const pad = (high - low) * 0.25
    min = range?.low === undefined && optimal?.low === undefined ? 0 : Math.max(0, low - pad)
    max = high + pad
  }
  if (Number.isFinite(value)) {
    if (value < min) min = Math.max(0, value - (max - value) * 0.05)
    if (value > max) max = value + (value - min) * 0.05
  }
  return { min, max }
}

/** Lower-case, no spaces, one spelling for micro, powers of ten and international units. */
export function normalizeUnit(unit: string): string {
  return unit
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[µμ]/g, 'u')
    .replace(/mcg/g, 'ug')
    .replace(/(?:[x×*])?10(?:\^|e|\*\*)(\d+)/g, 'e$1')
    .replace(/iu/g, 'u')
    .replace(/²/g, '2')
    .replace(/litre|liter/g, 'l')
}

/**
 * Convert a reported value to the marker's canonical unit. Returns `undefined`
 * when the unit is not one the catalogue knows for this marker. A missing or
 * empty unit is taken to be canonical already.
 */
export function toCanonicalUnit(def: BiomarkerDef, value: number, unit: string | undefined): number | undefined {
  if (!unit || normalizeUnit(unit) === normalizeUnit(def.unit)) return value
  const wanted = normalizeUnit(unit)
  const alt = def.altUnits?.find((a) => normalizeUnit(a.unit) === wanted)
  return alt ? value * alt.factor + (alt.offset ?? 0) : undefined
}

/** Convert a canonical value to one of the marker's other units. `undefined` for an unknown unit. */
export function fromCanonicalUnit(def: BiomarkerDef, value: number, unit: string): number | undefined {
  if (normalizeUnit(unit) === normalizeUnit(def.unit)) return value
  const wanted = normalizeUnit(unit)
  const alt = def.altUnits?.find((a) => normalizeUnit(a.unit) === wanted)
  return alt ? (value - (alt.offset ?? 0)) / alt.factor : undefined
}

/**
 * Specimen prefixes used on Nordic lab reports for blood tests: `fP-`, `P-`,
 * `fS-`, `S-`, `B-`, `E-`, `Pt-`. Urine (`U-`) and fasting erythrocyte (`fE-`)
 * prefixes are deliberately left alone: those are different tests.
 */
const SPECIMEN_PREFIX = /^\s*(?:f?[pbs]|e|pt)\s*-\s*/i

/** Reduce a marker name to letters and digits, dropping any specimen prefix. */
export function normalizeMarkerName(name: string): string {
  return name
    .replace(SPECIMEN_PREFIX, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '')
}

/**
 * Find the catalogue entry for a name as printed on a lab report. Matches the
 * id, name, abbreviation and aliases, ignoring case, punctuation and specimen
 * prefixes (`fP-Kol-LDL` matches the alias `Kol-LDL`).
 */
export function matchBiomarker(catalogue: readonly BiomarkerDef[], name: string): BiomarkerDef | undefined {
  const wanted = normalizeMarkerName(name)
  if (!wanted) return undefined
  const raw = name.toLowerCase().replace(/[^a-z0-9]+/g, '')
  for (const def of catalogue) {
    const names = [def.id, def.name, ...(def.short ? [def.short] : []), ...def.aliases]
    for (const candidate of names) {
      const normalized = normalizeMarkerName(candidate)
      if (normalized === wanted || normalized === raw) return def
    }
  }
  return undefined
}

/**
 * Read a number as labs print it: decimal comma or point, optional `<` or `>`.
 * `parseLabValue('<0,3')` is `{ value: 0.3, comparator: '<' }`.
 */
export function parseLabValue(text: string): { value: number; comparator?: '<' | '>' } | undefined {
  const match = /^\s*([<>])?\s*=?\s*(-?\d+(?:[.,]\d+)?)\s*$/.exec(text.replace(/−/g, '-'))
  if (!match) return undefined
  const value = Number((match[2] as string).replace(',', '.'))
  if (!Number.isFinite(value)) return undefined
  const comparator = match[1] as '<' | '>' | undefined
  return comparator ? { value, comparator } : { value }
}

/**
 * Read a reference range as labs print it: `3.5 - 5.0`, `3,5–5,0`, `< 5.0`,
 * `> 1.0`. Returns the bounds found, or `undefined` when none are.
 */
export function parseLabRange(text: string): BiomarkerRange | undefined {
  const clean = text.replace(/−/g, '-').trim()
  const span = /^(-?\d+(?:[.,]\d+)?)\s*(?:-|–|—|to)\s*(-?\d+(?:[.,]\d+)?)$/.exec(clean)
  const num = (s: string): number => Number(s.replace(',', '.'))
  if (span) return { low: num(span[1] as string), high: num(span[2] as string) }
  const bound = /^(<|>|≤|≥|alle|yli|under|over)\s*=?\s*(-?\d+(?:[.,]\d+)?)$/i.exec(clean)
  if (!bound) return undefined
  const value = num(bound[2] as string)
  const kind = (bound[1] as string).toLowerCase()
  return kind === '<' || kind === '≤' || kind === 'alle' || kind === 'under' ? { high: value } : { low: value }
}

export type BiomarkerTrend = 'improving' | 'worsening' | 'steady'

function distanceOutside(value: number, range: BiomarkerRange): number {
  if (range.low !== undefined && value < range.low) return range.low - value
  if (range.high !== undefined && value > range.high) return value - range.high
  return 0
}

/**
 * Did a marker move in a good direction between two results? Moving toward
 * (or deeper into) the optimal range, or the reference range when there is no
 * optimal one, is `improving`. While inside that range the marker's `better`
 * direction decides; without one the marker is `steady`. Changes under 1% are
 * `steady`.
 */
export function biomarkerTrend(
  def: BiomarkerDef | undefined,
  previous: number,
  current: number,
  sex?: Sex,
): BiomarkerTrend {
  if (previous === current) return 'steady'
  if (previous !== 0 && Math.abs(current - previous) / Math.abs(previous) < 0.01) return 'steady'
  const target = rangeForSex(def?.optimal, sex)
  const zone = hasBounds(target) ? target : rangeForSex(def?.reference, sex)
  if (hasBounds(zone)) {
    const before = distanceOutside(previous, zone)
    const after = distanceOutside(current, zone)
    if (after < before) return 'improving'
    if (after > before) return 'worsening'
  }
  if (def?.better === 'lower') return current < previous ? 'improving' : 'worsening'
  if (def?.better === 'higher') return current > previous ? 'improving' : 'worsening'
  return 'steady'
}

/** The latest result of each marker, from any list of results. */
export function latestByMarker<T extends Pick<BiomarkerResult, 'markerId' | 'day'>>(results: readonly T[]): Map<string, T> {
  const out = new Map<string, T>()
  for (const result of results) {
    const current = out.get(result.markerId)
    if (!current || result.day >= current.day) out.set(result.markerId, result)
  }
  return out
}
