// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Macros } from '@/data/types'
import { addDays } from './dates'
import {
  ACTIVITY_FACTORS,
  adaptiveTdee,
  bmrKatchMcArdle,
  bmrMifflinStJeor,
  emptyMacros,
  estimateBmr,
  macroSplit,
  macrosForAmount,
  macrosToKcal,
  macroTargets,
  scaleMacros,
  sumMacros,
  targetProgress,
  tdeeFromBmr,
  type EnergyDay,
} from './nutrition'

describe('resting energy', () => {
  it('computes Mifflin-St Jeor for both sexes', () => {
    // 10 * 80 + 6.25 * 180 - 5 * 30 = 1775
    expect(bmrMifflinStJeor({ sex: 'male', weightKg: 80, heightCm: 180, ageYears: 30 })).toBe(1780)
    expect(bmrMifflinStJeor({ sex: 'female', weightKg: 80, heightCm: 180, ageYears: 30 })).toBe(1614)
    expect(bmrMifflinStJeor({ sex: 'female', weightKg: 60, heightCm: 165, ageYears: 40 })).toBeCloseTo(1270.25, 6)
  })

  it('computes Katch-McArdle', () => {
    expect(bmrKatchMcArdle(65)).toBeCloseTo(1774, 6)
    expect(bmrKatchMcArdle(50)).toBeCloseTo(1450, 6)
  })

  it('prefers Katch-McArdle when lean mass is known', () => {
    expect(estimateBmr({ sex: 'male', weightKg: 80, heightCm: 180, ageYears: 30, leanMassKg: 65 })).toEqual({
      kcal: 1774,
      method: 'katch_mcardle',
    })
    expect(estimateBmr({ leanMassKg: 65 })?.method).toBe('katch_mcardle')
    expect(estimateBmr({ sex: 'male', weightKg: 80, heightCm: 180, ageYears: 30 })).toEqual({
      kcal: 1780,
      method: 'mifflin_st_jeor',
    })
  })

  it('returns nothing without enough information', () => {
    expect(estimateBmr({})).toBeUndefined()
    expect(estimateBmr({ sex: 'male', weightKg: 80 })).toBeUndefined()
    expect(estimateBmr({ weightKg: 80, heightCm: 180, ageYears: 30 })).toBeUndefined()
    expect(estimateBmr({ leanMassKg: 0, sex: 'male', weightKg: 80 })).toBeUndefined()
  })

  it('scales by activity level', () => {
    expect(tdeeFromBmr(1800, 'sedentary')).toBeCloseTo(2160, 6)
    expect(tdeeFromBmr(1800)).toBeCloseTo(2790, 6)
    expect(tdeeFromBmr(1800, 'very_active')).toBeCloseTo(3420, 6)
    const factors = Object.values(ACTIVITY_FACTORS)
    expect([...factors].sort((a, b) => a - b)).toEqual(factors)
  })
})

describe('macro targets', () => {
  it('sets maintenance targets', () => {
    const targets = macroTargets({ tdeeKcal: 2800, weightKg: 80, goal: 'maintain' })
    expect(targets.kcal).toBe(2800)
    expect(targets.proteinG).toBe(144)
    // A quarter of energy from fat.
    expect(targets.fatG).toBe(78)
    // The rest: (2800 - 144*4 - 77.8*9) / 4
    expect(targets.carbsG).toBe(381)
    expect(targets.fiberG).toBe(39)
    expect(targets.waterMl).toBe(2800)
  })

  it('cuts energy and raises protein on a cut', () => {
    const cut = macroTargets({ tdeeKcal: 2800, weightKg: 80, goal: 'cut' })
    expect(cut.kcal).toBe(2240)
    expect(cut.proteinG).toBe(176)
    const bulk = macroTargets({ tdeeKcal: 2800, weightKg: 80, goal: 'bulk' })
    expect(bulk.kcal).toBe(3300)
    expect(macroTargets({ tdeeKcal: 2800, weightKg: 80, goal: 'lean_bulk' }).kcal).toBe(3080)
    expect(macroTargets({ tdeeKcal: 2800, weightKg: 80, goal: 'recomp' }).kcal).toBe(2520)
  })

  it('adds up to the energy target', () => {
    for (const goal of ['cut', 'maintain', 'lean_bulk', 'bulk', 'recomp'] as const) {
      const t = macroTargets({ tdeeKcal: 2600, weightKg: 75, goal })
      expect(Math.abs(macrosToKcal(t) - t.kcal)).toBeLessThan(15)
    }
  })

  it('keeps a floor under fat and never goes negative on carbs', () => {
    const low = macroTargets({ tdeeKcal: 1200, weightKg: 100, goal: 'cut', fatShare: 0.1 })
    expect(low.fatG).toBe(60)
    expect(low.carbsG).toBe(0)
  })

  it('accepts a custom protein level and fat share', () => {
    const t = macroTargets({ tdeeKcal: 2800, weightKg: 80, goal: 'maintain', proteinGPerKg: 2.5, fatShare: 0.35 })
    expect(t.proteinG).toBe(200)
    expect(t.fatG).toBe(109)
  })
})

