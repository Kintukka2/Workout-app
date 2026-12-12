import { describe, expect, it } from 'vitest'
import type { BodyScan } from '@/data/types'
import { addDays } from '@/domain/dates'
import {
  adaptiveProgress,
  energyDays,
  expenditureOf,
  formulaTdee,
  measuredExpenditure,
  missingForFormula,
  recommendedSource,
  restingEstimate,
  storedKcalPerDay,
} from './expenditure'

const scan = (overrides: Partial<BodyScan> = {}): BodyScan => ({
  id: 'scan1',
  day: '2026-11-28',
  ts: 0,
  source: 'evolt',
  createdAt: 0,
  updatedAt: 0,
  ...overrides,
})

const profile = { sex: 'male' as const, birthYear: 1990, heightCm: 180 }
const NOW = new Date(2026, 11, 12).getTime()

describe('restingEstimate', () => {
  it("uses the scan's own BMR when it reports one", () => {
    const estimate = restingEstimate({ scan: scan({ bmrKcal: 1873, leanBodyMassKg: 68 }), profile, weightKg: 82 })
    expect(estimate).toEqual({ kcal: 1873, method: 'scan_bmr', scan: { id: 'scan1', day: '2026-11-28', source: 'evolt' } })
  })

  it("falls back to Katch-McArdle on the scan's lean mass", () => {
    const estimate = restingEstimate({ scan: scan({ leanBodyMassKg: 68 }), profile, weightKg: 82 })
    expect(estimate?.method).toBe('katch_mcardle')
    expect(estimate?.kcal).toBeCloseTo(370 + 21.6 * 68)
    expect(estimate?.leanKg).toBe(68)
  })

  it('derives lean mass from weight and body fat when the scan has no lean figure', () => {
    const estimate = restingEstimate({ scan: scan({ weightKg: 80, bodyFatPct: 15 }), profile: {}, weightKg: null })
    expect(estimate?.method).toBe('katch_mcardle')
    expect(estimate?.leanKg).toBeCloseTo(68)
  })

  it('uses Mifflin-St Jeor without a usable scan', () => {
    const estimate = restingEstimate({ scan: null, profile, weightKg: 82, now: NOW })
    expect(estimate?.method).toBe('mifflin_st_jeor')
    // 10 x 82 + 6.25 x 180 - 5 x 36 + 5
    expect(estimate?.kcal).toBeCloseTo(1770)
    expect(estimate?.scan).toBeUndefined()
  })

  it('has no answer without a scan or a complete profile', () => {
    expect(restingEstimate({ profile: { sex: 'female' }, weightKg: 60 })).toBeUndefined()
    expect(restingEstimate({ scan: scan(), profile: {}, weightKg: 60 })).toBeUndefined()
  })

  it('lists what the formula still needs', () => {
    expect(missingForFormula({}, undefined)).toEqual(['body weight', 'height', 'birth year', 'sex'])
    expect(missingForFormula(profile, 82)).toEqual([])
  })

  it('multiplies resting energy by the activity factor', () => {
    expect(formulaTdee({ kcal: 1800 }, 'moderate')).toBeCloseTo(2790)
    expect(formulaTdee({ kcal: 1800 }, 'sedentary')).toBeCloseTo(2160)
  })
})

describe('the measured estimate', () => {
  const today = '2026-12-12'
  const window = { from: addDays(today, -27), to: today }

  /** `n` days ending yesterday, eating `kcal` while weight moves `kgPerDay`. */
  function log(n: number, kcal: number, kgPerDay: number, weighEvery = 1) {
    const intake = []
    const weights = []
    for (let i = n; i >= 1; i--) {
      const day = addDays(today, -i)
      intake.push({ day, kcal })
      if ((n - i) % weighEvery === 0) weights.push({ day, weightKg: 80 + (n - i) * kgPerDay })
    }
    return { intake, weights }
  }

  it('leaves out today, days outside the window and empty days', () => {
    const days = energyDays(
      [
        { day: today, kcal: 900 },
        { day: addDays(today, -1), kcal: 2500 },
        { day: addDays(today, -2), kcal: 0 },
        { day: addDays(today, -40), kcal: 2500 },
      ],
      [{ day: today, weightKg: 81 }, { day: addDays(today, -3) }, { day: addDays(today, -40), weightKg: 79 }],
      window,
      today,
    )
    expect(days).toEqual([
      { day: addDays(today, -1), intakeKcal: 2500 },
      { day: today, weightKg: 81 },
    ])
  })

  it('reports how far the log is from an estimate', () => {
    const { intake, weights } = log(6, 2500, 0)
    const progress = adaptiveProgress(energyDays(intake, weights, window, today))
    expect(progress).toEqual({ intakeDays: 6, weighIns: 6, spanDays: 5, ready: false })
    expect(measuredExpenditure(intake, weights, window, today).result).toBeUndefined()
  })

  it('finds maintenance from intake and the weight trend', () => {
    // Eating 2,500 while losing 0.5 kg a week: 550 kcal a day comes from stores.
    const { intake, weights } = log(27, 2500, -0.5 / 7)
    const measured = measuredExpenditure(intake, weights, window, today)
    expect(measured.progress.ready).toBe(true)
    expect(measured.result?.tdeeKcal).toBeCloseTo(3050, 0)
    expect(measured.result?.weightChangeKgPerWeek).toBeCloseTo(-0.5)
    expect(measured.result?.confidence).toBe('high')
  })

  it('is less sure with sparse weigh-ins', () => {
    const { intake, weights } = log(16, 2500, 0, 3)
    expect(measuredExpenditure(intake, weights, window, today).result?.confidence).toBe('low')
  })

  it('converts a weekly weight change into daily stored energy', () => {
    expect(storedKcalPerDay(0.5)).toBeCloseTo(550)
    expect(storedKcalPerDay(-0.25)).toBeCloseTo(-275)
  })
})

describe('choosing a source', () => {
  const adaptive = (confidence: 'low' | 'medium' | 'high') => ({
    tdeeKcal: 2780,
    averageIntakeKcal: 2900,
    weightChangeKgPerWeek: 0.1,
    intakeDays: 20,
    weighIns: 12,
    spanDays: 26,
    confidence,
  })

  it('prefers a trustworthy measurement, then the formula', () => {
    expect(recommendedSource({ adaptive: adaptive('medium'), formulaKcal: 2900 })).toBe('adaptive')
    expect(recommendedSource({ adaptive: adaptive('low'), formulaKcal: 2900 })).toBe('formula')
    expect(recommendedSource({ adaptive: adaptive('low') })).toBe('adaptive')
    expect(recommendedSource({ formulaKcal: 2900 })).toBe('formula')
    expect(recommendedSource({})).toBe('manual')
  })

  it('reads the figure of a source', () => {
    const options = { adaptive: adaptive('high'), formulaKcal: 2900 }
    expect(expenditureOf('adaptive', options)).toBe(2780)
    expect(expenditureOf('formula', options)).toBe(2900)
    expect(expenditureOf('manual', options, 2650)).toBe(2650)
    expect(expenditureOf('manual', options, null)).toBeUndefined()
    expect(expenditureOf('adaptive', {})).toBeUndefined()
  })
})
