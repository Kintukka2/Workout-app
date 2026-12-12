import { describe, expect, it } from 'vitest'
import { getBiomarker } from '@/data/biomarkers'
import type { BiomarkerDef } from '@/data/types'
import {
  decimalsFor,
  displayUnit,
  formatRange,
  formatResult,
  formatValue,
  fromCanonical,
  isKnownUnit,
  isPlausible,
  prettyUnit,
  rangeInUnit,
  resolveValue,
  sameUnit,
  tidyUnit,
  toCanonical,
  unitsFor,
} from './units'

const def = (id: string): BiomarkerDef => {
  const found = getBiomarker(id)
  if (!found) throw new Error(`no marker ${id}`)
  return found
}

describe('tidyUnit', () => {
  it('gives units their usual spelling', () => {
    expect(tidyUnit('umol/L')).toBe('µmol/L')
    expect(tidyUnit('ug/L')).toBe('µg/L')
    expect(tidyUnit('MG/DL')).toBe('mg/dL')
    expect(tidyUnit('mmol/l')).toBe('mmol/L')
    expect(tidyUnit(' g/l ')).toBe('g/L')
    expect(tidyUnit('(mmol/L)')).toBe('mmol/L')
    expect(tidyUnit('mm/hr')).toBe('mm/h')
    expect(tidyUnit(undefined)).toBe('')
  })

  it('restores powers of ten however they were flattened', () => {
    for (const printed of ['x10 9/L', 'x10^9/L', 'X10^9/L', '10*9/L', 'x10(9)/L', 'x 10^9 /L', '10^9/L', 'x10E9/L']) {
      expect(tidyUnit(printed), printed).toBe('10^9/L')
    }
    expect(tidyUnit('x10 12/L')).toBe('10^12/L')
    expect(tidyUnit('x10E3/uL')).toBe('10^3/µL')
    expect(tidyUnit('K/uL')).toBe('10^3/µL')
    expect(tidyUnit('M/uL')).toBe('10^6/µL')
  })

  it('keeps international units as written', () => {
    expect(tidyUnit('mIU/L')).toBe('mIU/L')
    expect(tidyUnit('miu/l')).toBe('mIU/L')
    expect(tidyUnit('uIU/mL')).toBe('µIU/mL')
  })

  it('leaves an unknown unit readable', () => {
    expect(tidyUnit('umol/24h')).toBe('µmol/24h')
    expect(tidyUnit('widgets')).toBe('widgets')
  })

  it('does not read a plain number of units as a power of ten', () => {
    expect(tidyUnit('1000/uL')).toBe('1000/uL')
  })
})

describe('prettyUnit', () => {
  it('sets powers and squares as superscripts', () => {
    expect(prettyUnit('10^9/L')).toBe('×10⁹/L')
    expect(prettyUnit('x10 12/L')).toBe('×10¹²/L')
    expect(prettyUnit('mL/min/1.73m2')).toBe('mL/min/1.73m²')
    expect(prettyUnit('umol/L')).toBe('µmol/L')
  })

  it('prints nothing for a bare ratio', () => {
    expect(prettyUnit('ratio')).toBe('')
    expect(prettyUnit('index')).toBe('')
    expect(prettyUnit(undefined)).toBe('')
  })
})

describe('isKnownUnit and sameUnit', () => {
  it('knows catalogue units, their alternatives and common ones', () => {
    for (const unit of ['mmol/L', 'mg/dL', 'x10^9/L', '%', 'fL', 'pg', 'mIU/L', 'ukat/L', 'mL/min/1.73m2', 'K/uL']) expect(isKnownUnit(unit), unit).toBe(true)
    for (const unit of ['serum', 'H', 'L', '12', 'Fasting']) expect(isKnownUnit(unit), unit).toBe(false)
  })

  it('compares spellings', () => {
    expect(sameUnit('umol/L', 'µmol/L')).toBe(true)
    expect(sameUnit('mIU/L', 'mU/L')).toBe(true)
    expect(sameUnit('mmol/L', 'mg/dL')).toBe(false)
    expect(sameUnit(undefined, '')).toBe(true)
  })
})

