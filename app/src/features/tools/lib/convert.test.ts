import { describe, expect, it } from 'vitest'
import { kcalToKj, kgToLb, mlToFlOz, mToMi } from '@/domain/units'
import { convert, convertToAll, formatConverted, formatPace, getQuantity, QUANTITIES } from './convert'

const weight = getQuantity('weight')
const length = getQuantity('length')
const speed = getQuantity('speed')

describe('convert', () => {
  it('agrees with the conversions the rest of the app uses', () => {
    expect(convert(weight, 100, 'kg', 'lb')).toBeCloseTo(kgToLb(100), 9)
    expect(convert(getQuantity('distance'), 5000, 'm', 'mi')).toBeCloseTo(mToMi(5000), 9)
    expect(convert(getQuantity('energy'), 2500, 'kcal', 'kJ')).toBeCloseTo(kcalToKj(2500), 6)
    expect(convert(getQuantity('volume'), 500, 'ml', 'fl_oz')).toBeCloseTo(mlToFlOz(500), 9)
  })

  it('knows the everyday equivalences', () => {
    expect(convert(weight, 1, 'st', 'lb')).toBeCloseTo(14, 9)
    expect(convert(weight, 16, 'oz', 'lb')).toBeCloseTo(1, 9)
    expect(convert(length, 1, 'ft', 'in')).toBeCloseTo(12, 9)
    expect(convert(length, 1, 'm', 'cm')).toBeCloseTo(100, 9)
    expect(convert(getQuantity('distance'), 1, 'mi', 'yd')).toBeCloseTo(1760, 6)
    expect(convert(getQuantity('volume'), 1, 'cup', 'fl_oz')).toBeCloseTo(8, 6)
    expect(convert(getQuantity('volume'), 2, 'l', 'ml')).toBe(2000)
  })

  it('round-trips every pair of units', () => {
    for (const quantity of QUANTITIES) {
      for (const from of quantity.units) {
        for (const to of quantity.units) {
          const there = convert(quantity, 7.5, from.id, to.id)
          expect(convert(quantity, there, to.id, from.id), `${quantity.id}: ${from.id} to ${to.id}`).toBeCloseTo(7.5, 6)
        }
      }
    }
  })

  it('turns speed into pace', () => {
    expect(convert(speed, 10, 'kmh', 'min_km')).toBeCloseTo(6, 9)
    expect(convert(speed, 12, 'kmh', 'min_km')).toBeCloseTo(5, 9)
    expect(convert(speed, 6, 'mph', 'min_mi')).toBeCloseTo(10, 9)
    expect(convert(speed, 3.6, 'kmh', 'mps')).toBeCloseTo(1, 9)
  })
})

describe('convertToAll', () => {
  it('reads a value in every other unit', () => {
    const results = convertToAll(weight, 100, 'kg')
    expect(results.map((result) => result.unit.id)).toEqual(['lb', 'st', 'oz', 'g'])
    expect(results[0]?.text).toBe('220.5')
    expect(results[1]).toMatchObject({ text: '15.75', detail: '15 st 10.5 lb' })
    expect(results[3]?.text).toBe('100,000')
  })

  it('gives height in feet and inches', () => {
    const feet = convertToAll(length, 180, 'cm').find((result) => result.unit.id === 'ft')
    expect(feet).toMatchObject({ text: '5.906', detail: '5 ft 10.9 in' })
  })

  it('writes paces as minutes and seconds', () => {
    const results = convertToAll(speed, 10, 'kmh')
    expect(results.find((result) => result.unit.id === 'min_km')?.text).toBe('6:00')
    expect(results.find((result) => result.unit.id === 'min_mi')?.text).toBe('9:39')
  })

  it('does not offer paces as something to type', () => {
    expect(speed.units.filter((unit) => !unit.outputOnly).map((unit) => unit.id)).toEqual(['kmh', 'mph', 'mps'])
  })
})

describe('formatting', () => {
  it('keeps about four significant figures', () => {
    expect(formatConverted(220.462)).toBe('220.5')
    expect(formatConverted(15.7473)).toBe('15.75')
    expect(formatConverted(2.20462)).toBe('2.205')
    expect(formatConverted(0.0283495)).toBe('0.0283')
    expect(formatConverted(10460)).toBe('10,460')
    expect(formatConverted(100)).toBe('100')
    expect(formatConverted(-2.5)).toBe('−2.5')
  })

  it('formats paces, carrying seconds into minutes', () => {
    expect(formatPace(5.5)).toBe('5:30')
    expect(formatPace(4.9999)).toBe('5:00')
    expect(formatPace(0)).toBe('–')
  })
})
