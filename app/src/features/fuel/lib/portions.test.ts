import { describe, expect, it } from 'vitest'
import type { Food } from '@/data/types'
import {
  BY_WEIGHT,
  convertPortion,
  defaultPortion,
  describeAmount,
  formatMass,
  formatQuantity,
  massUnit,
  normalizePortion,
  portionGrams,
  portionLabel,
  portionMacros,
  portionOfEntry,
  quantityStep,
  quickQuantities,
  rememberPortion,
  servingBase,
  startingPortion,
  type LastPortions,
} from './portions'

const food = (overrides: Partial<Food> = {}): Food => ({
  id: 'food-egg',
  name: 'Egg, whole',
  per100: { kcal: 143, proteinG: 12.6, carbsG: 0.7, fatG: 9.5 },
  servings: [{ label: '1 egg', grams: 55 }],
  createdAt: 0,
  updatedAt: 0,
  ...overrides,
})

const rice = food({ id: 'food-rice', name: 'White rice, cooked', servings: [] })
const milk = food({ id: 'food-milk', name: 'Milk', liquid: true, servings: [{ label: '1 glass', grams: 250 }] })

describe('amounts', () => {
  it('turns a portion into grams', () => {
    expect(portionGrams(food(), { serving: 0, quantity: 2 })).toBe(110)
    expect(portionGrams(food(), { serving: BY_WEIGHT, quantity: 80 })).toBe(80)
    expect(portionGrams(rice, { serving: BY_WEIGHT, quantity: 180 })).toBe(180)
  })

  it('reads a serving the food does not have as weight', () => {
    expect(normalizePortion(rice, { serving: 0, quantity: 1.5 })).toEqual({ serving: BY_WEIGHT, quantity: 150 })
    expect(normalizePortion(food(), { serving: 0, quantity: -3 })).toEqual({ serving: 0, quantity: 0 })
    expect(normalizePortion(rice, { serving: BY_WEIGHT, quantity: 99999 }).quantity).toBe(5000)
  })

  it('works out what a portion contains', () => {
    const macros = portionMacros(food(), { serving: 0, quantity: 2 })
    expect(macros.kcal).toBeCloseTo(157.3)
    expect(macros.proteinG).toBeCloseTo(13.86)
  })

  it('starts from one serving, or 100 g', () => {
    expect(defaultPortion(food())).toEqual({ serving: 0, quantity: 1 })
    expect(defaultPortion(rice)).toEqual({ serving: BY_WEIGHT, quantity: 100 })
  })

  it('keeps the amount when the unit changes', () => {
    expect(convertPortion(food(), { serving: 0, quantity: 2 }, BY_WEIGHT)).toEqual({ serving: BY_WEIGHT, quantity: 110 })
    expect(convertPortion(food(), { serving: BY_WEIGHT, quantity: 80 }, 0)).toEqual({ serving: 0, quantity: 1.5 })
    expect(convertPortion(food(), { serving: BY_WEIGHT, quantity: 3 }, 0)).toEqual({ serving: 0, quantity: 0.25 })
  })

  it('offers steps and one-tap amounts that suit the unit', () => {
    expect(quantityStep(food(), 0)).toBe(0.5)
    expect(quantityStep(food(), BY_WEIGHT)).toBe(10)
    expect(quickQuantities(food(), 0)).toEqual([0.5, 1, 1.5, 2, 3])
    expect(quickQuantities(rice, BY_WEIGHT)).toEqual([50, 100, 150, 200, 250])
    expect(quickQuantities(milk, BY_WEIGHT)).toContain(330)
  })
})

describe('wording', () => {
  it('names the unit of mass', () => {
    expect(massUnit(rice)).toBe('g')
    expect(massUnit(milk)).toBe('ml')
    expect(formatMass(150)).toBe('150 g')
    expect(formatMass(2.5)).toBe('2.5 g')
    expect(formatMass(250, true)).toBe('250 ml')
  })

  it('says a count of servings the way it is spoken', () => {
    expect(formatQuantity(2)).toBe('2')
    expect(formatQuantity(0.5)).toBe('½')
    expect(formatQuantity(1.5)).toBe('1½')
    expect(formatQuantity(0.75)).toBe('¾')
    expect(formatQuantity(2.3)).toBe('2.3')
  })

  it('strips the leading one from a serving label', () => {
    expect(servingBase('1 egg')).toBe('egg')
    expect(servingBase('1 can, drained')).toBe('can, drained')
    expect(servingBase('half')).toBe('half')
    expect(servingBase('2 slices')).toBe('2 slices')
  })

  it('labels how an amount was entered', () => {
    expect(portionLabel(food(), { serving: 0, quantity: 1 })).toBe('1 egg')
    expect(portionLabel(food(), { serving: 0, quantity: 2 })).toBe('2 × egg')
    expect(portionLabel(food(), { serving: 0, quantity: 1.5 })).toBe('1½ × egg')
    expect(portionLabel(food(), { serving: BY_WEIGHT, quantity: 80 })).toBeUndefined()
  })

  it('describes an entry in one line', () => {
    expect(describeAmount({ amountG: 110, servingLabel: '2 × egg' })).toBe('2 × egg · 110 g')
    expect(describeAmount({ amountG: 150 })).toBe('150 g')
    expect(describeAmount({ amountG: 250 }, true)).toBe('250 ml')
    expect(describeAmount({ amountG: 0 })).toBe('')
  })

  it('recovers the portion an entry was logged with', () => {
    expect(portionOfEntry(food(), { amountG: 110, servingLabel: '2 × egg' })).toEqual({ serving: 0, quantity: 2 })
    expect(portionOfEntry(food(), { amountG: 55, servingLabel: '1 egg' })).toEqual({ serving: 0, quantity: 1 })
    expect(portionOfEntry(food(), { amountG: 80 })).toEqual({ serving: BY_WEIGHT, quantity: 80 })
    // The serving has gone from the food since: fall back to weight.
    expect(portionOfEntry(rice, { amountG: 160, servingLabel: '1 cup' })).toEqual({ serving: BY_WEIGHT, quantity: 160 })
  })
})

describe('last portions', () => {
  it('remembers the newest portion of each food', () => {
    let map: LastPortions = {}
    map = rememberPortion(map, 'a', { serving: BY_WEIGHT, quantity: 120 })
    map = rememberPortion(map, 'b', { serving: 0, quantity: 2 })
    map = rememberPortion(map, 'a', { serving: BY_WEIGHT, quantity: 150 })
    expect(map).toEqual({ b: [0, 2], a: [BY_WEIGHT, 150] })
    expect(Object.keys(map)).toEqual(['b', 'a'])
  })

  it('drops the oldest past the cap', () => {
    let map: LastPortions = {}
    for (let i = 0; i < 305; i++) map = rememberPortion(map, `f${i}`, { serving: BY_WEIGHT, quantity: 100 })
    expect(Object.keys(map)).toHaveLength(300)
    expect(map.f0).toBeUndefined()
    expect(map.f304).toEqual([BY_WEIGHT, 100])
  })

  it('offers the last portion, or the default', () => {
    expect(startingPortion(food(), { 'food-egg': [0, 3] })).toEqual({ serving: 0, quantity: 3 })
    expect(startingPortion(food(), {})).toEqual({ serving: 0, quantity: 1 })
    // Remembered against a serving the food no longer has.
    expect(startingPortion(rice, { 'food-rice': [0, 2] })).toEqual({ serving: BY_WEIGHT, quantity: 100 })
    expect(startingPortion(rice, { 'food-rice': [BY_WEIGHT, 180] })).toEqual({ serving: BY_WEIGHT, quantity: 180 })
  })
})