describe('conversion', () => {
  it('uses the catalogue for its own units', () => {
    expect(toCanonical(def('glucose'), 90, 'mg/dL')).toBeCloseTo(4.995, 3)
    expect(fromCanonical(def('glucose'), 5, 'mg/dL')).toBeCloseTo(90.09, 1)
    expect(toCanonical(def('hba1c'), 5.4, '%')).toBeCloseTo(35.5, 1)
    expect(toCanonical(def('creatinine'), 96, 'umol/L')).toBe(96)
    expect(toCanonical(def('tsh'), 1.8, 'mIU/L')).toBe(1.8)
  })

  it('adds the units laboratories print that the catalogue lacks', () => {
    expect(toCanonical(def('uric_acid'), 0.35, 'mmol/L')).toBeCloseTo(350, 6)
    expect(fromCanonical(def('uric_acid'), 350, 'mmol/L')).toBeCloseTo(0.35, 6)
    expect(toCanonical(def('vitamin_d'), 30, 'ug/L')).toBeCloseTo(74.88, 2)
    expect(toCanonical(def('egfr'), 88, 'mL/min')).toBe(88)
    expect(toCanonical(def('wbc'), 6.2, 'G/L')).toBe(6.2)
    expect(unitsFor(def('uric_acid'))).toEqual(['µmol/L', 'mg/dL', 'mmol/L'])
  })

  it('returns nothing for a unit the marker is never reported in', () => {
    expect(toCanonical(def('neutrophils'), 55, '%')).toBeUndefined()
    expect(fromCanonical(def('sodium'), 140, 'mg/dL')).toBeUndefined()
  })

  it('takes an empty unit as canonical', () => {
    expect(toCanonical(def('sodium'), 140, undefined)).toBe(140)
    expect(toCanonical(def('sodium'), 140, '')).toBe(140)
  })

  it('converts a range bound by bound', () => {
    expect(rangeInUnit(def('glucose'), { low: 4, high: 6 }, 'mg/dL')).toEqual({ low: expect.closeTo(72.07, 1), high: expect.closeTo(108.1, 1) })
    expect(rangeInUnit(def('ldl_cholesterol'), { high: 3 }, 'mmol/L')).toEqual({ high: 3 })
    expect(rangeInUnit(def('ldl_cholesterol'), undefined, 'mmol/L')).toBeUndefined()
  })
})

describe('resolveValue', () => {
  it('converts a value that came with a unit', () => {
    expect(resolveValue(def('total_cholesterol'), 190, 'mg/dL')).toEqual({ value: expect.closeTo(4.91, 2), unit: 'mg/dL', inferred: false })
    expect(resolveValue(def('sodium'), 140, 'mmol/L')).toEqual({ value: 140, unit: 'mmol/L', inferred: false })
  })

  it('works out a missing unit from the size of the value', () => {
    expect(resolveValue(def('hematocrit'), 0.45, undefined)).toEqual({ value: 45, unit: 'L/L', inferred: true })
    expect(resolveValue(def('hematocrit'), 45, undefined)).toEqual({ value: 45, unit: '%', inferred: false })
    expect(resolveValue(def('hemoglobin'), 15.1, '')).toEqual({ value: 151, unit: 'g/dL', inferred: true })
    expect(resolveValue(def('sodium'), 140, undefined)).toEqual({ value: 140, unit: 'mmol/L', inferred: false })
  })

  it('refuses a unit the marker does not have', () => {
    expect(resolveValue(def('lymphocytes'), 32, '%')).toBeUndefined()
  })

  it('falls back to the canonical unit when no unit makes the value plausible', () => {
    expect(resolveValue(def('sodium'), 0, undefined)).toEqual({ value: 0, unit: 'mmol/L', inferred: false })
  })
})

describe('isPlausible', () => {
  it('accepts values near the range and rejects those far from it', () => {
    expect(isPlausible(def('sodium'), 140)).toBe(true)
    expect(isPlausible(def('sodium'), 1.4)).toBe(false)
    expect(isPlausible(def('creatine_kinase'), 2400)).toBe(true)
    expect(isPlausible(def('hematocrit'), 0.45)).toBe(false)
    expect(isPlausible(def('ldl_cholesterol'), 0)).toBe(true)
    expect(isPlausible(def('ferritin'), 0)).toBe(false)
    expect(isPlausible(def('sodium'), -1)).toBe(false)
  })
})

