/**
 * Meal slots: which one a new entry goes to, and how entries read in a row. Pure.
 */
import { MEAL_SLOTS, type Day, type Macros, type MealSlot, type NutritionDay } from '@/data/types'
import { formatGrams } from '@/ui/format'

export function isMealSlot(value: unknown): value is MealSlot {
  return typeof value === 'string' && (MEAL_SLOTS as readonly string[]).includes(value)
}

/** The meal a clock time belongs to: breakfast until 10:30, lunch until 15:00, dinner from 17:30 to 21:30, snacks otherwise. */
export function slotForTime(date: Date): MealSlot {
  const minutes = date.getHours() * 60 + date.getMinutes()
  if (minutes >= 4 * 60 && minutes < 10 * 60 + 30) return 'breakfast'
  if (minutes >= 10 * 60 + 30 && minutes < 15 * 60) return 'lunch'
  if (minutes >= 17 * 60 + 30 && minutes < 21 * 60 + 30) return 'dinner'
  return 'snack'
}

/**
 * Where "Add food" should start. Today it follows the clock; for another day
 * it is the first main meal that is still empty, then snacks.
 */
export function suggestSlot(isToday: boolean, now: Date, meals?: NutritionDay['meals']): MealSlot {
  if (isToday) return slotForTime(now)
  if (!meals) return 'breakfast'
  return (['breakfast', 'lunch', 'dinner'] as const).find((slot) => meals[slot].entries.length === 0) ?? 'snack'
}

/** `P 47 · C 0 · F 5`: the macros of a row, in grams. */
export function macroLine(macros: Pick<Macros, 'proteinG' | 'carbsG' | 'fatG'>): string {
  const g = (value: number): string => formatGrams(value, { unit: false, maxDecimals: 0 })
  return `P ${g(macros.proteinG)} · C ${g(macros.carbsG)} · F ${g(macros.fatG)}`
}

/** Lower-case name of a slot for sentences: "Added to lunch". */
export const SLOT_WORDS: Record<MealSlot, string> = {
  breakfast: 'breakfast',
  lunch: 'lunch',
  dinner: 'dinner',
  snack: 'snacks',
}

/** Path of the add screen for a day, optionally for one meal of it. */
export function addFoodPath(day: Day, meal?: MealSlot, extra?: Record<string, string>): string {
  const params = new URLSearchParams({ day })
  if (meal) params.set('meal', meal)
  for (const [key, value] of Object.entries(extra ?? {})) params.set(key, value)
  return `/fuel/add?${params.toString()}`
}
