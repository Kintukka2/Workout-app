/**
 * Catalogue of every numeric field a scan can carry.
 *
 * One list drives the importers (which fields a report filled, which are
 * missing), the review of a parsed scan (plausibility), the editor (one input
 * per field) and the report screen (labels, units, decimals). A field's id is
 * its dot path in the scan document, so `getAt(doc, field.id)` reads it.
 */
import {
  BODY_SEGMENT_LABELS,
  SCAN_METRICS,
  type BodySegment,
  type LengthUnit,
  type ScanMetricKey,
  type UnitPrefs,
  type WeightUnit,
} from '@/data/types'
import { convertLength, convertWeight, formatNumber, lengthToCm, weightToKg } from '@/ui/format'

/** How a field is measured. Decides conversion and the unit label. */
export type FieldUnit =
  | 'kg'
  | 'cm'
  /** Stored in millilitres, shown in litres. */
  | 'l'
  | 'pct'
  | 'kcal'
  | 'cm2'
  | 'cm3'
  | 'g'
  | 'gcm2'
  | 'kgm2'
  | 'index'
  | 'ratio'
  | 'score'
  | 'years'
  /** Standard deviations: T- and Z-scores. */
  | 'sd'

export type FieldSection =
  | 'basics'
  | 'composition'
  | 'fat'
  | 'water'
  | 'energy'
  | 'segments'
  | 'nutrition'
  | 'android'
  | 'bone'

export const SECTION_LABELS: Record<FieldSection, string> = {
  basics: 'Basics',
  composition: 'Composition',
  fat: 'Fat distribution',
  water: 'Fluids',
  energy: 'Metabolism and scores',
  segments: 'Segments',
  nutrition: 'Recommendations',
  android: 'Android and gynoid',
  bone: 'Bone',
}

export const SECTION_ORDER: readonly FieldSection[] = [
  'basics',
  'composition',
  'fat',
  'water',
  'energy',
  'segments',
  'nutrition',
  'android',
  'bone',
]

export interface FieldDef {
  /** Dot path into the scan document. */
  id: string
  label: string
  section: FieldSection
  unit: FieldUnit
  /** Decimals shown and accepted, in the display unit. */
  decimals: number
  /** Plausible bounds in the stored unit. A value outside them is flagged, not refused. */
  min: number
  max: number
  /** Ids of the low and high bound of this field's reference range, when reports print one. */
  range?: { low: string; high: string }
  /** For a range bound: the field it belongs to. */
  of?: string
  /** Shown under the label in the editor. */
  hint?: string
}

const METRIC_NAMES = Object.fromEntries(SCAN_METRICS.map((m) => [m.key, m.name])) as Record<ScanMetricKey, string>

type Spec = Omit<FieldDef, 'range' | 'of' | 'label'> & { label?: string; ranged?: boolean }

function metric(
  key: ScanMetricKey,
  section: FieldSection,
  unit: FieldUnit,
  decimals: number,
  min: number,
  max: number,
  ranged = false,
  hint?: string,
): Spec {
  return { id: key, label: METRIC_NAMES[key], section, unit, decimals, min, max, ranged, hint }
}

const SEGMENT_BOUNDS: Record<BodySegment, { lean: [number, number]; fat: [number, number] }> = {
  leftArm: { lean: [0.5, 15], fat: [0, 30] },
  rightArm: { lean: [0.5, 15], fat: [0, 30] },
  torso: { lean: [5, 80], fat: [0, 120] },
  leftLeg: { lean: [2, 40], fat: [0, 50] },
  rightLeg: { lean: [2, 40], fat: [0, 50] },
}

const SEGMENT_ORDER: readonly BodySegment[] = ['leftArm', 'rightArm', 'torso', 'leftLeg', 'rightLeg']

