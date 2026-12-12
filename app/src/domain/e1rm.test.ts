// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  achievedRepMaxes,
  bestE1RM,
  brzycki1RM,
  epley1RM,
  estimate1RM,
  percentOf1RM,
  repMaxTable,
  rpePercent,
  rpeToRir,
  weightForReps,
} from './e1rm'

describe('e1rm', () => {
  it('computes Epley', () => {
    expect(epley1RM(100, 1)).toBe(100)
    expect(epley1RM(100, 5)).toBeCloseTo(116.667, 3)
    expect(epley1RM(100, 10)).toBeCloseTo(133.333, 3)
    expect(epley1RM(0, 5)).toBe(0)
    expect(epley1RM(100, 0)).toBe(0)
  })

  it('computes Brzycki', () => {
    expect(brzycki1RM(100, 1)).toBe(100)
    expect(brzycki1RM(100, 5)).toBeCloseTo(112.5, 6)
    expect(brzycki1RM(100, 10)).toBeCloseTo(133.333, 3)
    // The formula has a pole at 37 reps; very high reps fall back to Epley.
    expect(brzycki1RM(50, 40)).toBeCloseTo(epley1RM(50, 40), 9)
    expect(Number.isFinite(brzycki1RM(50, 37))).toBe(true)
  })

  it('maps RPE to reps in reserve', () => {
    expect(rpeToRir(10)).toBe(0)
    expect(rpeToRir(8)).toBe(2)
    expect(rpeToRir(7.5)).toBe(2.5)
    expect(rpeToRir(11)).toBe(0)
  })

  it('reads the RPE chart', () => {
    expect(rpePercent(1, 10)).toBe(1)
    expect(rpePercent(5, 10)).toBeCloseTo(0.863, 6)
    expect(rpePercent(5, 8)).toBeCloseTo(0.811, 6)
    expect(rpePercent(5, 9)).toBeCloseTo(0.837, 6)
    expect(rpePercent(3, 8)).toBeCloseTo(0.863, 6)
    expect(rpePercent(8, 8.5)).toBeCloseTo(0.751, 6)
    expect(rpePercent(10, 10)).toBeCloseTo(0.739, 6)
    expect(rpePercent(12, 10)).toBeCloseTo(0.68, 6)
    // Defaults to an all-out set.
    expect(rpePercent(5)).toBeCloseTo(0.863, 6)
    expect(rpePercent(0, 8)).toBe(0)
  })

  it('decreases monotonically and continues past the chart', () => {
    let previous = 1.01
    for (let reps = 1; reps <= 30; reps++) {
      const value = rpePercent(reps, 10)
      expect(value).toBeLessThan(previous)
      previous = value
    }
    // The continuation joins the last chart entry (16 reps to failure, 57.4%).
    expect(rpePercent(16, 10)).toBeCloseTo(0.574, 6)
    expect(rpePercent(12, 6)).toBeCloseTo(0.574, 6)
    expect(rpePercent(20, 10)).toBeCloseTo((0.574 * (1 + 16 / 30)) / (1 + 20 / 30), 9)
  })

  it('estimates 1RM with each method', () => {
    expect(estimate1RM(100, 5)).toBeCloseTo(116.667, 3)
    expect(estimate1RM(100, 5, { formula: 'brzycki' })).toBeCloseTo(112.5, 6)
    expect(estimate1RM(100, 5, { rpe: 8 })).toBeCloseTo(100 / 0.811, 6)
    // RPE 10 means the formula applies unchanged.
    expect(estimate1RM(100, 5, { rpe: 10 })).toBeCloseTo(116.667, 3)
    expect(estimate1RM(0, 5)).toBe(0)
    expect(estimate1RM(100, 0)).toBe(0)
  })

  it('inverts the estimate', () => {
    expect(weightForReps(116.667, 5)).toBeCloseTo(100, 2)
    expect(weightForReps(112.5, 5, { formula: 'brzycki' })).toBeCloseTo(100, 6)
    expect(weightForReps(100, 1)).toBe(100)
    expect(weightForReps(120, 5, { rpe: 8 })).toBeCloseTo(120 * 0.811, 6)
    expect(weightForReps(0, 5)).toBe(0)
    for (const formula of ['epley', 'brzycki'] as const) {
      for (const reps of [1, 3, 6, 10, 12]) {
        const oneRm = estimate1RM(80, reps, { formula })
        expect(weightForReps(oneRm, reps, { formula })).toBeCloseTo(80, 6)
      }
    }
  })

  it('gives the share of 1RM for a rep count', () => {
    expect(percentOf1RM(1)).toBe(1)
    expect(percentOf1RM(10)).toBeCloseTo(0.75, 6)
    expect(percentOf1RM(10, 'brzycki')).toBeCloseTo(0.75, 6)
    expect(percentOf1RM(0)).toBe(0)
  })

  it('builds a rep-max table', () => {
    const table = repMaxTable(100)
    expect(table).toHaveLength(12)
    expect(table[0]).toEqual({ reps: 1, weightKg: 100, percent: 100 })
    expect(table[4]?.weightKg).toBeCloseTo(85.714, 3)
    expect(table[9]?.percent).toBeCloseTo(75, 6)
    for (let i = 1; i < table.length; i++) {
      expect(table[i]!.weightKg).toBeLessThan(table[i - 1]!.weightKg)
    }
    expect(repMaxTable(100, { maxReps: 5, formula: 'brzycki' })).toHaveLength(5)
  })

  it('finds the best set by e1RM, ignoring very high reps', () => {
    const best = bestE1RM([
      { weightKg: 100, reps: 5 },
      { weightKg: 110, reps: 3 },
      { weightKg: 60, reps: 30 },
      { weightKg: 105, reps: 5 },
      { reps: 10 },
    ])
    expect(best).toMatchObject({ weightKg: 105, reps: 5, index: 3 })
    expect(best?.e1rmKg).toBeCloseTo(122.5, 6)
    expect(bestE1RM([])).toBeUndefined()
    expect(bestE1RM([{ weightKg: 50, reps: 20 }])).toBeUndefined()
  })

  it('uses RPE for the best set only when asked', () => {
    const sets = [
      { weightKg: 100, reps: 5, rpe: 7 },
      { weightKg: 102.5, reps: 5, rpe: 10 },
    ]
    expect(bestE1RM(sets)?.index).toBe(1)
    expect(bestE1RM(sets, { useRpe: true })?.index).toBe(0)
  })

  it('lists achieved rep maxes', () => {
    const maxes = achievedRepMaxes([
      { weightKg: 100, reps: 5 },
      { weightKg: 120, reps: 1 },
      { weightKg: 90, reps: 8 },
    ])
    expect(maxes.get(1)).toBe(120)
    expect(maxes.get(2)).toBe(100)
    expect(maxes.get(5)).toBe(100)
    expect(maxes.get(6)).toBe(90)
    expect(maxes.get(8)).toBe(90)
    expect(maxes.has(9)).toBe(false)
  })
})
