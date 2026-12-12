import { describe, expect, it } from 'vitest'
import { monthTick } from './monthTick'

const at = (year: number, month: number, day = 15) => new Date(year, month - 1, day).getTime()

describe('monthTick', () => {
  it('gives the year in full on the first label and where it changes', () => {
    expect(monthTick(at(2025, 11))).toBe('Nov 2025')
    expect(monthTick(at(2026, 2), at(2025, 11))).toBe('Feb 2026')
  })

  it('gives the month alone within a year', () => {
    expect(monthTick(at(2026, 8), at(2026, 2))).toBe('Aug')
  })
})
