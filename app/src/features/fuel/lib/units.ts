/**
 * Units at the edge of the fuel screens. Storage is kcal, grams, ml and kg;
 * these helpers turn stored values into what the owner reads and types, and
 * back. They take the unit explicitly, like the shared formatters.
 */
import type { EnergyUnit, VolumeUnit, WeightUnit } from '@/data/types'
import { fromDisplayEnergy, fromDisplayVolume, fromDisplayWeight, KG_PER_LB, round, toDisplayEnergy, toDisplayVolume, toDisplayWeight } from '@/domain/units'
import { formatNumber, unitLabel } from '@/ui/format'

/** Energy as a whole number in the display unit, for rolling numerals and number pads. */
export function energyValue(kcal: number, unit: EnergyUnit): number {
  return Math.round(toDisplayEnergy(kcal, unit))
}

/** A typed energy back to kcal. */
export function energyToKcal(value: number, unit: EnergyUnit): number {
  return fromDisplayEnergy(value, unit)
}

export function energyLabel(unit: EnergyUnit): string {
  return unitLabel(unit)
}

/** Protein per unit of body weight: `g/kg`, or `g/lb` for a pound user. */
export function proteinRateLabel(unit: WeightUnit): string {
  return unit === 'lb' ? 'g/lb' : 'g/kg'
}

/** Stored grams per kg to the display rate. */
export function proteinRateValue(gPerKg: number, unit: WeightUnit): number {
  return unit === 'lb' ? gPerKg * KG_PER_LB : gPerKg
}

/** A typed protein rate back to grams per kg. */
export function proteinRateFromDisplay(value: number, unit: WeightUnit): number {
  return unit === 'lb' ? value / KG_PER_LB : value
}

/** Limits and step of the protein stepper in the display unit. */
export function proteinRateRange(unit: WeightUnit): { min: number; max: number; step: number } {
  return unit === 'lb' ? { min: 0.55, max: 1.35, step: 0.05 } : { min: 1.2, max: 3, step: 0.1 }
}

/** `2.2 g/kg` or `1 g/lb`. */
export function formatProteinRate(gPerKg: number | undefined, unit: WeightUnit, withUnit = true): string {
  if (gPerKg === undefined) return formatNumber(undefined)
  const text = formatNumber(proteinRateValue(gPerKg, unit), { decimals: unit === 'lb' ? 2 : 1 })
  return withUnit ? `${text} ${proteinRateLabel(unit)}` : text
}

/** Step of the weekly-rate slider in the display unit: 0.05 kg or 0.1 lb. */
export function rateStep(unit: WeightUnit): number {
  return unit === 'lb' ? 0.1 : 0.05
}

/** A weekly rate in kg to the display unit, rounded to the slider's step. */
export function rateToDisplay(rateKg: number, unit: WeightUnit): number {
  const step = rateStep(unit)
  return round(Math.round(toDisplayWeight(rateKg, unit) / step) * step, 2)
}

export function rateFromDisplay(value: number, unit: WeightUnit): number {
  return fromDisplayWeight(value, unit)
}

/** One-tap water amounts in the display unit, with the millilitres each stores. */
export function waterAmounts(unit: VolumeUnit): { label: string; ml: number }[] {
  const sizes = unit === 'fl_oz' ? [8, 12, 16] : [250, 330, 500]
  return sizes.map((size) => ({ label: `${size}`, ml: Math.round(fromDisplayVolume(size, unit)) }))
}

/** A water amount as a number in the display unit (ml, or fl oz to one decimal). */
export function waterValue(ml: number, unit: VolumeUnit): number {
  return unit === 'fl_oz' ? round(toDisplayVolume(ml, unit), 1) : Math.round(ml)
}

export function waterToMl(value: number, unit: VolumeUnit): number {
  return Math.round(fromDisplayVolume(value, unit))
}

/**
 * Water goal when no target sets one. The rule lives in the domain layer, so
 * Fuel and Today work it out the same way; it is passed on here for the
 * fuel screens, which take their units from this module.
 */
export { defaultWaterGoalMl } from '@/domain/nutrition'
