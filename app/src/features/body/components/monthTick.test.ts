import { describe, expect, it } from 'vitest'
import { monthTick } from './monthTick'

const at = (year: number, month: number, day = 15) => new Date(year, month - 1, day).getTime()

describe('monthTick', () => {
  it('gives the year in full on the first label', () => {
    expect(monthTick(at(2026, 3))).toBe('Mar 2026')
  })

  it('gives the month alone while the year stays the same', () => {
    expect(monthTick(at(2026, 5), at(2026, 3))).toBe('May')
    expect(monthTick(at(2026, 11, 26), at(2026, 9))).toBe('Nov')
  })

  it('names the year again where it changes', () => {
    expect(monthTick(at(2027, 1), at(2026, 11))).toBe('Jan 2027')
  })

  it('never writes a two-digit year, which reads as a day of the month', () => {
    for (const label of [monthTick(at(2026, 3)), monthTick(at(2026, 5), at(2026, 3)), monthTick(at(2027, 1), at(2026, 11))]) expect(label).not.toMatch(/ \d{2}$/)
  })
})
