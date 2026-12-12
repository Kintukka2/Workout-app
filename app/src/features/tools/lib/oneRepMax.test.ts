import { describe, expect, it } from 'vitest'
import { estimate1RM } from '@/domain/e1rm'
import {
  estimateAll,
  estimateWith,
  getFormula,
  MAX_FORMULA_REPS,
  ONE_RM_FORMULAS,
  oneRmFactor,
  percentTable,
  repMaxTable,
  repsAtPercent,
  repsToFailure,
  spreadOf,
} from './oneRepMax'

describe('formulas', () => {
  it('agree with the textbook values for 100 x 5', () => {
    const byId = Object.fromEntries(estimateAll(100, 5).map((estimate) => [estimate.id, estimate.value]))
    expect(byId.epley).toBeCloseTo(116.67, 2)
    expect(byId.brzycki).toBeCloseTo(112.5, 2)
    expect(byId.lombardi).toBeCloseTo(117.46, 2)
    expect(byId.oconner).toBeCloseTo(112.5, 2)
    expect(byId.lander).toBeCloseTo(113.71, 2)
    expect(byId.mayhew).toBeCloseTo(119.01, 2)
    expect(byId.wathan).toBeCloseTo(116.58, 2)
  })

  it('match the formulas the rest of the app uses', () => {
    for (const reps of [2, 5, 8, 12]) {
      expect(estimateWith(getFormula('epley'), 100, reps)).toBeCloseTo(estimate1RM(100, reps, { formula: 'epley' }), 9)
      expect(estimateWith(getFormula('brzycki'), 100, reps)).toBeCloseTo(estimate1RM(100, reps, { formula: 'brzycki' }), 9)
    }
  })

  it('treat a single as its own max', () => {
    for (const formula of ONE_RM_FORMULAS) expect(estimateWith(formula, 140, 1)).toBe(140)
  })

  it('never estimate below the weight lifted, and rise with reps', () => {
    for (const formula of ONE_RM_FORMULAS) {
      let previous = 1
      for (let reps = 1; reps <= 20; reps += 0.5) {
        const factor = oneRmFactor(formula, reps)
        expect(factor, `${formula.id} at ${reps}`).toBeGreaterThanOrEqual(previous - 1e-9)
        previous = factor
      }
    }
  })

  it('stay finite at any rep count', () => {
    for (const formula of ONE_RM_FORMULAS) {
      expect(Number.isFinite(estimateWith(formula, 100, 60))).toBe(true)
      expect(estimateWith(formula, 100, 60)).toBe(estimateWith(formula, 100, MAX_FORMULA_REPS))
    }
  })

  it('give nothing for an empty set', () => {
    expect(estimateWith(getFormula('epley'), 0, 5)).toBe(0)
    expect(estimateWith(getFormula('epley'), 100, 0)).toBe(0)
  })
})

describe('repsToFailure', () => {
  it('adds the reps left in reserve', () => {
    expect(repsToFailure(5)).toBe(5)
    expect(repsToFailure(5, 10)).toBe(5)
    expect(repsToFailure(5, 8)).toBe(7)
    expect(repsToFailure(3, 8.5)).toBe(4.5)
  })
})

describe('spreadOf', () => {
  it('finds the range and the mean', () => {
    expect(spreadOf([{ value: 100 }, { value: 110 }, { value: 120 }])).toEqual({ min: 100, max: 120, mean: 110 })
  })

  it('is undefined with nothing to go on', () => {
    expect(spreadOf([{ value: 0 }])).toBeUndefined()
  })
})

describe('percent table', () => {
  it('inverts each formula', () => {
    for (const formula of ONE_RM_FORMULAS) {
      for (const reps of [2, 4, 7, 11]) {
        const fraction = 1 / oneRmFactor(formula, reps)
        expect(repsAtPercent(formula, fraction), `${formula.id} at ${reps}`).toBeCloseTo(reps, 4)
      }
    }
  })

  it('reads 100% as one rep and caps the low end', () => {
    const epley = getFormula('epley')
    expect(repsAtPercent(epley, 1)).toBe(1)
    expect(repsAtPercent(epley, 0.2)).toBe(MAX_FORMULA_REPS)
  })

  it('lists weight and expected reps by share of 1RM', () => {
    const rows = percentTable(120, getFormula('epley'))
    expect(rows[0]).toEqual({ percent: 100, weight: 120, reps: 1 })
    // Epley: 90% is 3.33 reps to failure, 75% is exactly 10.
    expect(rows.find((row) => row.percent === 90)).toMatchObject({ weight: 108, reps: 3 })
    expect(rows.find((row) => row.percent === 75)).toMatchObject({ weight: 90, reps: 10 })
  })
})

describe('rep-max table', () => {
  it('lists the predicted best weight for each rep count', () => {
    const rows = repMaxTable(120, getFormula('brzycki'), 5)
    expect(rows.map((row) => row.reps)).toEqual([1, 2, 3, 4, 5])
    expect(rows[0]).toMatchObject({ percent: 100, weight: 120 })
    expect(rows[4]?.weight).toBeCloseTo((120 * 32) / 36, 6)
  })
})
