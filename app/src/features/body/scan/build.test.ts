import { describe, expect, it } from 'vitest'
import { hologramBuild } from './build'

describe('hologramBuild', () => {
  it('draws the standard figure for an average scan', () => {
    // 64.8 kg lean at 180 cm is 20 kg/m2.
    const build = hologramBuild({ leanBodyMassKg: 64.8, bodyFatPct: 18, heightCm: 180 })
    expect(build.shoulders).toBeCloseTo(1, 5)
    expect(build.limbs).toBeCloseTo(1, 5)
    expect(build.waist).toBeCloseTo(1, 5)
  })

  it('broadens with lean mass and narrows the waist with less fat', () => {
    const lean = hologramBuild({ leanBodyMassKg: 77.8, bodyFatPct: 9, heightCm: 180 })
    expect(lean.shoulders).toBeGreaterThan(1.05)
    expect(lean.limbs).toBeGreaterThan(1.04)
    expect(lean.waist).toBeLessThan(0.95)
  })

  it('stays within its limits for extreme inputs', () => {
    const big = hologramBuild({ leanBodyMassKg: 140, bodyFatPct: 60, heightCm: 150 })
    expect(big).toEqual({ shoulders: 1.12, limbs: 1.1, waist: 1.16 })
    const small = hologramBuild({ leanBodyMassKg: 30, bodyFatPct: 3, heightCm: 200 })
    expect(small).toEqual({ shoulders: 0.9, limbs: 0.92, waist: 0.88 })
  })

  it('uses the profile height when the scan has none, and leaves out what it cannot know', () => {
    expect(hologramBuild({ leanBodyMassKg: 64.8 }, 180).shoulders).toBeCloseTo(1, 5)
    expect(hologramBuild({ bodyFatPct: 18 })).toEqual({ waist: 1 })
    expect(hologramBuild({})).toEqual({})
  })
})
