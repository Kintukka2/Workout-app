/**
 * Portions: how much of a food, said either in grams (millilitres for
 * liquids) or as a number of one of the food's named servings. Pure.
 */
import type { Food, FoodServing, Macros, MealEntry } from '@/data/types'
import { macrosForAmount } from '@/domain/nutrition'
import { formatNumber } from '@/ui/format'

/** `serving` value meaning "by weight". */
export const BY_WEIGHT = -1

export interface Portion {
  /** Index into `food.servings`, or `BY_WEIGHT` for grams / millilitres. */
  serving: number
  /** Grams (or ml) when by weight, otherwise how many servings. */
  quantity: number
}

type Portionable = Pick<Food, 'servings'> & Partial<Pick<Food, 'liquid' | 'per100'>>

export const MAX_GRAMS = 5000
export const MAX_SERVINGS = 50

/** `g`, or `ml` for a liquid. */
export function massUnit(food: Pick<Food, 'liquid'> | { liquid?: boolean }): 'g' | 'ml' {
  return food.liquid ? 'ml' : 'g'
}

function servingAt(food: Portionable, index: number): FoodServing | undefined {
  const serving = index >= 0 ? food.servings[index] : undefined
  return serving && serving.grams > 0 ? serving : undefined
}

/** A portion that the food can actually express: an unknown serving falls back to weight. */
export function normalizePortion(food: Portionable, portion: Portion): Portion {
  const serving = servingAt(food, portion.serving)
  const quantity = Number.isFinite(portion.quantity) && portion.quantity > 0 ? portion.quantity : 0
  if (!serving) {
    const grams = portion.serving === BY_WEIGHT ? quantity : quantity * 100
    return { serving: BY_WEIGHT, quantity: Math.min(MAX_GRAMS, grams) }
  }
  return { serving: portion.serving, quantity: Math.min(MAX_SERVINGS, quantity) }
}

/** Grams (or ml) a portion amounts to. */
export function portionGrams(food: Portionable, portion: Portion): number {
  const p = normalizePortion(food, portion)
  const serving = servingAt(food, p.serving)
  return serving ? p.quantity * serving.grams : p.quantity
}

/** What a portion of a food contains. */
export function portionMacros(food: Portionable & Pick<Food, 'per100'>, portion: Portion): Macros {
  return macrosForAmount(food.per100, portionGrams(food, portion))
}

/** Where to start for a food that has not been logged before: one of its first serving, else 100 g. */
export function defaultPortion(food: Portionable): Portion {
  return servingAt(food, 0) ? { serving: 0, quantity: 1 } : { serving: BY_WEIGHT, quantity: 100 }
}

/** The same amount expressed in another unit, rounded to something typeable. */
export function convertPortion(food: Portionable, portion: Portion, toServing: number): Portion {
  const grams = portionGrams(food, portion)
  const target = servingAt(food, toServing)
  if (!target) return { serving: BY_WEIGHT, quantity: Math.round(grams) }
  // To the nearest quarter serving, and never nothing.
  return { serving: toServing, quantity: Math.max(0.25, Math.round((grams / target.grams) * 4) / 4) }
}

const FRACTIONS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' }

/** `2`, `½`, `1½`, `2.3`: a count of servings the way it is said. */
export function formatQuantity(quantity: number): string {
  const whole = Math.floor(quantity)
  const fraction = FRACTIONS[String(Math.round((quantity - whole) * 100) / 100)]
  if (fraction) return whole > 0 ? `${whole}${fraction}` : fraction
  return formatNumber(quantity, { maxDecimals: 2 })
}

/** A serving label without its leading "1": `1 egg` becomes `egg`. */
export function servingBase(label: string): string {
  return label.replace(/^1\s*[x×]?\s+/i, '').trim() || label
}

/**
 * How the amount was entered, for the entry's `servingLabel`: `1 egg`,
 * `2 × egg`, `1½ × scoop`. `undefined` when the amount was typed by weight.
 */
export function portionLabel(food: Portionable, portion: Portion): string | undefined {
  const p = normalizePortion(food, portion)
  const serving = servingAt(food, p.serving)
  if (!serving) return undefined
  return p.quantity === 1 ? serving.label : `${formatQuantity(p.quantity)} × ${servingBase(serving.label)}`
}

/** `150 g`, `250 ml`. */
export function formatMass(amount: number, liquid?: boolean): string {
  return `${formatNumber(amount, { maxDecimals: amount < 10 ? 1 : 0 })} ${liquid ? 'ml' : 'g'}`
}

/** One line for an amount: `2 × egg · 110 g`, or `150 g` when it was typed by weight. Empty for a quick add. */
export function describeAmount(entry: Pick<MealEntry, 'amountG' | 'servingLabel'>, liquid?: boolean): string {
  if (!(entry.amountG > 0)) return ''
  const mass = formatMass(entry.amountG, liquid)
  return entry.servingLabel ? `${entry.servingLabel} · ${mass}` : mass
}

/** The portion an existing entry was logged with, so editing starts where logging left off. */
export function portionOfEntry(food: Portionable, entry: Pick<MealEntry, 'amountG' | 'servingLabel'>): Portion {
  if (entry.servingLabel) {
    const label = entry.servingLabel.toLowerCase()
    const index = food.servings.findIndex((s) => s.grams > 0 && label.endsWith(servingBase(s.label).toLowerCase()))
    const serving = servingAt(food, index)
    if (serving) return { serving: index, quantity: Math.round((entry.amountG / serving.grams) * 100) / 100 }
  }
  return { serving: BY_WEIGHT, quantity: Math.round(entry.amountG * 10) / 10 }
}

/** One-tap amounts offered under the stepper. */
export function quickQuantities(food: Portionable, serving: number): number[] {
  if (servingAt(food, serving)) return [0.5, 1, 1.5, 2, 3]
  return food.liquid ? [100, 200, 250, 330, 500] : [50, 100, 150, 200, 250]
}

/** Size of one step of the stepper and the number pad. */
export function quantityStep(food: Portionable, serving: number): number {
  return servingAt(food, serving) ? 0.5 : 10
}

// --- remembering the last portion of each food ----------------------------------------

/** Last portion per food id, most recently used last. Stored as a UI preference. */
export type LastPortions = Record<string, [serving: number, quantity: number]>

export const LAST_PORTIONS_KEY = 'fuel.lastPortions'
const LAST_PORTIONS_CAP = 300

/** A copy of the map with this food's portion recorded as the newest. Old entries drop off past the cap. */
export function rememberPortion(map: LastPortions, foodId: string, portion: Portion): LastPortions {
  const { [foodId]: _previous, ...rest } = map
  const next: LastPortions = { ...rest, [foodId]: [portion.serving, portion.quantity] }
  const keys = Object.keys(next)
  for (const key of keys.slice(0, Math.max(0, keys.length - LAST_PORTIONS_CAP))) delete next[key]
  return next
}

/** The portion to offer for a food: the one used last time, else its default. */
export function startingPortion(food: Portionable & Pick<Food, 'id'>, map: LastPortions): Portion {
  const last = map[food.id]
  if (last && last[1] > 0) {
    const portion = normalizePortion(food, { serving: last[0], quantity: last[1] })
    // A serving that has since been removed from the food reads as weight: start over rather than guess.
    if (portion.serving === last[0] && portion.quantity > 0) return portion
  }
  return defaultPortion(food)
}
