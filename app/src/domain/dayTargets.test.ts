import { describe, expect, it } from 'vitest'
import { dayTypeOf, splitTargets, targetsForDay, uniqueWeekdays, type DaySplit, type MacroSet } from './dayTargets'

const base: MacroSet = { kcal: 2800, proteinG: 170, carbsG: 350, fatG: 80 }
// Monday, Tuesday, Thursday, Friday.
const split: DaySplit = { differenceKcal: 350, trainingWeekdays: [1, 2, 4, 5] }

describe('splitTargets', () => {
  it('keeps the weekly energy what seven base days would be', () => {
    const { training, rest } = splitTargets(base, split)
    expect(training.kcal).toBeGreaterThan(rest.kcal)
    const week = training.kcal * 4 + rest.kcal * 3
    // Each day is rounded to 10 kcal, so the week may be off by a few.
    expect(Math.abs(week - base.kcal * 7)).toBeLessThanOrEqual(35)
    expect(training.kcal - rest.kcal).toBeGreaterThanOrEqual(340)
    expect(training.kcal - rest.kcal).toBeLessThanOrEqual(360)
  })

  it('moves only carbohydrate', () => {
    const { training, rest } = splitTargets(base, split)
    expect(training.proteinG).toBe(base.proteinG)
    expect(rest.proteinG).toBe(base.proteinG)
    expect(training.fatG).toBe(base.fatG)
    expect(rest.fatG).toBe(base.fatG)
    expect(training.carbsG).toBeGreaterThan(base.carbsG)
    expect(rest.carbsG).toBeLessThan(base.carbsG)
  })

  it('has nothing to contrast with no training days, seven, or no difference', () => {
    for (const s of [
      { differenceKcal: 300, trainingWeekdays: [] },
      { differenceKcal: 300, trainingWeekdays: [0, 1, 2, 3, 4, 5, 6] },
      { differenceKcal: 0, trainingWeekdays: [1, 3, 5] },
    ]) {
      expect(splitTargets(base, s)).toEqual({ training: base, rest: base })
    }
  })

  it('never takes more carbohydrate from a rest day than the base has', () => {
    const lowCarb: MacroSet = { kcal: 1800, proteinG: 180, carbsG: 20, fatG: 110 }
    const { rest } = splitTargets(lowCarb, { differenceKcal: 800, trainingWeekdays: [1, 3, 5] })
    expect(rest.carbsG).toBeGreaterThanOrEqual(0)
  })
})

describe('dayTypeOf', () => {
  it('is undefined without a split', () => {
    expect(dayTypeOf('2026-12-14', undefined, new Set())).toBeUndefined()
  })

  it('follows the planned weekdays', () => {
    expect(dayTypeOf('2026-12-14', split, new Set())).toBe('training') // Monday
    expect(dayTypeOf('2026-12-16', split, new Set())).toBe('rest') // Wednesday
  })

  it('counts any day with a logged workout as a training day', () => {
    expect(dayTypeOf('2026-12-16', split, new Set(['2026-12-16']))).toBe('training')
  })
})

describe('targetsForDay', () => {
  it('returns the base when the row has no split', () => {
    expect(targetsForDay(base, '2026-12-14')).toEqual(base)
    expect(targetsForDay({ ...base, plan: {} }, '2026-12-14')).toEqual(base)
  })

  it('returns the training or rest set and says which', () => {
    const row = { ...base, plan: { split } }
    const sets = splitTargets(base, split)
    expect(targetsForDay(row, '2026-12-14')).toEqual({ ...sets.training, dayType: 'training' })
    expect(targetsForDay(row, '2026-12-16')).toEqual({ ...sets.rest, dayType: 'rest' })
    expect(targetsForDay(row, '2026-12-16', new Set(['2026-12-16']))).toEqual({ ...sets.training, dayType: 'training' })
  })
})

describe('uniqueWeekdays', () => {
  it('drops repeats and anything that is not a weekday', () => {
    expect(uniqueWeekdays([5, 1, 1, 7, -1, 2.5, 0])).toEqual([0, 1, 5])
  })
})

describe('defaultWaterGoalMl', () => {
  it('is 35 ml per kg, rounded to 50 ml', async () => {
    const { defaultWaterGoalMl } = await import('./nutrition')
    expect(defaultWaterGoalMl(82.4)).toBe(2900)
    expect(defaultWaterGoalMl(60)).toBe(2100)
  })

  it('falls back to 2.5 litres without a weight', async () => {
    const { defaultWaterGoalMl } = await import('./nutrition')
    expect(defaultWaterGoalMl(undefined)).toBe(2500)
    expect(defaultWaterGoalMl(null)).toBe(2500)
    expect(defaultWaterGoalMl(0)).toBe(2500)
  })
})