const SPECS: Spec[] = [
  metric('weightKg', 'basics', 'kg', 1, 20, 350),
  metric('heightCm', 'basics', 'cm', 1, 100, 250),
  { id: 'report.ageYears', label: 'Age', section: 'basics', unit: 'years', decimals: 0, min: 5, max: 120 },

  metric('leanBodyMassKg', 'composition', 'kg', 1, 15, 200, true),
  metric('skeletalMuscleMassKg', 'composition', 'kg', 1, 5, 120, true),
  metric('proteinKg', 'composition', 'kg', 1, 2, 40, true),
  metric('mineralKg', 'composition', 'kg', 2, 0.5, 10, true),
  metric('fatMassKg', 'composition', 'kg', 1, 0.5, 250, true),
  metric('bodyFatPct', 'composition', 'pct', 1, 1, 75, true),
  metric('bmi', 'composition', 'index', 1, 10, 80),

  metric('subcutaneousFatKg', 'fat', 'kg', 1, 0, 250),
  metric('visceralFatKg', 'fat', 'kg', 2, 0, 50),
  metric('visceralFatAreaCm2', 'fat', 'cm2', 0, 0, 500, true),
  metric('visceralFatLevel', 'fat', 'index', 0, 1, 30, true),
  metric('abdominalCircumferenceCm', 'fat', 'cm', 1, 40, 200, true),
  metric('waistHipRatio', 'fat', 'ratio', 2, 0.4, 1.5, true),

  metric('totalBodyWaterMl', 'water', 'l', 1, 10_000, 150_000, true),
  metric('intracellularFluidMl', 'water', 'l', 1, 3_000, 100_000),
  metric('extracellularFluidMl', 'water', 'l', 1, 3_000, 100_000),

  metric('bmrKcal', 'energy', 'kcal', 0, 500, 5_000),
  metric('teeKcal', 'energy', 'kcal', 0, 800, 8_000),
  metric('bioAge', 'energy', 'years', 0, 5, 120),
  metric('wellnessScore', 'energy', 'score', 1, 0, 100),
  { id: 'wellnessScoreMax', label: 'Score scale', section: 'energy', unit: 'score', decimals: 0, min: 5, max: 100, hint: 'Top of the scale: 10 or 100' },

  ...SEGMENT_ORDER.map<Spec>((segment) => ({
    id: `segmentalLeanKg.${segment}`,
    label: `${BODY_SEGMENT_LABELS[segment]} lean`,
    section: 'segments',
    unit: 'kg',
    decimals: 2,
    min: SEGMENT_BOUNDS[segment].lean[0],
    max: SEGMENT_BOUNDS[segment].lean[1],
    ranged: true,
  })),
  ...SEGMENT_ORDER.map<Spec>((segment) => ({
    id: `segmentalFatKg.${segment}`,
    label: `${BODY_SEGMENT_LABELS[segment]} fat`,
    section: 'segments',
    unit: 'kg',
    decimals: 2,
    min: SEGMENT_BOUNDS[segment].fat[0],
    max: SEGMENT_BOUNDS[segment].fat[1],
    ranged: true,
  })),

  { id: 'report.nutrition.kcal.min', label: 'Energy from', section: 'nutrition', unit: 'kcal', decimals: 0, min: 800, max: 8_000 },
  { id: 'report.nutrition.kcal.max', label: 'Energy to', section: 'nutrition', unit: 'kcal', decimals: 0, min: 800, max: 8_000 },
  { id: 'report.nutrition.proteinG.min', label: 'Protein from', section: 'nutrition', unit: 'g', decimals: 0, min: 10, max: 1_000 },
  { id: 'report.nutrition.proteinG.max', label: 'Protein to', section: 'nutrition', unit: 'g', decimals: 0, min: 10, max: 1_000 },
  { id: 'report.nutrition.proteinPct', label: 'Protein share', section: 'nutrition', unit: 'pct', decimals: 0, min: 0, max: 100 },
  { id: 'report.nutrition.carbsG.min', label: 'Carbohydrate from', section: 'nutrition', unit: 'g', decimals: 0, min: 0, max: 1_500 },
  { id: 'report.nutrition.carbsG.max', label: 'Carbohydrate to', section: 'nutrition', unit: 'g', decimals: 0, min: 0, max: 1_500 },
  { id: 'report.nutrition.carbsPct', label: 'Carbohydrate share', section: 'nutrition', unit: 'pct', decimals: 0, min: 0, max: 100 },
  { id: 'report.nutrition.fatG.min', label: 'Fat from', section: 'nutrition', unit: 'g', decimals: 0, min: 5, max: 600 },
  { id: 'report.nutrition.fatG.max', label: 'Fat to', section: 'nutrition', unit: 'g', decimals: 0, min: 5, max: 600 },
  { id: 'report.nutrition.fatPct', label: 'Fat share', section: 'nutrition', unit: 'pct', decimals: 0, min: 0, max: 100 },

  { id: 'dexa.androidFatPct', label: 'Android fat', section: 'android', unit: 'pct', decimals: 1, min: 1, max: 75, hint: 'Around the abdomen' },
  { id: 'dexa.gynoidFatPct', label: 'Gynoid fat', section: 'android', unit: 'pct', decimals: 1, min: 1, max: 75, hint: 'Around the hips and thighs' },
  { id: 'dexa.agRatio', label: 'Android to gynoid ratio', section: 'android', unit: 'ratio', decimals: 2, min: 0.2, max: 3 },
  { id: 'dexa.rsmi', label: 'Skeletal muscle index', section: 'android', unit: 'kgm2', decimals: 2, min: 3, max: 20, hint: 'Limb lean mass over height squared' },
  { id: 'report.visceralFatVolumeCm3', label: 'Visceral fat volume', section: 'android', unit: 'cm3', decimals: 0, min: 0, max: 10_000 },

  { id: 'dexa.boneMineralContentKg', label: 'Bone mineral content', section: 'bone', unit: 'kg', decimals: 2, min: 0.5, max: 6 },
  { id: 'dexa.boneDensityGCm2', label: 'Bone density, total body', section: 'bone', unit: 'gcm2', decimals: 3, min: 0.4, max: 2.5 },
  { id: 'dexa.tScore', label: 'T-score, total body', section: 'bone', unit: 'sd', decimals: 1, min: -6, max: 6 },
  { id: 'dexa.zScore', label: 'Z-score, total body', section: 'bone', unit: 'sd', decimals: 1, min: -6, max: 6 },
  { id: 'report.spine.bmdGCm2', label: 'Bone density, lumbar spine', section: 'bone', unit: 'gcm2', decimals: 3, min: 0.4, max: 2.5 },
  { id: 'report.spine.tScore', label: 'T-score, lumbar spine', section: 'bone', unit: 'sd', decimals: 1, min: -6, max: 6 },
  { id: 'report.spine.zScore', label: 'Z-score, lumbar spine', section: 'bone', unit: 'sd', decimals: 1, min: -6, max: 6 },
]

