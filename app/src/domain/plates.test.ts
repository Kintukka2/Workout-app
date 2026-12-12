// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { PlateDef } from '@/data/types'
import { calculatePlates, defaultBars, defaultPlates, loadableWeights } from './plates'
import { kgToLb, lbToKg } from './units'

const kgPlates = defaultPlates('kg')
const lbPlates = defaultPlates('lb')

const side = (result: { perSide: { weightKg: number; count: number }[] }): [number, number][] =>
  result.perSide.map((p) => [p.weightKg, p.count])

describe('calculatePlates (kg)', () => {
  it('loads a standard weight', () => {
    const result = calculatePlates({ targetKg: 100, barKg: 20, plates: kgPlates })
    expect(side(result)).toEqual([
      [25, 1],
      [15, 1],
    ])
    expect(result).toMatchObject({ totalKg: 100, remainderKg: 0, exact: true, belowBar: false })
  })

  it('uses small plates for odd weights', () => {
    const result = calculatePlates({ targetKg: 82.5, barKg: 20, plates: kgPlates })
    expect(side(result)).toEqual([
      [25, 1],
      [5, 1],
      [1.25, 1],
    ])
    expect(result.exact).toBe(true)
  })

  it('returns an empty bar for the bar weight', () => {
    const result = calculatePlates({ targetKg: 20, barKg: 20, plates: kgPlates })
    expect(result.perSide).toEqual([])
    expect(result).toMatchObject({ totalKg: 20, remainderKg: 0, exact: true, belowBar: false })
  })

  it('reports a target below the bar', () => {
    const result = calculatePlates({ targetKg: 15, barKg: 20, plates: kgPlates })
    expect(result).toMatchObject({ perSide: [], totalKg: 20, exact: false, belowBar: true })
    expect(result.remainderKg).toBe(-5)
    expect(calculatePlates({ targetKg: 0, barKg: 20, plates: kgPlates }).belowBar).toBe(true)
  })

  it('falls short by the smallest possible amount when the target cannot be loaded', () => {
    const result = calculatePlates({ targetKg: 101, barKg: 20, plates: kgPlates })
    expect(result.exact).toBe(false)
    expect(result.totalKg).toBe(100)
    expect(result.remainderKg).toBeCloseTo(1, 9)
  })

  it('respects how many plates are owned', () => {
    const plates: PlateDef[] = [
      { weightKg: 20, count: 2 },
      { weightKg: 10, count: 2 },
      { weightKg: 5, count: 2 },
    ]
    const result = calculatePlates({ targetKg: 140, barKg: 20, plates })
    // Only one pair of each: 20 + 10 + 5 per side is the most that can go on.
    expect(side(result)).toEqual([
      [20, 1],
      [10, 1],
      [5, 1],
    ])
    expect(result.totalKg).toBe(90)
    expect(result.remainderKg).toBe(50)
  })

  it('ignores a single plate that has no partner', () => {
    const plates: PlateDef[] = [
      { weightKg: 20, count: 1 },
      { weightKg: 10, count: 3 },
    ]
    const result = calculatePlates({ targetKg: 60, barKg: 20, plates })
    expect(side(result)).toEqual([[10, 1]])
    expect(result.totalKg).toBe(40)
  })

  it('finds an exact loading that a greedy pick would miss', () => {
    const plates: PlateDef[] = [
      { weightKg: 25, count: 2 },
      { weightKg: 15, count: 4 },
    ]
    const result = calculatePlates({ targetKg: 80, barKg: 20, plates })
    // Greedy would take the 25 and be stuck 10 kg short.
    expect(side(result)).toEqual([[15, 2]])
    expect(result.exact).toBe(true)
  })

  it('prefers the fewest plates', () => {
    const result = calculatePlates({ targetKg: 60, barKg: 20, plates: kgPlates })
    expect(side(result)).toEqual([[20, 1]])
    const heavy = calculatePlates({ targetKg: 220, barKg: 20, plates: kgPlates })
    expect(side(heavy)).toEqual([
      [25, 2],
      [20, 2],
      [10, 1],
    ])
    expect(heavy.exact).toBe(true)
  })

  it('works with no bar at all', () => {
    const result = calculatePlates({ targetKg: 40, barKg: 0, plates: kgPlates })
    expect(side(result)).toEqual([[20, 1]])
    expect(result.exact).toBe(true)
  })

  it('handles an empty inventory', () => {
    const result = calculatePlates({ targetKg: 60, barKg: 20, plates: [] })
    expect(result).toMatchObject({ perSide: [], totalKg: 20, remainderKg: 40, exact: false, belowBar: false })
  })
})

