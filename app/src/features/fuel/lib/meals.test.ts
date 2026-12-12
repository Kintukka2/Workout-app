import { describe, expect, it } from 'vitest'
import type { MealEntry, NutritionDay } from '@/data/types'
import { emptyMacros } from '@/domain/nutrition'
import { isMealSlot, macroLine, slotForTime, suggestSlot } from './meals'

const at = (hours: number, minutes = 0) => new Date(2026, 11, 12, hours, minutes)

const meals = (filled: string[]): NutritionDay['meals'] => {
  const slot = (name: string) => ({ entries: filled.includes(name) ? [{ id: name } as MealEntry] : [], totals: emptyMacros() })
  return { breakfast: slot('breakfast'), lunch: slot('lunch'), dinner: slot('dinner'), snack: slot('snack') }
}

describe('meal slots', () => {
  it('follows the clock', () => {
    expect(slotForTime(at(7, 30))).toBe('breakfast')
    expect(slotForTime(at(10, 29))).toBe('breakfast')
    expect(slotForTime(at(10, 30))).toBe('lunch')
    expect(slotForTime(at(14, 59))).toBe('lunch')
    expect(slotForTime(at(16))).toBe('snack')
    expect(slotForTime(at(19))).toBe('dinner')
    expect(slotForTime(at(22, 30))).toBe('snack')
    expect(slotForTime(at(2))).toBe('snack')
  })

  it('starts another day at its first empty meal', () => {
    expect(suggestSlot(true, at(19), meals([]))).toBe('dinner')
    expect(suggestSlot(false, at(19), meals([]))).toBe('breakfast')
    expect(suggestSlot(false, at(19), meals(['breakfast']))).toBe('lunch')
    expect(suggestSlot(false, at(19), meals(['breakfast', 'lunch', 'dinner']))).toBe('snack')
    expect(suggestSlot(false, at(19))).toBe('breakfast')
  })

  it('recognises a slot name', () => {
    expect(isMealSlot('lunch')).toBe(true)
    expect(isMealSlot('brunch')).toBe(false)
    expect(isMealSlot(null)).toBe(false)
  })

  it('writes the macros of a row', () => {
    expect(macroLine({ proteinG: 46.5, carbsG: 0, fatG: 5.4 })).toBe('P 47 · C 0 · F 5')
  })
})
