import { beforeEach, describe, expect, it } from 'vitest'
import { foodsRepo, nutritionRepo } from '@/data/repos'
import { toDay } from '@/domain/dates'
import { resetDb } from '@/test/db'
import { findFoodByBarcode, isUnsavedFood, laterThan, logPortion, nextEntryTime, removeEntries, restoreEntry, saveProduct, timeOnDay } from './entries'
import { parseProduct, productAsFood } from './off'
import { BY_WEIGHT } from './portions'

const product = parseProduct({
  code: '4000000000013',
  product_name: 'Skyr natural',
  brands: 'Nordic Dairy',
  serving_size: '1 pot (150 g)',
  serving_quantity: 150,
  nutriments: { 'energy-kcal_100g': 62, proteins_100g: 11, carbohydrates_100g: 4, fat_100g: 0.2 },
})!

describe('diary writes', () => {
  beforeEach(resetDb)

  it('stamps another day with the present clock time on that day', () => {
    const now = new Date(2026, 11, 12, 9, 14, 30, 250)
    expect(timeOnDay('2026-12-12', now)).toBeUndefined()
    const ts = timeOnDay('2026-12-10', now) as number
    expect(toDay(ts)).toBe('2026-12-10')
    expect(new Date(ts).getHours()).toBe(9)
    expect(new Date(ts).getMinutes()).toBe(14)
    expect(ts % 1000).toBe(250)
  })

  it('times a new entry after what the day already has', async () => {
    const day = '2026-12-10'
    const morning = new Date(2026, 11, 12, 9, 0)
    expect(toDay(await nextEntryTime(day, morning))).toBe(day)
    // The day already has a dinner logged at 19:10.
    const dinner = await nutritionRepo.quickAdd({ name: 'Dinner', macros: { kcal: 700, proteinG: 40, carbsG: 70, fatG: 25 }, meal: 'dinner', day, ts: new Date(2026, 11, 10, 19, 10).getTime() })
    expect(await nextEntryTime(day, morning)).toBe(dinner.ts + 1)
    expect(laterThan(100, undefined)).toBe(100)
    expect(laterThan(100, 50)).toBe(100)
    expect(laterThan(100, 100)).toBe(101)
  })

  it('logs a portion of a saved food with how it was entered', async () => {
    const egg = await foodsRepo.create({ name: 'Egg, whole', per100: { kcal: 143, proteinG: 12.6, carbsG: 0.7, fatG: 9.5 }, servings: [{ label: '1 egg', grams: 55 }] })
    const entry = await logPortion({ food: egg, portion: { serving: 0, quantity: 2 }, meal: 'breakfast', day: '2026-12-10' })
    expect(entry).toMatchObject({ day: '2026-12-10', meal: 'breakfast', amountG: 110, servingLabel: '2 × egg', foodId: egg.id })
    expect(toDay(entry.ts)).toBe('2026-12-10')
    const byWeight = await logPortion({ food: egg, portion: { serving: BY_WEIGHT, quantity: 80 }, meal: 'lunch', day: '2026-12-10' })
    expect(byWeight.servingLabel).toBeUndefined()
    expect(byWeight.amountG).toBe(80)
  })

  it('saves an online product once, the first time it is logged', async () => {
    const transient = productAsFood(product)
    expect(isUnsavedFood(transient)).toBe(true)
    expect(await findFoodByBarcode('4000000000013')).toBeUndefined()

    const first = await logPortion({ food: transient, product, portion: { serving: 0, quantity: 1 }, meal: 'snack', day: toDay() })
    const saved = await findFoodByBarcode('4000000000013')
    expect(saved).toMatchObject({ name: 'Skyr natural', brand: 'Nordic Dairy', isCustom: false, useCount: 1 })
    expect(isUnsavedFood(saved!)).toBe(false)
    expect(first.foodId).toBe(saved!.id)
    expect(first.amountG).toBe(150)

    await logPortion({ food: transient, product, portion: { serving: BY_WEIGHT, quantity: 100 }, meal: 'snack', day: toDay() })
    expect((await foodsRepo.list()).filter((f) => f.barcode === '4000000000013')).toHaveLength(1)
    expect((await saveProduct(product)).id).toBe(saved!.id)
  })

  it('finds a food saved under either form of a UPC', async () => {
    const food = await foodsRepo.create({ name: 'Cereal', per100: { kcal: 380, proteinG: 8, carbsG: 80, fatG: 2 }, barcode: '0036000291452' })
    expect((await findFoodByBarcode('036000291452'))?.id).toBe(food.id)
    expect((await findFoodByBarcode('0036000291452'))?.id).toBe(food.id)
  })

  it('puts a removed entry back as it was', async () => {
    const egg = await foodsRepo.create({ name: 'Egg, whole', per100: { kcal: 143, proteinG: 12.6, carbsG: 0.7, fatG: 9.5 }, servings: [{ label: '1 egg', grams: 55 }] })
    const entry = await logPortion({ food: egg, portion: { serving: 0, quantity: 2 }, meal: 'breakfast', day: '2026-12-10' })
    const quick = await nutritionRepo.quickAdd({ name: 'Flat white', macros: { kcal: 120, proteinG: 6, carbsG: 9, fatG: 6 }, meal: 'breakfast', day: '2026-12-10' })
    await removeEntries([entry, quick])
    expect(await nutritionRepo.entriesForDay('2026-12-10')).toHaveLength(0)

    const restored = await restoreEntry(entry)
    expect(restored).toMatchObject({ foodId: egg.id, amountG: 110, servingLabel: '2 × egg', meal: 'breakfast', day: '2026-12-10', ts: entry.ts })
    expect(restored.macros).toEqual(entry.macros)
    expect(await restoreEntry(quick)).toMatchObject({ name: 'Flat white', amountG: 0, macros: quick.macros })
    // Putting an entry back does not count as eating the food again.
    expect((await foodsRepo.get(egg.id))?.useCount).toBe(1)
  })
})
