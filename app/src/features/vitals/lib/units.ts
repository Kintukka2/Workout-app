/**
 * Units for biomarker values, as laboratories print them.
 *
 * Results are stored in the catalogue's canonical (SI) unit. This module sits
 * at the edge: it tidies a unit as printed (`x10 9/L`, `umol/L`, `MG/DL`),
 * converts to and from the canonical unit, and decides which unit a marker is
 * shown in. The rule for display is "as the laboratory reported it": the unit
 * of the latest result that carried one, unless the owner picked another.
 *
 * Conversions come from the catalogue (`altUnits`). A few units the catalogue
 * does not list but laboratories do print are added here.
 */
import { BIOMARKERS } from '@/data/biomarkers'
import type { BiomarkerAltUnit, BiomarkerDef, BiomarkerRange, BiomarkerResult } from '@/data/types'
import { fromCanonicalUnit, normalizeUnit, rangeForSex, toCanonicalUnit } from '@/domain/biomarkers'
import { formatNumber } from '@/ui/format'

/**
 * Units laboratories print that the catalogue has no conversion for.
 * `canonical = value * factor`.
 */
const EXTRA_UNITS: Readonly<Record<string, readonly BiomarkerAltUnit[]>> = {
  // Australian and UK laboratories report urate and (older reports) creatinine in mmol/L.
  uric_acid: [{ unit: 'mmol/L', factor: 1000 }],
  creatinine: [{ unit: 'mmol/L', factor: 1000 }],
  // µg/L is the same quantity as ng/mL.
  vitamin_d: [{ unit: 'µg/L', factor: 2.496 }],
  // Mass units of Lp(a) convert only approximately, as the catalogue notes for mg/dL.
  lpa: [
    { unit: 'g/L', factor: 215 },
    { unit: 'mg/L', factor: 0.215 },
  ],
  // Haemoglobin in mmol/L (Fe), used in the Netherlands and Denmark.
  hemoglobin: [{ unit: 'mmol/L', factor: 16.114 }],
  // Cell counts in giga and tera per litre, as French and Swiss laboratories write them.
  wbc: [{ unit: 'G/L', factor: 1 }],
  platelets: [{ unit: 'G/L', factor: 1 }],
  neutrophils: [{ unit: 'G/L', factor: 1 }],
  lymphocytes: [{ unit: 'G/L', factor: 1 }],
  monocytes: [{ unit: 'G/L', factor: 1 }],
  eosinophils: [{ unit: 'G/L', factor: 1 }],
  basophils: [{ unit: 'G/L', factor: 1 }],
  rbc: [{ unit: 'T/L', factor: 1 }],
  // Some reports drop the body-surface part of the eGFR unit.
  egfr: [{ unit: 'mL/min', factor: 1 }],
}

/** Spellings that mean the same unit, by their normalised form. */
const SYNONYMS: Readonly<Record<string, string>> = {
  'mm/hr': 'mm/h',
  'mm/1h': 'mm/h',
  'mm/hour': 'mm/h',
  'k/ul': '10^3/µL',
  'thou/ul': '10^3/µL',
  'thousand/ul': '10^3/µL',
  'm/ul': '10^6/µL',
  'mil/ul': '10^6/µL',
  'mill/ul': '10^6/µL',
  'million/ul': '10^6/µL',
  'ml/min/1.73m^2': 'mL/min/1.73m²',
  'ml/min/1.73sqm': 'mL/min/1.73m²',
  'ml/min/1.73': 'mL/min/1.73m²',
  'mmol/molhb': 'mmol/mol',
  'percent': '%',
  'pct': '%',
  'sec': 's',
  'secs': 's',
  'seconds': 's',
}

/** A few units that are common on reports but not in the catalogue, in their usual spelling. */
const COMMON_UNITS = [
  'mmol/L',
  'µmol/L',
  'nmol/L',
  'pmol/L',
  'g/L',
  'mg/L',
  'µg/L',
  'ng/L',
  'g/dL',
  'mg/dL',
  'µg/dL',
  'ng/dL',
  'ng/mL',
  'pg/mL',
  'µg/mL',
  'U/L',
  'IU/L',
  'mIU/L',
  'IU/mL',
  'mIU/mL',
  'kU/L',
  'U/mL',
  'fL',
  'pg',
  '%',
  'mm/h',
  's',
  'mOsm/kg',
  'mEq/L',
  'mg/mmol',
  'nmol/mmol',
  'AU/mL',
  'copies/mL',
  'cells/µL',
  'ratio',
  'index',
]