describe('calculatePlates (lb)', () => {
  const bar = lbToKg(45)
  const inLb = (result: { perSide: { weightKg: number; count: number }[] }): [number, number][] =>
    result.perSide.map((p) => [Math.round(kgToLb(p.weightKg) * 10) / 10, p.count])

  it('loads 225 lb as two 45s a side', () => {
    const result = calculatePlates({ targetKg: lbToKg(225), barKg: bar, plates: lbPlates })
    expect(inLb(result)).toEqual([[45, 2]])
    expect(result.exact).toBe(true)
    expect(kgToLb(result.totalKg)).toBeCloseTo(225, 6)
  })

  it('loads 315 and 185 lb', () => {
    expect(inLb(calculatePlates({ targetKg: lbToKg(315), barKg: bar, plates: lbPlates }))).toEqual([[45, 3]])
    expect(inLb(calculatePlates({ targetKg: lbToKg(185), barKg: bar, plates: lbPlates }))).toEqual([
      [45, 1],
      [25, 1],
    ])
  })

  it('uses change plates', () => {
    const result = calculatePlates({ targetKg: lbToKg(140), barKg: bar, plates: lbPlates })
    expect(inLb(result)).toEqual([
      [45, 1],
      [2.5, 1],
    ])
    expect(result.exact).toBe(true)
  })

  it('reports the shortfall for an unloadable pound weight', () => {
    const result = calculatePlates({ targetKg: lbToKg(137), barKg: bar, plates: lbPlates })
    expect(result.exact).toBe(false)
    expect(kgToLb(result.totalKg)).toBeCloseTo(135, 6)
    expect(kgToLb(result.remainderKg)).toBeCloseTo(2, 6)
  })
})

describe('inventories', () => {
  it('lists loadable weights in order', () => {
    const plates: PlateDef[] = [
      { weightKg: 10, count: 2 },
      { weightKg: 5, count: 2 },
    ]
    expect(loadableWeights(20, plates)).toEqual([20, 30, 40, 50])
    expect(loadableWeights(20, plates, 35)).toEqual([20, 30])
    expect(loadableWeights(20, [])).toEqual([20])
  })

  it('steps in 2.5 kg with the default kg set', () => {
    const weights = loadableWeights(20, kgPlates, 60)
    expect(weights).toEqual([20, 22.5, 25, 27.5, 30, 32.5, 35, 37.5, 40, 42.5, 45, 47.5, 50, 52.5, 55, 57.5, 60])
  })

  it('provides default bars and plates in both units', () => {
    expect(defaultBars('kg')[0]).toEqual({ id: 'olympic', name: 'Olympic bar', weightKg: 20 })
    expect(kgToLb(defaultBars('lb')[0]!.weightKg)).toBeCloseTo(45, 9)
    expect(defaultPlates().map((p) => p.weightKg)).toEqual([25, 20, 15, 10, 5, 2.5, 1.25])
    expect(defaultPlates('lb').map((p) => Math.round(kgToLb(p.weightKg) * 10) / 10)).toEqual([45, 35, 25, 10, 5, 2.5])
    expect(defaultPlates('lb').every((p) => p.count % 2 === 0)).toBe(true)
  })
})