describe('macro arithmetic', () => {
  const chicken: Macros = { kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6 }
  const oats: Macros = { kcal: 389, proteinG: 16.9, carbsG: 66.3, fatG: 6.9, fiberG: 10.6 }

  it('converts macros to energy', () => {
    expect(macrosToKcal({ proteinG: 10, carbsG: 20, fatG: 5 })).toBe(165)
  })

  it('scales to an amount', () => {
    const portion = macrosForAmount(chicken, 150)
    expect(portion.kcal).toBeCloseTo(247.5, 6)
    expect(portion.proteinG).toBeCloseTo(46.5, 6)
    expect(portion.fiberG).toBeUndefined()
    expect(macrosForAmount(oats, 50).fiberG).toBeCloseTo(5.3, 6)
    expect(scaleMacros(chicken, 0)).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 })
  })

  it('sums, keeping optional nutrients only when present', () => {
    expect(sumMacros([])).toEqual(emptyMacros())
    const total = sumMacros([chicken, oats])
    expect(total.kcal).toBe(554)
    expect(total.proteinG).toBeCloseTo(47.9, 6)
    expect(total.fiberG).toBeCloseTo(10.6, 6)
    expect(total.sugarG).toBeUndefined()
    expect(sumMacros([chicken]).fiberG).toBeUndefined()
  })

  it('splits energy between macros', () => {
    const split = macroSplit({ proteinG: 100, carbsG: 200, fatG: 44.44 })
    expect(split.protein + split.carbs + split.fat).toBeCloseTo(1, 9)
    expect(split.carbs).toBeCloseTo(0.5, 2)
    expect(macroSplit({ proteinG: 0, carbsG: 0, fatG: 0 })).toEqual({ protein: 0, carbs: 0, fat: 0 })
  })

  it('reports progress toward a target', () => {
    expect(targetProgress(90, 180)).toBe(0.5)
    expect(targetProgress(200, 180)).toBeCloseTo(1.111, 3)
    expect(targetProgress(90, undefined)).toBe(0)
    expect(targetProgress(90, 0)).toBe(0)
  })
})

describe('adaptiveTdee', () => {
  const START = '2026-03-01'
  /** `n` days eating `kcal` while weight moves `kgPerDay`, with optional noise on the scale. */
  function record(n: number, kcal: number, kgPerDay: number, noise: (i: number) => number = () => 0): EnergyDay[] {
    return Array.from({ length: n }, (_, i) => ({
      day: addDays(START, i),
      intakeKcal: kcal,
      weightKg: 80 + kgPerDay * i + noise(i),
    }))
  }

  it('equals intake when weight is stable', () => {
    const result = adaptiveTdee(record(28, 2600, 0))!
    expect(result.tdeeKcal).toBeCloseTo(2600, 6)
    expect(result.weightChangeKgPerWeek).toBeCloseTo(0, 9)
    expect(result.confidence).toBe('high')
  })

  it('adds the deficit when weight is falling', () => {
    // Losing 0.5 kg a week is a 550 kcal daily deficit.
    const result = adaptiveTdee(record(28, 2200, -0.5 / 7))!
    expect(result.tdeeKcal).toBeCloseTo(2750, 6)
    expect(result.weightChangeKgPerWeek).toBeCloseTo(-0.5, 9)
    expect(result.averageIntakeKcal).toBe(2200)
  })

  it('subtracts the surplus when weight is rising', () => {
    const result = adaptiveTdee(record(28, 3100, 0.25 / 7))!
    expect(result.tdeeKcal).toBeCloseTo(3100 - 275, 6)
  })

  it('sees through day-to-day scale noise', () => {
    const noise = (i: number): number => [0.6, -0.4, 0.3, -0.7, 0.5, -0.2, -0.1][i % 7] as number
    const result = adaptiveTdee(record(42, 2200, -0.5 / 7, noise))!
    expect(Math.abs(result.tdeeKcal - 2750)).toBeLessThan(120)
  })

  it('skips days without intake rather than counting zero', () => {
    const days = record(28, 2600, 0).map((d, i) => (i % 3 === 0 ? { day: d.day, weightKg: d.weightKg } : d))
    const result = adaptiveTdee(days)!
    expect(result.averageIntakeKcal).toBe(2600)
    expect(result.intakeDays).toBe(18)
    expect(result.weighIns).toBe(28)
  })

  it('needs enough data', () => {
    expect(adaptiveTdee([])).toBeUndefined()
    expect(adaptiveTdee(record(9, 2600, 0))).toBeUndefined()
    // Enough intake days but too few weigh-ins.
    const sparse = record(28, 2600, 0).map((d, i) => (i < 4 ? d : { day: d.day, intakeKcal: d.intakeKcal }))
    expect(adaptiveTdee(sparse)).toBeUndefined()
    // Enough weigh-ins but all within a few days.
    const bunched = record(28, 2600, 0).map((d, i) => (i < 6 ? d : { day: d.day, intakeKcal: d.intakeKcal }))
    expect(adaptiveTdee(bunched)).toBeUndefined()
    expect(adaptiveTdee(bunched, { minSpanDays: 5 })).toBeDefined()
  })

  it('grades confidence by how much data there is', () => {
    expect(adaptiveTdee(record(12, 2600, 0))?.confidence).toBe('low')
    expect(adaptiveTdee(record(16, 2600, 0))?.confidence).toBe('medium')
    expect(adaptiveTdee(record(30, 2600, 0))?.confidence).toBe('high')
  })

  it('accepts days in any order', () => {
    const shuffled = [...record(28, 2200, -0.5 / 7)].reverse()
    expect(adaptiveTdee(shuffled)!.tdeeKcal).toBeCloseTo(2750, 6)
  })
})
