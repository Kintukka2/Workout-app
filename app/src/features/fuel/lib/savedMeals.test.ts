import { beforeEach, describe, expect, it } from 'vitest'
import { foodsRepo, nutritionRepo } from '@/data/repos'
import type { MealEntry } from '@/data/types'
import { resetDb } from '@/test/db'
import { addSavedMeal, buildSavedMeal, describeItems, isSavedMeal, mealTotals, saveMeal, suggestMealName } from './savedMeals'

const entry = (overrides: Partial<MealEntry>): MealEntry => ({
  id: 'e',
  day: '2026-12-11',
  ts: 0,
  meal: 'breakfast',
  name: 'Rolled oats, dry',
  amountG: 80,
  macros: { kcal: 303, proteinG: 10.6, carbsG: 54.2, fatG: 5.2, fiberG: 8.1 },
  createdAt: 0,
  updatedAt: 0,
  ...overrides,
})

describe('building a saved meal', () => {
  const oats = entry({ foodId: 'food-oats' })
  const skyr = entry({ foodId: 'food-skyr', name: 'Skyr, plain', amountG: 170, servingLabel: '1 pot', macros: { kcal: 107, proteinG: 18.7, carbsG: 6.8, fatG: 0.3 } })

  it('keeps each item and makes the whole meal one serving', () => {
    const meal = buildSavedMeal('  Usual breakfast ', [oats, skyr])
    expect(meal?.name).toBe('Usual breakfast')
    expect(meal?.category).toBe('meals')
    expect(meal?.servings).toEqual([{ label: '1 meal', grams: 250 }])
    expect(meal?.mealItems).toEqual([
      { foodId: 'food-oats', name: 'Rolled oats, dry', amountG: 80, macros: oats.macros },
      { foodId: 'food-skyr', name: 'Skyr, plain', amountG: 170, servingLabel: '1 pot', macros: skyr.macros },
    ])
    // 410 kcal in 250 g.
    expect(meal?.per100.kcal).toBe(164)
    expect(mealTotals(meal!.mealItems).proteinG).toBeCloseTo(29.3)
  })

  it('gives a meal of quick adds a nominal weight', () => {
    const meal = buildSavedMeal('Shake', [entry({ name: 'Quick add', amountG: 0, macros: { kcal: 380, proteinG: 40, carbsG: 30, fatG: 10 } })])
    expect(meal?.servings[0]?.grams).toBe(100)
    expect(meal?.per100.kcal).toBe(380)
    expect(meal?.mealItems[0]?.foodId).toBeUndefined()
  })

  it('has nothing to save without entries', () => {
    expect(buildSavedMeal('Empty', [])).toBeUndefined()
  })

  it('tells a saved meal from a plain food', () => {
    expect(isSavedMeal({ ...buildSavedMeal('x', [oats])!, id: 'm', createdAt: 0, updatedAt: 0 })).toBe(true)
    expect(isSavedMeal({ id: 'f', name: 'Egg', per100: oats.macros, servings: [], createdAt: 0, updatedAt: 0 })).toBe(false)
    expect(isSavedMeal(null)).toBe(false)
  })

  it('describes and names a meal', () => {
    expect(describeItems([{ name: 'Oats' }, { name: 'Skyr' }, { name: 'Banana' }, { name: 'Honey' }])).toBe('Oats, Skyr and 2 more')
    expect(describeItems([{ name: 'Oats' }, { name: 'Skyr' }])).toBe('Oats, Skyr')
    expect(suggestMealName('Breakfast', [oats, skyr])).toBe('Breakfast: Rolled oats + 1')
    expect(suggestMealName('Lunch', [])).toBe('Lunch')
  })
})

describe('saving and adding', () => {
  beforeEach(resetDb)

  it('adds every food of a meal as its own entry', async () => {
    const oats = await foodsRepo.create({ name: 'Rolled oats, dry', per100: { kcal: 379, proteinG: 13.2, carbsG: 67.7, fatG: 6.5 } })
    const gone = await foodsRepo.create({ name: 'Seasonal jam', per100: { kcal: 250, proteinG: 0.4, carbsG: 60, fatG: 0.1 } })
    await nutritionRepo.logFood({ food: oats, amountG: 80, meal: 'breakfast', day: '2026-12-11', servingLabel: '1 bowl' })
    await nutritionRepo.logFood({ food: gone, amountG: 20, meal: 'breakfast', day: '2026-12-11' })
    await nutritionRepo.quickAdd({ name: 'Coffee with milk', macros: { kcal: 40, proteinG: 2, carbsG: 3, fatG: 2 }, meal: 'breakfast', day: '2026-12-11' })

    const meal = await saveMeal('Usual breakfast', await nutritionRepo.entriesForDay('2026-12-11'))
    expect(isSavedMeal(meal)).toBe(true)
    expect(isSavedMeal(await foodsRepo.get(meal!.id))).toBe(true)

    // The oats are corrected and the jam is deleted before the meal is used again.
    await foodsRepo.update(oats.id, { per100: { kcal: 400, proteinG: 13.2, carbsG: 67.7, fatG: 6.5 } })
    await foodsRepo.remove(gone.id)

    const added = await addSavedMeal(meal!, 'snack', '2026-12-12', 5_000)
    expect(added.map((e) => e.name)).toEqual(['Rolled oats, dry', 'Seasonal jam', 'Coffee with milk'])
    expect(added.every((e) => e.day === '2026-12-12' && e.meal === 'snack')).toBe(true)
    expect(added[0]).toMatchObject({ foodId: oats.id, amountG: 80, servingLabel: '1 bowl' })
    expect(added[0]?.macros.kcal).toBeCloseTo(320) // the corrected food
    expect(added[1]).toMatchObject({ amountG: 20 })
    expect(added[1]?.foodId).toBeUndefined()
    expect(added[1]?.macros.kcal).toBeCloseTo(50) // as saved
    expect(added[2]).toMatchObject({ amountG: 0, macros: { kcal: 40 } })

    const day = await nutritionRepo.day('2026-12-12')
    expect(day.meals.snack.entries).toHaveLength(3)
    expect((await foodsRepo.get(meal!.id))?.useCount).toBe(1)
  })

  it('saves nothing from an empty meal', async () => {
    expect(await saveMeal('Nothing', [])).toBeUndefined()
  })
})
