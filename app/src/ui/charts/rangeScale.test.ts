import { describe, expect, it } from 'vitest'
import { rangeDecimals, rangeScale, type RangeZone } from './rangeScale'

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const shares = (scale: ReturnType<typeof rangeScale>) => scale.bounds.map((b) => b.share)

describe('rangeScale', () => {
  it('builds low, optimal and high from the shorthand, half a span beyond each bound', () => {
    const scale = rangeScale({ value: 60, low: 30, high: 100 })
    expect(scale.start).toBe(-5)
    expect(scale.end).toBe(135)
    expect(scale.bounds.map((b) => [b.zone.label, b.zone.tone, b.from, b.to])).toEqual([
      ['Low', 'amber', -5, 30],
      ['Optimal', 'mint', 30, 100],
      ['High', 'coral', 100, 135],
    ])
    expect(shares(scale)).toEqual([0.25, 0.5, 0.25])
    expect(scale.activeIndex).toBe(1)
    expect(scale.position).toBeCloseTo(65 / 140)
  })

  it('shares the bar the same way whatever the size of the unit', () => {
    // The scale that collapsed: its raw widths add up to 0.8, less than the 1 a flex row needs to fill.
    const ratio = rangeScale({ value: 0.9, low: 0.7, high: 1.1 })
    const hundredfold = rangeScale({ value: 90, low: 70, high: 110 })
    expect(ratio.start).toBeCloseTo(0.5)
    expect(ratio.end).toBeCloseTo(1.3)
    expect(sum(shares(ratio))).toBeCloseTo(1, 12)
    expect(sum(shares(hundredfold))).toBeCloseTo(1, 12)
    ratio.bounds.forEach((bound, i) => {
      expect(bound.share).toBeCloseTo(hundredfold.bounds[i].share, 12)
      expect(bound.end).toBeCloseTo(hundredfold.bounds[i].end, 12)
    })
    expect(shares(ratio).map((s) => Number(s.toFixed(6)))).toEqual([0.25, 0.5, 0.25])
    expect(ratio.position).toBeCloseTo(hundredfold.position, 12)
    expect(ratio.position).toBeCloseTo(0.5)
    expect(ratio.activeIndex).toBe(1)
  })

  it('fills the bar for a scale far below one unit', () => {
    const zones: RangeZone[] = [
      { to: 0.004, label: 'Low', tone: 'amber' },
      { to: 0.007, label: 'In range', tone: 'mint' },
      { to: 0.012, label: 'High', tone: 'coral' },
    ]
    const scale = rangeScale({ value: 0.005, zones, min: 0.002 })
    expect(sum(shares(scale))).toBeCloseTo(1, 12)
    expect(shares(scale).map((s) => Number(s.toFixed(3)))).toEqual([0.2, 0.3, 0.5])
    expect(scale.bounds.map((b) => Number(b.end.toFixed(3)))).toEqual([0.2, 0.5, 1])
    expect(scale.position).toBeCloseTo(0.3)
    expect(scale.activeIndex).toBe(1)
  })

  it('takes spelled-out zones from zero unless a start is given', () => {
    const zones: RangeZone[] = [
      { to: 6, label: 'Optimal', tone: 'mint' },
      { to: 10, label: 'Balanced', tone: 'neutral' },
      { to: 20, label: 'Over', tone: 'coral' },
    ]
    expect(rangeScale({ value: 8, zones }).bounds.map((b) => [b.from, b.to])).toEqual([[0, 6], [6, 10], [10, 20]])
    const fromOne = rangeScale({ value: 8, zones, min: 1 })
    expect(fromOne.bounds.map((b) => [b.from, b.to])).toEqual([[1, 6], [6, 10], [10, 20]])
    expect(sum(shares(fromOne))).toBeCloseTo(1, 12)
    expect(fromOne.position).toBeCloseTo(7 / 19)
  })

  it('lets `max` end the scale and the last zone', () => {
    const scale = rangeScale({ value: 112, low: 30, high: 150, min: 0, max: 220 })
    expect([scale.start, scale.end]).toEqual([0, 220])
    expect(scale.bounds.at(-1)).toMatchObject({ from: 150, to: 220 })
    expect(scale.position).toBeCloseTo(112 / 220)
  })

  it('puts a value on a boundary in the zone above it', () => {
    expect(rangeScale({ value: 30, low: 30, high: 100 }).activeIndex).toBe(1)
    expect(rangeScale({ value: 100, low: 30, high: 100 }).activeIndex).toBe(2)
    expect(rangeScale({ value: 29.99, low: 30, high: 100 }).activeIndex).toBe(0)
  })

  it('widens the shorthand scale to hold a value beyond it', () => {
    const above = rangeScale({ value: 400, low: 30, high: 100 })
    expect(above.end).toBe(400)
    expect(above.position).toBe(1)
    expect(above.activeIndex).toBe(2)
    const below = rangeScale({ value: -50, low: 30, high: 100 })
    expect(below.start).toBe(-50)
    expect(below.position).toBe(0)
    expect(below.activeIndex).toBe(0)
  })

  it('stops the marker at the nearer end when the scale is fixed', () => {
    const zones: RangeZone[] = [
      { to: 10, label: 'A', tone: 'mint' },
      { to: 20, label: 'B', tone: 'coral' },
    ]
    expect(rangeScale({ value: 45, zones }).position).toBe(1)
    expect(rangeScale({ value: 45, zones }).activeIndex).toBe(1)
    expect(rangeScale({ value: -3, zones }).position).toBe(0)
    expect(rangeScale({ value: Number.NaN, zones }).position).toBe(0)
  })

  it('never gives a zone a negative width or lets it run past the scale', () => {
    // Out of order, and one bound beyond `max`.
    const zones: RangeZone[] = [
      { to: 10, label: 'A', tone: 'mint' },
      { to: 5, label: 'B', tone: 'amber' },
      { to: 40, label: 'C', tone: 'coral' },
      { to: 30, label: 'D', tone: 'coral' },
    ]
    const scale = rangeScale({ value: 12, zones, max: 30 })
    expect(scale.bounds.map((b) => [b.from, b.to])).toEqual([[0, 10], [10, 10], [10, 30], [30, 30]])
    expect(shares(scale).every((s) => s >= 0)).toBe(true)
    expect(sum(shares(scale))).toBeCloseTo(1, 12)
    expect(scale.bounds.map((b) => b.end)).toEqual([1 / 3, 1 / 3, 1, 1])
  })

  it('survives a scale with no width', () => {
    const zones: RangeZone[] = [
      { to: 5, label: 'A', tone: 'mint' },
      { to: 5, label: 'B', tone: 'coral' },
    ]
    const scale = rangeScale({ value: 5, zones, min: 5 })
    expect(shares(scale)).toEqual([0.5, 0.5])
    expect(scale.position).toBe(0)
    expect(rangeScale({ value: 1 }).bounds).toEqual([])
  })
})

describe('rangeDecimals', () => {
  it('keeps whole numbers and one decimal on ordinary scales', () => {
    expect(rangeDecimals(112, 220)).toBe(0)
    expect(rangeDecimals(24, 140)).toBe(0)
    expect(rangeDecimals(7.5, 140)).toBe(1)
    expect(rangeDecimals(4.2, 8)).toBe(1)
  })

  it('adds decimals once the whole scale is under two units', () => {
    // 0.70 and 0.74 must not both print as 0.7.
    expect(rangeDecimals(0.74, 0.8)).toBe(2)
    expect(rangeDecimals(1.1, 1.9)).toBe(2)
    expect(rangeDecimals(0.005, 0.01)).toBe(3)
  })

  it('falls back to the ordinary rule for a scale with no width', () => {
    expect(rangeDecimals(3, 0)).toBe(1)
    expect(rangeDecimals(30, 0)).toBe(0)
  })
})
