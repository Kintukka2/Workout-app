import { describe, expect, it } from 'vitest'
import type { NutritionTargets } from '@/data/types'
import {
  dayTargets,
  dayTypeOf,
  energyShares,
  goalKind,
  kcalPerDayToRate,
  planOf,
  planTargets,
  rateShareOfBodyWeight,
  rateToKcalPerDay,
  signedRate,
  splitTargets,
  storedGoal,
  suggestTrainingWeekdays,
  targetsOn,
  type FuelTargets,
} from './plan'

const row = (overrides: Partial<FuelTargets> = {}): FuelTargets => ({
  id: 't1',
  effectiveFrom: '2026-12-01',
  kcal: 2800,
  proteinG: 180,
  carbsG: 320,
  fatG: 80,
  createdAt: 0,
  ...overrides,
})

describe('rate and goal', () => {
  it('turns a weekly rate into daily energy and back', () => {
    expect(rateToKcalPerDay(-0.5)).toBeCloseTo(-550)
    expect(rateToKcalPerDay(0.25)).toBeCloseTo(275)
    expect(kcalPerDayToRate(rateToKcalPerDay(0.35))).toBeCloseTo(0.35)
  })

  it('names the goal of a rate', () => {
    expect(goalKind(-0.5)).toBe('cut')
    expect(goalKind(0)).toBe('maintain')
    expect(goalKind(0.02)).toBe('maintain')
    expect(goalKind(0.25)).toBe('gain')
    expect(storedGoal(-0.4)).toBe('cut')
    expect(storedGoal(0)).toBe('maintain')
    expect(storedGoal(0.25)).toBe('lean_bulk')
    expect(storedGoal(0.45)).toBe('bulk')
  })

  it('signs and clamps a magnitude for the goal', () => {
    expect(signedRate('cut', 0.5)).toBe(-0.5)
    expect(signedRate('cut', 3)).toBe(-1)
    expect(signedRate('gain', 0.01)).toBe(0.05)
    expect(signedRate('maintain', 0.7)).toBe(0)
  })

  it('expresses a rate as a share of body weight', () => {
    expect(rateShareOfBodyWeight(-0.8, 80)).toBeCloseTo(0.01)
    expect(rateShareOfBodyWeight(0.5, 0)).toBe(0)
  })
})

describe('planTargets', () => {
  it('adds the rate to maintenance and splits the macros', () => {
    const t = planTargets({ tdeeKcal: 2800, weightKg: 80, rateKgPerWeek: -0.5, proteinGPerKg: 2.2, fatShare: 0.25 })
    expect(t.kcal).toBe(2250)
    expect(t.proteinG).toBe(176)
    expect(t.fatG).toBe(63) // a quarter of 2250 kcal
    // Carbohydrate is what is left.
    expect(t.carbsG).toBe(Math.round((2250 - 176 * 4 - 62.5 * 9) / 4))
    expect(t.fiberG).toBe(32)
    expect(t.waterMl).toBe(2800)
  })

  it('maintains at maintenance', () => {
    expect(planTargets({ tdeeKcal: 2600, weightKg: 70, rateKgPerWeek: 0, proteinGPerKg: 1.8, fatShare: 0.3 }).kcal).toBe(2600)
  })

  it('never goes below zero energy or carbohydrate', () => {
    const t = planTargets({ tdeeKcal: 900, weightKg: 100, rateKgPerWeek: -1, proteinGPerKg: 3, fatShare: 0.45 })
    expect(t.kcal).toBe(0)
    expect(t.carbsG).toBe(0)
  })

  it('reports the energy share of each macro', () => {
    const shares = energyShares({ kcal: 2000, proteinG: 150, carbsG: 200, fatG: 67 })
    expect(shares.protein).toBeCloseTo(0.3)
    expect(shares.carbs).toBeCloseTo(0.4)
    expect(shares.fat).toBeCloseTo(0.3015)
    expect(energyShares({ kcal: 0, proteinG: 10, carbsG: 10, fatG: 10 })).toEqual({ protein: 0, carbs: 0, fat: 0 })
  })
})

describe('planOf', () => {
  it('returns the stored plan when there is one', () => {
    const plan = { rateKgPerWeek: -0.5, proteinGPerKg: 2.2, fatShare: 0.25, weightKg: 82, tdeeSource: 'adaptive' as const }
    expect(planOf(row({ plan }), 90)).toBe(plan)
  })

  it('infers the inputs of a row saved without a plan', () => {
    const plan = planOf(row({ kcal: 2950, proteinG: 175, carbsG: 375, fatG: 85, tdeeKcal: 2750, goal: 'lean_bulk' }), 83.3)
    expect(plan.rateKgPerWeek).toBeCloseTo(0.2)
    expect(plan.proteinGPerKg).toBe(2.1)
    expect(plan.fatShare).toBe(0.26)
    expect(plan.weightKg).toBe(83.3)
    expect(plan.tdeeSource).toBe('manual')
    expect(plan.split).toBeUndefined()
  })

  it('falls back to the goal when maintenance or weight is unknown', () => {
    const plan = planOf(row({ goal: 'cut', tdeeKcal: undefined }), undefined)
    expect(plan.rateKgPerWeek).toBe(-0.5)
    expect(plan.proteinGPerKg).toBe(2.2)
    expect(plan.weightKg).toBe(0)
  })
})