describe('formatting', () => {
  it('keeps precision comparable across units', () => {
    expect(decimalsFor(def('total_cholesterol'))).toBe(1)
    expect(decimalsFor(def('total_cholesterol'), 'mg/dL')).toBe(0)
    expect(decimalsFor(def('hba1c'), '%')).toBe(1)
    expect(decimalsFor(def('hemoglobin'), 'g/dL')).toBe(1)
    expect(decimalsFor(def('hematocrit'), 'L/L')).toBe(2)
    expect(decimalsFor(def('creatinine'), 'mg/dL')).toBe(2)
    expect(decimalsFor(undefined)).toBe(2)
  })

  it('formats a canonical value in a unit', () => {
    expect(formatValue(def('total_cholesterol'), 4.7)).toBe('4.7')
    expect(formatValue(def('total_cholesterol'), 4.7, { unit: 'mg/dL' })).toBe('182')
    expect(formatValue(def('hba1c'), 34, { unit: '%' })).toBe('5.3')
    expect(formatValue(def('egfr'), 90, { comparator: '>' })).toBe('>90')
    expect(formatValue(def('sodium'), undefined)).toBe('–')
    expect(formatValue(undefined, 26)).toBe('26')
    expect(formatValue(undefined, 2.315)).toBe('2.315')
  })

  it('prints a result as the laboratory did when shown in its reported unit', () => {
    const result = { value: 45, rawValue: 0.45, rawUnit: 'L/L' }
    expect(formatResult(def('hematocrit'), result, 'L/L')).toBe('0.45')
    expect(formatResult(def('hematocrit'), result, '%')).toBe('45')
    expect(formatResult(def('hematocrit'), result)).toBe('45')
    expect(formatResult(def('cystatin_c'), { value: 0.845, rawValue: 0.845, rawUnit: 'mg/L' }, 'mg/L')).toBe('0.845')
    expect(formatResult(def('basophils'), { value: 0.1, comparator: '<' })).toBe('<0.10')
    expect(formatResult(undefined, { value: 26 })).toBe('26')
  })

  it('formats ranges', () => {
    expect(formatRange(def('sodium'), { low: 137, high: 145 })).toBe('137 – 145')
    expect(formatRange(def('ldl_cholesterol'), { high: 3 })).toBe('under 3.0')
    expect(formatRange(def('egfr'), { low: 60 })).toBe('over 60')
    expect(formatRange(def('ldl_cholesterol'), { high: 3 }, 'mg/dL')).toBe('under 116')
    expect(formatRange(def('sodium'), undefined)).toBe('')
    expect(formatRange(def('sodium'), {})).toBe('')
  })
})

describe('displayUnit', () => {
  it('shows a marker as the laboratory reported it', () => {
    expect(displayUnit(def('glucose'), { unit: 'mmol/L' })).toBe('mmol/L')
    expect(displayUnit(def('glucose'), { unit: 'mmol/L', rawUnit: 'mg/dL' })).toBe('mg/dL')
    expect(displayUnit(def('tsh'), { unit: 'mU/L', rawUnit: 'mIU/L' })).toBe('mIU/L')
  })

  it('lets the owner choose another unit of the marker', () => {
    expect(displayUnit(def('glucose'), { unit: 'mmol/L' }, 'mg/dL')).toBe('mg/dL')
    expect(displayUnit(def('glucose'), { unit: 'mmol/L', rawUnit: 'mg/dL' }, 'mmol/L')).toBe('mmol/L')
    expect(displayUnit(def('glucose'), { unit: 'mmol/L' }, 'furlongs')).toBe('mmol/L')
  })

  it('ignores a reported unit it cannot convert', () => {
    expect(displayUnit(def('glucose'), { unit: 'mmol/L', rawUnit: 'furlongs' })).toBe('mmol/L')
  })

  it('shows a custom marker in the unit stored with it', () => {
    expect(displayUnit(undefined, { unit: 'mmol/L' })).toBe('mmol/L')
    expect(displayUnit(undefined, undefined)).toBe('')
  })
})
