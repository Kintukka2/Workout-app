// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { BodyScan } from '@/data/types'
import { dayAt } from './dates'
import {
  bmi,
  bodyFatPct,
  compareScans,
  ecwRatio,
  fatMassKg,
  ffmi,
  ffmiCategory,
  fmi,
  leanHydration,
  leanMassKg,
  navyBodyFatPct,
  scanCore,
  segmentSymmetry,
  waistToHeight,
} from './bodycomp'

let n = 0
function scan(day: string, overrides: Partial<BodyScan> = {}): BodyScan {
  n += 1
  const ts = dayAt(day, 9)
  return { id: `s${n}`, day, ts, source: 'evolt', createdAt: ts, updatedAt: ts, ...overrides }
}

describe('basic metrics', () => {
  it('computes BMI', () => {
    expect(bmi(80, 180)).toBeCloseTo(24.691, 3)
    expect(bmi(80, 0)).toBe(0)
  })

  it('splits weight into fat and lean mass', () => {
    expect(fatMassKg(80, 15)).toBe(12)
    expect(leanMassKg(80, 15)).toBe(68)
    expect(bodyFatPct(80, 12)).toBe(15)
    expect(bodyFatPct(0, 12)).toBe(0)
  })

  it('computes FFMI and normalises it for height', () => {
    const tall = ffmi(68, 190)
    expect(tall.ffmi).toBeCloseTo(18.837, 3)
    expect(tall.normalized).toBeCloseTo(18.837 - 0.61, 3)
    const reference = ffmi(68, 180)
    expect(reference.normalized).toBeCloseTo(reference.ffmi, 9)
    const short = ffmi(68, 170)
    expect(short.normalized).toBeCloseTo(short.ffmi + 0.61, 9)
    expect(ffmi(68, 0)).toEqual({ ffmi: 0, normalized: 0 })
    expect(fmi(12, 180)).toBeCloseTo(3.704, 3)
  })

  it('describes FFMI by sex', () => {
    expect(ffmiCategory(17, 'male')).toBe('below_average')
    expect(ffmiCategory(19, 'male')).toBe('average')
    expect(ffmiCategory(21, 'male')).toBe('above_average')
    expect(ffmiCategory(23, 'male')).toBe('muscular')
    expect(ffmiCategory(24.5, 'male')).toBe('very_muscular')
    expect(ffmiCategory(26, 'male')).toBe('exceptional')
    expect(ffmiCategory(17, 'female')).toBe('above_average')
    expect(ffmiCategory(15, 'female')).toBe('average')
  })

  it('computes waist-to-height', () => {
    expect(waistToHeight(85, 180)).toBeCloseTo(0.472, 3)
    expect(waistToHeight(85, 0)).toBe(0)
  })

  it('estimates body fat from tape measurements', () => {
    const male = navyBodyFatPct({ sex: 'male', heightCm: 180, neckCm: 38, waistCm: 85 })!
    expect(male).toBeGreaterThan(14)
    expect(male).toBeLessThan(18)
    const female = navyBodyFatPct({ sex: 'female', heightCm: 165, neckCm: 32, waistCm: 70, hipCm: 96 })!
    expect(female).toBeGreaterThan(20)
    expect(female).toBeLessThan(28)
    // A larger waist reads fatter.
    expect(navyBodyFatPct({ sex: 'male', heightCm: 180, neckCm: 38, waistCm: 95 })!).toBeGreaterThan(male)
    expect(navyBodyFatPct({ sex: 'female', heightCm: 165, neckCm: 32, waistCm: 70 })).toBeUndefined()
    expect(navyBodyFatPct({ sex: 'male', heightCm: 180, neckCm: 40, waistCm: 38 })).toBeUndefined()
    expect(navyBodyFatPct({ sex: 'male', heightCm: 0, neckCm: 38, waistCm: 85 })).toBeUndefined()
  })
})