/** Where the reference range of a field is stored. */
export function rangePath(id: string): string {
  const segment = /^segmental(Lean|Fat)Kg\.(\w+)$/.exec(id)
  if (segment) return `report.segmentRanges.${segment[1].toLowerCase()}.${segment[2]}`
  return `referenceRanges.${id}`
}

function build(): FieldDef[] {
  const out: FieldDef[] = []
  for (const { ranged, label, ...spec } of SPECS) {
    const def: FieldDef = { ...spec, label: label ?? spec.id }
    if (ranged) {
      const base = rangePath(spec.id)
      def.range = { low: `${base}.low`, high: `${base}.high` }
    }
    out.push(def)
    if (def.range) {
      const bound = { section: def.section, unit: def.unit, decimals: def.decimals, min: Math.min(0, def.min), max: def.max * 1.5, of: def.id }
      out.push({ ...bound, id: def.range.low, label: `${def.label}, range from` })
      out.push({ ...bound, id: def.range.high, label: `${def.label}, range to` })
    }
  }
  return out
}

/** Every field, range bounds included, in display order. */
export const SCAN_FIELDS: readonly FieldDef[] = build()

const BY_ID = new Map(SCAN_FIELDS.map((field) => [field.id, field]))

export function fieldById(id: string): FieldDef | undefined {
  return BY_ID.get(id)
}