/**
 * International units keep the spelling the laboratory used. `mIU/L` and
 * `mU/L` are the same unit and convert the same way, but a report that says
 * one should not be shown as the other.
 */
const IU_SPELLING: Readonly<Record<string, string>> = {
  'iu/l': 'IU/L',
  'miu/l': 'mIU/L',
  'kiu/l': 'kIU/L',
  'iu/ml': 'IU/mL',
  'miu/ml': 'mIU/mL',
  'uiu/ml': 'µIU/mL',
  'µiu/ml': 'µIU/mL',
}

/** Usual spelling of every unit known here, by normalised form. */
const SPELLING: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>()
  const add = (unit: string): void => {
    const key = normalizeUnit(unit)
    if (!map.has(key)) map.set(key, unit)
  }
  for (const def of BIOMARKERS) {
    add(def.unit)
    for (const alt of def.altUnits ?? []) add(alt.unit)
  }
  for (const unit of COMMON_UNITS) add(unit)
  return map
})()

/**
 * Powers of ten lose their superscript when a report is turned into text:
 * `x10 9/L`, `x10^9/L`, `10*9/L`, `x10(9)/L`, `X10E9/L` all become `10^9/L`.
 */
function fixPowerOfTen(unit: string): string {
  return unit
    .replace(/^[x×*]\s*10\s*(?:\^|\*{1,2}|e)?\s*\(?(\d{1,2})\)?\s*\/\s*/i, '10^$1/')
    .replace(/^10\s*(?:\^|\*{1,2}|e)\s*\(?(\d{1,2})\)?\s*\/\s*/i, '10^$1/')
    .replace(/^10(?:\s+|\()(\d{1,2})\)?\s*\/\s*/, '10^$1/')
}

/** True for a unit spelling this module or the catalogue knows. */
export function isKnownUnit(raw: string): boolean {
  const unit = fixPowerOfTen(raw.trim().replace(/\s+/g, ' '))
  const key = normalizeUnit(unit)
  return key !== '' && (SPELLING.has(key) || key in SYNONYMS)
}

/**
 * A unit as printed, in its usual spelling: `x10 9/L` becomes `10^9/L`,
 * `umol/L` becomes `µmol/L`, `MG/DL` becomes `mg/dL`. A unit that is not known
 * is returned trimmed, with a leading `u` or `mc` read as micro.
 */
export function tidyUnit(raw: string | undefined): string {
  if (!raw) return ''
  let unit = raw.trim().replace(/^[([]\s*|\s*[)\]]$/g, '').replace(/\s+/g, ' ')
  if (!unit) return ''
  unit = fixPowerOfTen(unit)
  const international = IU_SPELLING[unit.toLowerCase().replace(/\s+/g, '').replace(/μ/g, 'µ')]
  if (international) return international
  const key = normalizeUnit(unit)
  const synonym = SYNONYMS[key]
  if (synonym) return synonym
  const known = SPELLING.get(key)
  if (known) return known
  return unit
    .replace(/\s+/g, '')
    .replace(/^(?:u|mc)(?=(?:mol|g|iu|u|kat|l)\b)/i, 'µ')
    .replace(/μ/g, 'µ')
}

const SUPERSCRIPT: Readonly<Record<string, string>> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
}

/**
 * A unit for the screen: `10^9/L` reads `×10⁹/L`. Units that only say "this
 * is a ratio" print as nothing.
 */
export function prettyUnit(unit: string | undefined): string {
  if (!unit) return ''
  const tidy = tidyUnit(unit)
  if (tidy === 'ratio' || tidy === 'index') return ''
  return tidy
    .replace(/^10\^(\d{1,2})/, (_, digits: string) => `×10${[...digits].map((d) => SUPERSCRIPT[d] ?? d).join('')}`)
    .replace(/m\^?2\b/, 'm²')
}

/** Every unit a marker can be entered or shown in: canonical first. */
export function unitsFor(def: BiomarkerDef): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const unit of [def.unit, ...(def.altUnits ?? []).map((a) => a.unit), ...(EXTRA_UNITS[def.id] ?? []).map((a) => a.unit)]) {
    const key = normalizeUnit(unit)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(unit)
  }
  return out
}

