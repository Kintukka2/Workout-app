import { describe, expect, it } from 'vitest'
import { capsKeepingUnits } from './core'

describe('capsKeepingUnits', () => {
  it('upper-cases words and leaves units as written', () => {
    expect(capsKeepingUnits('Target 2,950 kcal')).toBe('TARGET 2,950 kcal')
    expect(capsKeepingUnits('Goal 80.5 kg')).toBe('GOAL 80.5 kg')
    expect(capsKeepingUnits('Typical 30 – 400 µg/L')).toBe('TYPICAL 30 – 400 µg/L')
    expect(capsKeepingUnits('Optimal 1.0–1.3 mmol/L')).toBe('OPTIMAL 1.0–1.3 mmol/L')
  })

  it('treats a plain word after a number as a word', () => {
    expect(capsKeepingUnits('Band 10–20 sets')).toBe('BAND 10–20 SETS')
    expect(capsKeepingUnits('15 Nov')).toBe('15 NOV')
  })

  it('handles text with no number', () => {
    expect(capsKeepingUnits('Typical')).toBe('TYPICAL')
    expect(capsKeepingUnits('')).toBe('')
  })
})
