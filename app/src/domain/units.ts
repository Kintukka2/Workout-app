/**
 * Unit conversion. Storage is SI (kg, cm, metres, kcal, ml, seconds); these
 * helpers convert to and from the user's display units at the edge.
 *
 * Formatting (decimals, unit labels) is the UI's job: see `@/ui/format`.
 */
import type {
  DistanceUnit,
  EnergyUnit,
  LengthUnit,
  VolumeUnit,
  WeightUnit,
} from '@/data/types'

export const KG_PER_LB = 0.45359237
export const CM_PER_IN = 2.54
export const M_PER_KM = 1000
export const M_PER_MI = 1609.344
export const KJ_PER_KCAL = 4.184
/** US fluid ounce. */
export const ML_PER_FL_OZ = 29.5735295625

export const kgToLb = (kg: number): number => kg / KG_PER_LB
export const lbToKg = (lb: number): number => lb * KG_PER_LB
export const cmToIn = (cm: number): number => cm / CM_PER_IN
export const inToCm = (inches: number): number => inches * CM_PER_IN
export const mToKm = (m: number): number => m / M_PER_KM
export const kmToM = (km: number): number => km * M_PER_KM
export const mToMi = (m: number): number => m / M_PER_MI
export const miToM = (mi: number): number => mi * M_PER_MI
export const kcalToKj = (kcal: number): number => kcal * KJ_PER_KCAL
export const kjToKcal = (kj: number): number => kj / KJ_PER_KCAL
export const mlToFlOz = (ml: number): number => ml / ML_PER_FL_OZ
export const flOzToMl = (flOz: number): number => flOz * ML_PER_FL_OZ

/** Stored kg to the display unit. */
export function toDisplayWeight(kg: number, unit: WeightUnit): number {
  return unit === 'lb' ? kgToLb(kg) : kg
}

/** A weight typed in the display unit to stored kg. */
export function fromDisplayWeight(value: number, unit: WeightUnit): number {
  return unit === 'lb' ? lbToKg(value) : value
}

/** Stored cm to the display unit. */
export function toDisplayLength(cm: number, unit: LengthUnit): number {
  return unit === 'in' ? cmToIn(cm) : cm
}

/** A length typed in the display unit to stored cm. */
export function fromDisplayLength(value: number, unit: LengthUnit): number {
  return unit === 'in' ? inToCm(value) : value
}

/** Stored metres to km or miles. */
export function toDisplayDistance(m: number, unit: DistanceUnit): number {
  return unit === 'mi' ? mToMi(m) : mToKm(m)
}

/** A distance typed in km or miles to stored metres. */
export function fromDisplayDistance(value: number, unit: DistanceUnit): number {
  return unit === 'mi' ? miToM(value) : kmToM(value)
}

/** Stored kcal to the display unit. */
export function toDisplayEnergy(kcal: number, unit: EnergyUnit): number {
  return unit === 'kJ' ? kcalToKj(kcal) : kcal
}

/** An energy typed in the display unit to stored kcal. */
export function fromDisplayEnergy(value: number, unit: EnergyUnit): number {
  return unit === 'kJ' ? kjToKcal(value) : value
}

/** Stored ml to the display unit. */
export function toDisplayVolume(ml: number, unit: VolumeUnit): number {
  return unit === 'fl_oz' ? mlToFlOz(ml) : ml
}

/** A volume typed in the display unit to stored ml. */
export function fromDisplayVolume(value: number, unit: VolumeUnit): number {
  return unit === 'fl_oz' ? flOzToMl(value) : value
}

/** Height in cm as feet and inches (inches rounded to the nearest whole inch). */
export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cmToIn(cm))
  return { feet: Math.floor(totalInches / 12), inches: totalInches % 12 }
}

export function feetInchesToCm(feet: number, inches: number): number {
  return inToCm(feet * 12 + inches)
}

/**
 * Round half away from zero to a number of decimals, without binary noise:
 * `round(1.005, 2)` is 1.01 and `round(-2.5)` is -3.
 */
export function round(value: number, decimals = 0): number {
  if (!Number.isFinite(value)) return value
  const sign = value < 0 ? -1 : 1
  const abs = Math.abs(value)
  const text = String(abs)
  if (text.includes('e')) {
    const factor = 10 ** decimals
    return (sign * Math.round(abs * factor)) / factor
  }
  // Shift the decimal point in the shortest decimal form, which avoids
  // 1.005 * 100 = 100.49999999999999.
  const shifted = Math.round(Number(`${text}e${decimals}`))
  return sign * Number(`${shifted}e${-decimals}`)
}

/**
 * Round to a multiple of `step`: `roundToStep(81.3, 2.5)` is 82.5.
 * A step of 0 or less returns the value unchanged.
 */
export function roundToStep(value: number, step: number, mode: 'nearest' | 'down' | 'up' = 'nearest'): number {
  if (!(step > 0) || !Number.isFinite(value)) return value
  const ratio = value / step
  // Nudge by a hair so that 82.49999999 does not fall to the wrong side.
  const eps = 1e-9
  const n =
    mode === 'down' ? Math.floor(ratio + eps) : mode === 'up' ? Math.ceil(ratio - eps) : Math.round(ratio + eps)
  return round(n * step, 6)
}

/**
 * Round a stored weight to a step expressed in the display unit, staying in kg.
 * `roundWeightForUnit(102.3, 'lb', 5)` snaps to the nearest 5 lb and returns kg.
 */
export function roundWeightForUnit(kg: number, unit: WeightUnit, stepInUnit: number): number {
  return fromDisplayWeight(roundToStep(toDisplayWeight(kg, unit), stepInUnit), unit)
}

/**
 * A weight as plain text in the user's unit, for explanations generated in
 * the domain layer: `81.25 kg`, `225 lb`. At most two decimals, no trailing
 * zeros. Screens should use the formatters in `@/ui/format` instead.
 */
export function describeWeight(kg: number, unit: WeightUnit = 'kg'): string {
  return `${round(toDisplayWeight(kg, unit), unit === 'lb' ? 1 : 2)} ${unit}`
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