function extraUnit(def: BiomarkerDef, unit: string): BiomarkerAltUnit | undefined {
  const wanted = normalizeUnit(unit)
  return EXTRA_UNITS[def.id]?.find((alt) => normalizeUnit(alt.unit) === wanted)
}

/** True when two unit spellings name the same unit. */
export function sameUnit(a: string | undefined, b: string | undefined): boolean {
  return normalizeUnit(tidyUnit(a)) === normalizeUnit(tidyUnit(b))
}

/**
 * A value in a printed unit, converted to the marker's canonical unit.
 * `undefined` for a unit this marker is never reported in. An empty unit is
 * taken to be canonical.
 */
export function toCanonical(def: BiomarkerDef, value: number, unit: string | undefined): number | undefined {
  const tidy = tidyUnit(unit)
  if (!tidy) return value
  const known = toCanonicalUnit(def, value, tidy)
  if (known !== undefined) return known
  const extra = extraUnit(def, tidy)
  return extra ? value * extra.factor + (extra.offset ?? 0) : undefined
}

/** A canonical value in one of the marker's other units. `undefined` for a unit it is never reported in. */
export function fromCanonical(def: BiomarkerDef, value: number, unit: string | undefined): number | undefined {
  const tidy = tidyUnit(unit)
  if (!tidy) return value
  const known = fromCanonicalUnit(def, value, tidy)
  if (known !== undefined) return known
  const extra = extraUnit(def, tidy)
  return extra ? (value - (extra.offset ?? 0)) / extra.factor : undefined
}

/** A range in canonical units, expressed in another unit of the marker. */
export function rangeInUnit(def: BiomarkerDef, range: BiomarkerRange | undefined, unit: string | undefined): BiomarkerRange | undefined {
  if (!range) return undefined
  const out: BiomarkerRange = {}
  const low = range.low === undefined ? undefined : fromCanonical(def, range.low, unit)
  const high = range.high === undefined ? undefined : fromCanonical(def, range.high, unit)
  if (low !== undefined) out.low = low
  if (high !== undefined) out.high = high
  return out
}

/**
 * Is a canonical value anywhere near what this marker can be? Used to guess
 * a missing unit and to catch a row matched to the wrong marker. Generous on
 * purpose: eight times either side of the typical range.
 */
export function isPlausible(def: BiomarkerDef, canonical: number): boolean {
  if (!Number.isFinite(canonical) || canonical < 0) return false
  const range = rangeForSex(def.reference, undefined)
  if (!range || (range.low === undefined && range.high === undefined)) return true
  // "Not detectable" is a real result for markers with no lower limit.
  if (canonical === 0) return range.low === undefined
  const low = range.low ?? (range.high as number) / 20
  const high = range.high ?? (range.low as number) * 4
  return canonical >= low / 8 && canonical <= high * 8
}

export interface ResolvedValue {
  /** Value in the canonical unit. */
  value: number
  /** The unit the value was read in, in its usual spelling. */
  unit: string
  /** The unit was not printed and was worked out from the size of the value. */
  inferred: boolean
}

/** How far a canonical value sits outside a marker's typical range, as a log ratio. 0 inside it. */
function distanceFromRange(def: BiomarkerDef, canonical: number): number {
  const range = rangeForSex(def.reference, undefined)
  if (!range || !(canonical > 0)) return canonical === 0 && range?.low === undefined ? 0 : Infinity
  if (range.low !== undefined && canonical < range.low) return Math.log(range.low / canonical)
  if (range.high !== undefined && canonical > range.high) return Math.log(canonical / range.high)
  return 0
}

/**
 * Read a printed value for a marker. With a unit, convert it. Without one,
 * take the catalogue unit in which the value sits closest to the marker's
 * typical range (a haematocrit of 0.45 is a ratio, 45 a percentage); the
 * canonical unit wins a tie.
 */
export function resolveValue(def: BiomarkerDef, value: number, unit: string | undefined): ResolvedValue | undefined {
  const tidy = tidyUnit(unit)
  if (tidy) {
    const canonical = toCanonical(def, value, tidy)
    return canonical === undefined ? undefined : { value: canonical, unit: tidy, inferred: false }
  }
  let best: { value: number; unit: string; distance: number } | undefined
  for (const candidate of [def.unit, ...(def.altUnits ?? []).map((alt) => alt.unit)]) {
    const canonical = toCanonicalUnit(def, value, candidate)
    if (canonical === undefined) continue
    const distance = distanceFromRange(def, canonical)
    if (!best || distance < best.distance) best = { value: canonical, unit: candidate, distance }
  }
  if (!best) return { value, unit: def.unit, inferred: false }
  return { value: best.value, unit: best.unit, inferred: !sameUnit(best.unit, def.unit) }
}