describe('scanCore', () => {
  it('passes through complete scans', () => {
    expect(scanCore(scan('2026-01-01', { weightKg: 80, leanBodyMassKg: 68, fatMassKg: 12, bodyFatPct: 15 }))).toEqual({
      weightKg: 80,
      leanKg: 68,
      fatKg: 12,
      bodyFatPct: 15,
    })
  })

  it('derives what is missing', () => {
    expect(scanCore(scan('2026-01-01', { weightKg: 80, bodyFatPct: 15 }))).toEqual({ weightKg: 80, leanKg: 68, fatKg: 12, bodyFatPct: 15 })
    expect(scanCore(scan('2026-01-01', { weightKg: 80, leanBodyMassKg: 68 }))).toEqual({ weightKg: 80, leanKg: 68, fatKg: 12, bodyFatPct: 15 })
    expect(scanCore(scan('2026-01-01', { leanBodyMassKg: 68, fatMassKg: 12 }))).toEqual({ weightKg: 80, leanKg: 68, fatKg: 12, bodyFatPct: 15 })
    expect(scanCore(scan('2026-01-01', { bodyFatPct: 15 }))).toEqual({ bodyFatPct: 15 })
    expect(scanCore(scan('2026-01-01'))).toEqual({})
  })
})

describe('compareScans', () => {
  const first = scan('2026-01-01', {
    weightKg: 82,
    leanBodyMassKg: 66,
    fatMassKg: 16,
    bodyFatPct: 19.5,
    skeletalMuscleMassKg: 37,
    visceralFatLevel: 8,
    segmentalLeanKg: { leftArm: 3.8, rightArm: 4, torso: 30, leftLeg: 10.4, rightLeg: 10.6 },
    segmentalFatKg: { torso: 8 },
  })
  const second = scan('2026-02-26', {
    weightKg: 81,
    leanBodyMassKg: 67.5,
    fatMassKg: 13.5,
    bodyFatPct: 16.7,
    skeletalMuscleMassKg: 38,
    segmentalLeanKg: { leftArm: 3.9, rightArm: 4.1, torso: 30.6, leftLeg: 10.7, rightLeg: 10.8 },
    segmentalFatKg: { torso: 6.9 },
  })

  it('reports later minus earlier whichever way round they are passed', () => {
    const delta = compareScans(first, second)
    expect(compareScans(second, first)).toEqual(delta)
    expect(delta.days).toBe(56)
    expect(delta.weightKg).toBeCloseTo(-1, 9)
    expect(delta.leanKg).toBeCloseTo(1.5, 9)
    expect(delta.fatKg).toBeCloseTo(-2.5, 9)
    expect(delta.bodyFatPct).toBeCloseTo(-2.8, 9)
    expect(delta.leanKgPerWeek).toBeCloseTo(1.5 / 8, 9)
    expect(delta.fatKgPerWeek).toBeCloseTo(-2.5 / 8, 9)
  })

  it('lists every metric both scans share', () => {
    const delta = compareScans(first, second)
    expect(delta.metrics.skeletalMuscleMassKg).toBeCloseTo(1, 9)
    expect(delta.metrics.weightKg).toBeCloseTo(-1, 9)
    // Only the first scan has a visceral fat level.
    expect(delta.metrics.visceralFatLevel).toBeUndefined()
  })

  it('compares segments', () => {
    const delta = compareScans(first, second)
    expect(delta.segmentalLeanKg.torso).toBeCloseTo(0.6, 9)
    expect(delta.segmentalLeanKg.leftLeg).toBeCloseTo(0.3, 9)
    expect(delta.segmentalFatKg).toEqual({ torso: expect.closeTo(-1.1, 9) })
  })

  it('names the kind of change and describes it', () => {
    const delta = compareScans(first, second)
    expect(delta.kind).toBe('recomposition')
    expect(delta.summary).toBe('Gained 1.5 kg lean mass and lost 2.5 kg fat.')
  })

  const pair = (lean: number, fat: number) =>
    compareScans(
      scan('2026-01-01', { leanBodyMassKg: 66, fatMassKg: 16 }),
      scan('2026-03-01', { leanBodyMassKg: 66 + lean, fatMassKg: 16 + fat }),
    )

  it('classifies every direction', () => {
    expect(pair(1, -1).kind).toBe('recomposition')
    expect(pair(1, 0.1).kind).toBe('lean_gain')
    expect(pair(0.1, -1).kind).toBe('fat_loss')
    expect(pair(1, 1).kind).toBe('bulk')
    expect(pair(0, 1).kind).toBe('bulk')
    expect(pair(-1, -1).kind).toBe('cut')
    expect(pair(-1, 0).kind).toBe('regression')
    expect(pair(-1, 1).kind).toBe('regression')
    expect(pair(0.1, -0.2).kind).toBe('stable')
    expect(pair(1, 1).summary).toBe('Gained 1.0 kg lean mass and 1.0 kg fat.')
    expect(pair(0, 1).summary).toBe('Gained 1.0 kg fat with lean mass about level.')
    expect(pair(-1, -2).summary).toBe('Lost 2.0 kg fat and 1.0 kg lean mass.')
    expect(pair(-1, 1).summary).toBe('Lost 1.0 kg lean mass and gained 1.0 kg fat.')
  })

  it('reports how much of the weight change was lean', () => {
    expect(pair(1.5, 0.5).leanShareOfChange).toBeCloseTo(0.75, 9)
    expect(pair(-0.5, -1.5).leanShareOfChange).toBeCloseTo(0.25, 9)
    // Weight barely moved: the share is meaningless.
    expect(pair(1, -1).leanShareOfChange).toBeUndefined()
    // Lean up while weight fell is clamped.
    expect(pair(1, -3).leanShareOfChange).toBe(0)
  })

  it('copes with scans that share little', () => {
    const delta = compareScans(scan('2026-01-01', { weightKg: 80 }), scan('2026-01-01', { bodyFatPct: 15 }))
    expect(delta.kind).toBe('unknown')
    expect(delta.days).toBe(0)
    expect(delta.leanKgPerWeek).toBeUndefined()
    expect(delta.metrics).toEqual({})
    expect(delta.summary).toContain('Not enough data')
  })
})