/** Fields that are values in their own right (not the bounds of another field's range). */
export const VALUE_FIELDS: readonly FieldDef[] = SCAN_FIELDS.filter((field) => !field.of)

export function fieldsOf(section: FieldSection): FieldDef[] {
  return VALUE_FIELDS.filter((field) => field.section === section)
}

export { SEGMENT_ORDER }

// ── Units at the edge ──────────────────────────────────────────────────────

type Units = Pick<UnitPrefs, 'weight' | 'length'>

/** Stored value to the number shown. */
export function toDisplay(unit: FieldUnit, stored: number, units: Units): number {
  if (unit === 'kg') return convertWeight(stored, units.weight)
  if (unit === 'cm') return convertLength(stored, units.length)
  if (unit === 'l') return stored / 1000
  return stored
}

/** A typed number back to the stored value. */
export function fromDisplay(unit: FieldUnit, typed: number, units: Units): number {
  if (unit === 'kg') return weightToKg(typed, units.weight)
  if (unit === 'cm') return lengthToCm(typed, units.length)
  if (unit === 'l') return typed * 1000
  return typed
}

const UNIT_TEXT: Record<Exclude<FieldUnit, 'kg' | 'cm'>, string> = {
  l: 'L',
  pct: '%',
  kcal: 'kcal',
  cm2: 'cm²',
  cm3: 'cm³',
  g: 'g',
  gcm2: 'g/cm²',
  kgm2: 'kg/m²',
  index: '',
  ratio: '',
  score: '',
  years: 'y',
  sd: '',
}

/** The unit label for a field in the user's units. Empty for indices and ratios. */
export function unitText(unit: FieldUnit, units: Units): string {
  if (unit === 'kg') return units.weight as WeightUnit
  if (unit === 'cm') return units.length as LengthUnit
  return UNIT_TEXT[unit]
}

/**
 * The unit of a change in a field, ready to follow the number: ` kg`, ` cm`.
 * A change in a percentage is in points (` pt`); an index, a ratio or a score
 * has no unit to repeat, and gives an empty string.
 */
export function changeUnitText(unit: FieldUnit, units: Units): string {
  const text = unitText(unit, units)
  return text === '%' ? ' pt' : text ? ` ${text}` : ''
}

/** Decimals for a change in a field: one is enough for most, ratios and densities need their own. */
export function changeDecimals(field: Pick<FieldDef, 'unit' | 'decimals'>): number {
  return field.unit === 'ratio' || field.unit === 'gcm2' ? field.decimals : Math.min(field.decimals, 1)
}

/** A stored value as text, without its unit: `47.6`, `1,398`, `0.77`. */
export function formatField(field: Pick<FieldDef, 'unit' | 'decimals'>, stored: number | undefined, units: Units): string {
  if (stored === undefined) return formatNumber(undefined)
  const decimals = field.unit === 'kg' && units.weight === 'lb' ? Math.min(field.decimals, 1) : field.decimals
  return formatNumber(toDisplay(field.unit, stored, units), { decimals })
}

/** A stored value with its unit: `47.6 kg`, `25.5%`. */
export function formatFieldWithUnit(field: Pick<FieldDef, 'unit' | 'decimals'>, stored: number | undefined, units: Units): string {
  const text = formatField(field, stored, units)
  if (stored === undefined) return text
  const unit = unitText(field.unit, units)
  if (!unit) return text
  return unit === '%' ? `${text}%` : `${text} ${unit}`
}
