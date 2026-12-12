// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  clamp,
  cmToFeetInches,
  describeWeight,
  feetInchesToCm,
  fromDisplayDistance,
  fromDisplayEnergy,
  fromDisplayLength,
  fromDisplayVolume,
  fromDisplayWeight,
  kgToLb,
  lbToKg,
  round,
  roundToStep,
  roundWeightForUnit,
  toDisplayDistance,
  toDisplayEnergy,
  toDisplayLength,
  toDisplayVolume,
  toDisplayWeight,
} from './units'

describe('units', () => {
  it('converts weight both ways', () => {
    expect(kgToLb(100)).toBeCloseTo(220.462, 3)
    expect(lbToKg(45)).toBeCloseTo(20.4117, 4)
    expect(lbToKg(kgToLb(72.5))).toBeCloseTo(72.5, 10)
  })

  it('leaves SI values alone and converts the rest', () => {
    expect(toDisplayWeight(80, 'kg')).toBe(80)
    expect(toDisplayWeight(80, 'lb')).toBeCloseTo(176.37, 2)
    expect(fromDisplayWeight(225, 'lb')).toBeCloseTo(102.058, 3)
    expect(toDisplayLength(180, 'in')).toBeCloseTo(70.866, 3)
    expect(fromDisplayLength(70, 'in')).toBeCloseTo(177.8, 6)
    expect(toDisplayLength(180, 'cm')).toBe(180)
    expect(toDisplayDistance(5000, 'km')).toBe(5)
    expect(toDisplayDistance(1609.344, 'mi')).toBeCloseTo(1, 9)
    expect(fromDisplayDistance(3, 'mi')).toBeCloseTo(4828.032, 3)
    expect(fromDisplayDistance(10, 'km')).toBe(10000)
    expect(toDisplayEnergy(100, 'kJ')).toBeCloseTo(418.4, 6)
    expect(fromDisplayEnergy(418.4, 'kJ')).toBeCloseTo(100, 6)
    expect(toDisplayEnergy(100, 'kcal')).toBe(100)
    expect(toDisplayVolume(500, 'fl_oz')).toBeCloseTo(16.907, 3)
    expect(fromDisplayVolume(8, 'fl_oz')).toBeCloseTo(236.588, 3)
    expect(toDisplayVolume(500, 'ml')).toBe(500)
  })

  it('converts height to feet and inches', () => {
    expect(cmToFeetInches(180)).toEqual({ feet: 5, inches: 11 })
    expect(cmToFeetInches(182.88)).toEqual({ feet: 6, inches: 0 })
    expect(feetInchesToCm(6, 0)).toBeCloseTo(182.88, 6)
  })

  it('rounds half away from zero without binary noise', () => {
    expect(round(1.005, 2)).toBe(1.01)
    expect(round(2.675, 2)).toBe(2.68)
    expect(round(-2.5)).toBe(-3)
    expect(round(2.5)).toBe(3)
    expect(round(1234.5678, 1)).toBe(1234.6)
    expect(round(0.1 + 0.2, 10)).toBe(0.3)
    expect(round(1e-9, 3)).toBe(0)
    expect(round(Number.NaN)).toBeNaN()
  })

  it('rounds to a step', () => {
    expect(roundToStep(81.3, 2.5)).toBe(82.5)
    expect(roundToStep(81.2, 2.5)).toBe(80)
    expect(roundToStep(81.25, 2.5)).toBe(82.5)
    expect(roundToStep(81.3, 2.5, 'down')).toBe(80)
    expect(roundToStep(80.1, 2.5, 'up')).toBe(82.5)
    expect(roundToStep(80, 2.5, 'up')).toBe(80)
    expect(roundToStep(80, 2.5, 'down')).toBe(80)
    expect(roundToStep(7.3, 0)).toBe(7.3)
    expect(roundToStep(0.1 + 0.2, 0.1)).toBe(0.3)
  })

  it('rounds a stored weight to a step in the display unit', () => {
    const kg = roundWeightForUnit(102.3, 'lb', 5)
    expect(kgToLb(kg)).toBeCloseTo(225, 6)
    expect(roundWeightForUnit(81.3, 'kg', 2.5)).toBe(82.5)
  })

  it('describes a weight in plain text', () => {
    expect(describeWeight(81.25)).toBe('81.25 kg')
    expect(describeWeight(80)).toBe('80 kg')
    expect(describeWeight(102.05828325, 'lb')).toBe('225 lb')
    expect(describeWeight(100, 'lb')).toBe('220.5 lb')
  })

  it('clamps', () => {
    expect(clamp(5, 0, 3)).toBe(3)
    expect(clamp(-1, 0, 3)).toBe(0)
    expect(clamp(2, 0, 3)).toBe(2)
  })
})