function decimalsOf(value: number): number {
  if (!Number.isFinite(value)) return 0
  const text = value.toString()
  if (text.includes('e')) return 0
  const dot = text.indexOf('.')
  return dot === -1 ? 0 : Math.min(4, text.length - dot - 1)
}

/**
 * Decimals to print a marker with in a given unit, so that precision stays
 * comparable to the catalogue's for the canonical unit: cholesterol has one
 * decimal in mmol/L and none in mg/dL.
 */
export function decimalsFor(def: BiomarkerDef | undefined, unit?: string): number {
  if (!def) return 2
  const tidy = tidyUnit(unit)
  if (!tidy || sameUnit(tidy, def.unit)) return def.decimals
  const alt = def.altUnits?.find((a) => sameUnit(a.unit, tidy)) ?? extraUnit(def, tidy)
  if (!alt) return def.decimals
  return Math.min(4, Math.max(0, def.decimals + Math.round(Math.log10(alt.factor))))
}

export interface FormatValueOptions {
  /** Unit to show the value in. Default canonical. */
  unit?: string
  /** `<` or `>` printed by the laboratory in place of an exact value. */
  comparator?: '<' | '>'
  /** The value exactly as printed in `unit`, when known: its precision is kept. */
  exact?: number
}

/**
 * A stored (canonical) value as text in a unit of the marker. Without a
 * catalogue entry the value is printed as stored, with up to two decimals.
 */
export function formatValue(def: BiomarkerDef | undefined, canonical: number | undefined, options: FormatValueOptions = {}): string {
  if (canonical === undefined || !Number.isFinite(canonical)) return formatNumber(undefined)
  const prefix = options.comparator ?? ''
  if (!def) return prefix + formatNumber(canonical, { maxDecimals: Math.max(2, decimalsOf(options.exact ?? canonical)) })
  const shown = options.exact ?? fromCanonical(def, canonical, options.unit) ?? canonical
  const decimals = Math.max(decimalsFor(def, options.unit), options.exact === undefined ? 0 : decimalsOf(options.exact))
  return prefix + formatNumber(shown, { decimals })
}

/**
 * The unit a marker is shown in: the owner's choice if there is one, else the
 * unit the latest result was reported in, else the canonical unit.
 */
export function displayUnit(
  def: BiomarkerDef | undefined,
  latest: Pick<BiomarkerResult, 'unit' | 'rawUnit'> | undefined,
  preferred?: string,
): string {
  if (!def) return latest?.rawUnit ?? latest?.unit ?? ''
  if (preferred && fromCanonical(def, 1, preferred) !== undefined) return tidyUnit(preferred)
  const reported = latest?.rawUnit
  if (reported && fromCanonical(def, 1, reported) !== undefined) return tidyUnit(reported)
  return def.unit
}

/** A stored result as text in a unit: the printed value when the unit is the one it was reported in. */
export function formatResult(
  def: BiomarkerDef | undefined,
  result: Pick<BiomarkerResult, 'value' | 'rawValue' | 'rawUnit' | 'comparator'>,
  unit?: string,
): string {
  const options: FormatValueOptions = {}
  if (unit) options.unit = unit
  if (result.comparator) options.comparator = result.comparator
  if (result.rawValue !== undefined && (def ? sameUnit(result.rawUnit, unit ?? def.unit) : true)) options.exact = result.rawValue
  return formatValue(def, result.value, options)
}

/** `3.5 – 5.0`, `under 5.0`, `over 60`: a range as text in a unit of the marker. */
export function formatRange(def: BiomarkerDef | undefined, range: BiomarkerRange | undefined, unit?: string): string {
  if (!range || (range.low === undefined && range.high === undefined)) return ''
  const text = (value: number): string => formatValue(def, value, unit ? { unit } : {})
  if (range.low !== undefined && range.high !== undefined) return `${text(range.low)} – ${text(range.high)}`
  if (range.high !== undefined) return `under ${text(range.high)}`
  return `over ${text(range.low as number)}`
}