describe('symmetry and water', () => {
  it('compares left and right', () => {
    const result = segmentSymmetry(scan('2026-01-01', { segmentalLeanKg: { leftArm: 3.6, rightArm: 4, leftLeg: 10.5, rightLeg: 10.6 } }))
    expect(result.arms).toMatchObject({ leftKg: 3.6, rightKg: 4, dominant: 'right' })
    expect(result.arms?.differenceKg).toBeCloseTo(0.4, 9)
    expect(result.arms?.imbalance).toBeCloseTo(0.1, 9)
    expect(result.legs?.dominant).toBe('even')
    expect(segmentSymmetry(scan('2026-01-01', { segmentalLeanKg: { leftArm: 4.2, rightArm: 4 } }))).toMatchObject({ arms: { dominant: 'left' } })
    expect(segmentSymmetry(scan('2026-01-01'))).toEqual({})
    expect(segmentSymmetry(scan('2026-01-01', { segmentalLeanKg: { leftArm: 4 } }))).toEqual({})
  })

  it('computes hydration ratios', () => {
    const s = scan('2026-01-01', { leanBodyMassKg: 68, totalBodyWaterMl: 49_600, intracellularFluidMl: 31_000, extracellularFluidMl: 18_600 })
    expect(leanHydration(s)).toBeCloseTo(0.7294, 4)
    expect(ecwRatio(s)).toBeCloseTo(0.375, 9)
    expect(ecwRatio(scan('2026-01-01', { intracellularFluidMl: 30_000, extracellularFluidMl: 18_000 }))).toBeCloseTo(0.375, 9)
    expect(leanHydration(scan('2026-01-01', { leanBodyMassKg: 68 }))).toBeUndefined()
    expect(ecwRatio(scan('2026-01-01'))).toBeUndefined()
  })
})
