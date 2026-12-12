import { describe, expect, it } from 'vitest'
import { meterShape } from './meter'

describe('meterShape', () => {
  it('is a plain bar up to the target: the target is the end', () => {
    expect(meterShape(40, 80)).toEqual({ over: 0, whole: 80, reached: 0.5, target: 1 })
    expect(meterShape(0, 80)).toEqual({ over: 0, whole: 80, reached: 0, target: 1 })
    expect(meterShape(80, 80)).toEqual({ over: 0, whole: 80, reached: 1, target: 1 })
  })

  it('rescales past the target, so the overshoot shows beyond it', () => {
    const shape = meterShape(100, 85)
    expect(shape.over).toBe(15)
    expect(shape.whole).toBe(100)
    expect(shape.reached).toBeCloseTo(0.85)
    expect(shape.target).toBeCloseTo(0.85)
  })

  it('keeps the target on the bar however large the overshoot', () => {
    const shape = meterShape(257, 85)
    expect(shape.over).toBe(172)
    expect(shape.target).toBeCloseTo(85 / 257)
    expect(shape.target).toBeGreaterThan(0)
    expect(shape.target).toBeLessThan(1)
  })

  it('does not divide by nothing', () => {
    expect(meterShape(0, 0)).toEqual({ over: 0, whole: 1, reached: 0, target: 0 })
    expect(meterShape(-5, 80).reached).toBe(0)
  })
})
