// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { generateWarmupSets } from './warmup'

const weights = (sets: { weightKg: number }[]): number[] => sets.map((s) => s.weightKg)
const reps = (sets: { reps: number }[]): number[] => sets.map((s) => s.reps)

describe('generateWarmupSets', () => {
  it('ramps to a heavy barbell lift', () => {
    const sets = generateWarmupSets(100)
    expect(weights(sets)).toEqual([30, 50, 70, 85])
    expect(reps(sets)).toEqual([10, 5, 3, 2])
    expect(sets[1]?.percent).toBeCloseTo(0.5, 9)
  })

  it('uses fewer sets for lighter work', () => {
    expect(weights(generateWarmupSets(60))).toEqual([30, 42.5, 50])
    expect(weights(generateWarmupSets(40))).toEqual([20, 30])
    expect(weights(generateWarmupSets(25))).toEqual([20])
  })

  it('returns nothing when the work is the bar or lighter', () => {
    expect(generateWarmupSets(20)).toEqual([])
    expect(generateWarmupSets(15)).toEqual([])
    expect(generateWarmupSets(0)).toEqual([])
    expect(generateWarmupSets(Number.NaN)).toEqual([])
  })

  it('never goes below the bar, never repeats a load and stays under the working weight', () => {
    for (const work of [22.5, 27.5, 30, 35, 47.5, 62.5, 82.5, 140, 220]) {
      const sets = generateWarmupSets(work)
      let previous = 0
      for (const set of sets) {
        expect(set.weightKg).toBeGreaterThanOrEqual(20)
        expect(set.weightKg).toBeGreaterThan(previous)
        expect(set.weightKg).toBeLessThanOrEqual(work - 2.5)
        expect(set.weightKg % 2.5).toBe(0)
        previous = set.weightKg
      }
    }
  })

  it('works without a bar for dumbbells and machines', () => {
    const sets = generateWarmupSets(30, { barKg: 0, incrementKg: 2 })
    expect(weights(sets)).toEqual([16, 22])
    expect(reps(sets)).toEqual([5, 3])
  })

  it('honours a requested number of sets', () => {
    expect(generateWarmupSets(100, { count: 1 })).toEqual([{ weightKg: 60, reps: 5, percent: 0.6 }])
    expect(weights(generateWarmupSets(100, { count: 2 }))).toEqual([50, 75])
    expect(weights(generateWarmupSets(200, { count: 5 }))).toEqual([60, 90, 120, 150, 175])
    // Out-of-range counts are clamped.
    expect(generateWarmupSets(200, { count: 9 })).toHaveLength(5)
    expect(generateWarmupSets(200, { count: 0 })).toHaveLength(1)
  })

  it('rounds to a pound-sized step', () => {
    const fiveLb = 2.26796185
    const sets = generateWarmupSets(102.058, { barKg: 20.4117, incrementKg: fiveLb })
    for (const set of sets) {
      const inLb = set.weightKg / 0.45359237
      expect(Math.abs(inLb - Math.round(inLb / 5) * 5)).toBeLessThan(0.01)
    }
    expect(sets.length).toBeGreaterThanOrEqual(3)
  })
})
