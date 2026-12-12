/**
 * Saved meals: a named set of foods that is added to the diary in one go.
 *
 * A saved meal is stored as a food, so it is searchable, backed up and
 * deleted like any other, and still makes sense to code that only knows
 * foods: its `per100` is the meal's own composition and its one serving is
 * the whole meal. What makes it a meal is the `mealItems` list it carries.
 * Adding a meal logs each item as its own entry.
 *
 * Pure, apart from `addSavedMeal()` and `saveMeal()` at the end.
 */
import { foodsRepo, nutritionRepo } from '@/data/repos'
import type { Day, Food, Macros, MealEntry, MealSlot } from '@/data/types'
import { scaleMacros, sumMacros } from '@/domain/nutrition'
import { round } from '@/domain/units'

/** One food of a saved meal, with what it contained when the meal was saved. */
export interface SavedMealItem {
  /** Absent for an item that was a quick add. */
  foodId?: string
  name: string
  /** Grams (or ml). 0 for a quick-add item. */
  amountG: number
  servingLabel?: string
  macros: Macros
}

export type SavedMeal = Food & { mealItems: SavedMealItem[] }

export function isSavedMeal(food: Food | null | undefined): food is SavedMeal {
  const items = (food as Partial<SavedMeal> | null | undefined)?.mealItems
  return Array.isArray(items) && items.length > 0
}

/** Energy and macros of the whole meal. */
export function mealTotals(items: readonly SavedMealItem[]): Macros {
  return sumMacros(items.map((item) => item.macros))
}

export type SavedMealInput = Pick<Food, 'name' | 'per100' | 'servings' | 'category' | 'isCustom'> & { mealItems: SavedMealItem[] }

/** The food row for a meal made of diary entries. `undefined` when there is nothing to save. */
export function buildSavedMeal(name: string, entries: readonly Pick<MealEntry, 'foodId' | 'name' | 'amountG' | 'servingLabel' | 'macros'>[]): SavedMealInput | undefined {
  if (entries.length === 0) return undefined
  const mealItems: SavedMealItem[] = entries.map((entry) => {
    const item: SavedMealItem = { name: entry.name, amountG: entry.amountG, macros: { ...entry.macros } }
    if (entry.foodId) item.foodId = entry.foodId
    if (entry.servingLabel) item.servingLabel = entry.servingLabel
    return item
  })
  const totals = mealTotals(mealItems)
  // Quick-add items weigh nothing; give the meal a nominal weight so it still has a per-100 composition.
  const grams = mealItems.reduce((sum, item) => sum + item.amountG, 0) || 100
  const per100 = scaleMacros(totals, 100 / grams)
  return {
    name: name.trim() || 'Saved meal',
    category: 'meals',
    isCustom: true,
    per100: {
      ...per100,
      kcal: round(per100.kcal, 1),
      proteinG: round(per100.proteinG, 2),
      carbsG: round(per100.carbsG, 2),
      fatG: round(per100.fatG, 2),
    },
    servings: [{ label: '1 meal', grams: round(grams, 1) }],
    mealItems,
  }
}

/** `Rolled oats, Skyr and 2 more`: what is in a meal, in a line. */
export function describeItems(items: readonly Pick<SavedMealItem, 'name'>[], shown = 2): string {
  const names = items.slice(0, shown).map((item) => item.name)
  const rest = items.length - names.length
  if (rest <= 0) return names.join(', ')
  return `${names.join(', ')} and ${rest} more`
}

/** A name to offer for a meal being saved: its first foods. */
export function suggestMealName(slotLabel: string, entries: readonly Pick<MealEntry, 'name'>[]): string {
  const first = entries[0]?.name.split(',')[0]?.trim()
  return first ? `${slotLabel}: ${first}${entries.length > 1 ? ` + ${entries.length - 1}` : ''}` : slotLabel
}

// --- writing ----------------------------------------------------------------------------

/** Save diary entries as a meal. Resolves to the stored meal, or `undefined` when there were no entries. */
export async function saveMeal(name: string, entries: readonly MealEntry[]): Promise<SavedMeal | undefined> {
  const input = buildSavedMeal(name, entries)
  if (!input) return undefined
  return (await foodsRepo.create(input)) as SavedMeal
}

/**
 * Add every food of a saved meal to a meal of a day. Foods that still exist
 * are logged afresh (so later corrections to the food apply); ones that were
 * deleted, and quick-add items, are added with the values saved in the meal.
 * Resolves to the new entries.
 */
export async function addSavedMeal(meal: SavedMeal, slot: MealSlot, day: Day, now: number = Date.now()): Promise<MealEntry[]> {
  const added: MealEntry[] = []
  for (const [index, item] of meal.mealItems.entries()) {
    const ts = now + index
    const food = item.foodId ? await foodsRepo.get(item.foodId) : undefined
    if (food && item.amountG > 0) {
      const input: Parameters<typeof nutritionRepo.logFood>[0] = { food, amountG: item.amountG, meal: slot, day, ts }
      if (item.servingLabel) input.servingLabel = item.servingLabel
      added.push(await nutritionRepo.logFood(input))
    } else {
      const entry = await nutritionRepo.quickAdd({ name: item.name, macros: item.macros, meal: slot, day, ts })
      // Keep the amount when the food itself is gone, so the entry still reads "150 g".
      added.push(item.amountG > 0 ? await nutritionRepo.updateEntry(entry.id, { amountG: item.amountG, macros: item.macros }) : entry)
    }
  }
  await foodsRepo.update(meal.id, { lastUsedAt: now, useCount: (meal.useCount ?? 0) + 1 }).catch(() => undefined)
  return added
}