describe('training and rest days', () => {
  const base = { kcal: 2800, proteinG: 180, carbsG: 320, fatG: 80 }

  it('keeps the weekly total and moves only carbohydrate', () => {
    const split = { differenceKcal: 350, trainingWeekdays: [1, 2, 4, 5] }
    const { training, rest } = splitTargets(base, split)
    expect(training.kcal - rest.kcal).toBe(350)
    expect(training.kcal * 4 + rest.kcal * 3).toBeCloseTo(base.kcal * 7, -2)
    expect(training.proteinG).toBe(180)
    expect(rest.fatG).toBe(80)
    expect(training.carbsG).toBeGreaterThan(base.carbsG)
    expect(rest.carbsG).toBeLessThan(base.carbsG)
    expect((training.carbsG - rest.carbsG) * 4).toBeCloseTo(350, -1)
  })

  it('has nothing to contrast with no training days or seven', () => {
    expect(splitTargets(base, { differenceKcal: 300, trainingWeekdays: [] })).toEqual({ training: base, rest: base })
    expect(splitTargets(base, { differenceKcal: 300, trainingWeekdays: [0, 1, 2, 3, 4, 5, 6] }).rest).toEqual(base)
  })

  it('never takes rest-day carbohydrate below zero', () => {
    const lowCarb = { kcal: 1800, proteinG: 200, carbsG: 30, fatG: 98 }
    const { training, rest } = splitTargets(lowCarb, { differenceKcal: 800, trainingWeekdays: [1, 3, 5] })
    expect(rest.carbsG).toBe(0)
    expect(training.kcal * 3 + rest.kcal * 4).toBeCloseTo(lowCarb.kcal * 7, -2)
  })

  it('counts planned weekdays and logged workouts as training days', () => {
    const split = { differenceKcal: 300, trainingWeekdays: [1, 4] } // Monday, Thursday
    expect(dayTypeOf('2026-12-07', split, new Set())).toBe('training') // a Monday
    expect(dayTypeOf('2026-12-08', split, new Set())).toBe('rest')
    expect(dayTypeOf('2026-12-08', split, new Set(['2026-12-08']))).toBe('training')
    expect(dayTypeOf('2026-12-08', undefined, new Set(['2026-12-08']))).toBeUndefined()
  })

  it('resolves the targets of one day', () => {
    const plain = dayTargets(row({ fiberG: 38, waterMl: 3000 }), '2026-12-08')
    expect(plain).toMatchObject({ kcal: 2800, carbsG: 320, fiberG: 38, waterMl: 3000 })
    expect(plain?.dayType).toBeUndefined()

    const plan = {
      rateKgPerWeek: 0,
      proteinGPerKg: 2.2,
      fatShare: 0.25,
      weightKg: 82,
      tdeeSource: 'manual' as const,
      split: { differenceKcal: 350, trainingWeekdays: [1, 2, 4, 5] },
    }
    const training = dayTargets(row({ plan }), '2026-12-07')
    const rest = dayTargets(row({ plan }), '2026-12-09')
    expect(training?.dayType).toBe('training')
    expect(rest?.dayType).toBe('rest')
    expect((training?.kcal ?? 0) - (rest?.kcal ?? 0)).toBe(350)
    expect(dayTargets(null, '2026-12-07')).toBeUndefined()
  })

  it('suggests the weekdays trained on most', () => {
    // Mondays and Thursdays three times, one Saturday.
    const days = ['2026-11-16', '2026-11-19', '2026-11-23', '2026-11-26', '2026-11-30', '2026-12-03', '2026-12-05']
    expect(suggestTrainingWeekdays(days, 2)).toEqual([1, 4])
    expect(suggestTrainingWeekdays(days, 3)).toEqual([1, 4, 6])
    expect(suggestTrainingWeekdays([], 4)).toEqual([1, 2, 4, 5])
    expect(suggestTrainingWeekdays([], 0)).toEqual([1, 3, 5])
  })
})

describe('targetsOn', () => {
  it('picks the latest row that has started', () => {
    const history: Pick<NutritionTargets, 'effectiveFrom'>[] = [
      { effectiveFrom: '2026-12-01' },
      { effectiveFrom: '2026-09-01' },
      { effectiveFrom: '2026-03-10' },
    ]
    expect(targetsOn(history, '2026-12-12')?.effectiveFrom).toBe('2026-12-01')
    expect(targetsOn(history, '2026-11-30')?.effectiveFrom).toBe('2026-09-01')
    expect(targetsOn(history, '2026-03-10')?.effectiveFrom).toBe('2026-03-10')
    expect(targetsOn(history, '2026-01-01')).toBeUndefined()
  })
})
