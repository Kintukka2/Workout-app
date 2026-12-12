import { describe, expect, it } from 'vitest'
import { at } from '@/test/factories'
import { lastDoneParts, lastDoneText } from './lastDone'

const now = at(2026, 12, 12, 18, 30)
const minutesAgo = (minutes: number): number => now - minutes * 60_000

describe('lastDoneText', () => {
  it('says Now within the hour', () => {
    expect(lastDoneText(now, now)).toBe('Now')
    expect(lastDoneText(minutesAgo(1), now)).toBe('Now')
    expect(lastDoneText(minutesAgo(59), now)).toBe('Now')
  })

  it('counts hours on the same day', () => {
    expect(lastDoneText(minutesAgo(60), now)).toBe('1 h ago')
    expect(lastDoneText(minutesAgo(125), now)).toBe('2 h ago')
    expect(lastDoneText(at(2026, 12, 12, 0, 5), now)).toBe('18 h ago')
  })

  it('counts days from yesterday to a fortnight back, by the calendar', () => {
    // Late last night is a day ago, not twenty hours.
    expect(lastDoneText(at(2026, 12, 11, 22), now)).toBe('1 d ago')
    expect(lastDoneText(at(2026, 12, 9, 7), now)).toBe('3 d ago')
    expect(lastDoneText(at(2026, 11, 29, 7), now)).toBe('13 d ago')
  })

  it('gives the date after that, with the year once it is another one', () => {
    expect(lastDoneText(at(2026, 11, 28, 7), now)).toBe('28 Nov')
    expect(lastDoneText(at(2026, 1, 3, 7), now)).toBe('3 Jan')
    expect(lastDoneText(at(2025, 9, 30, 7), now)).toBe('30 Sep 2025')
  })

  it('says Never for a routine that has not been done, and Now if the clock was set back', () => {
    expect(lastDoneText(undefined, now)).toBe('Never')
    expect(lastDoneText(now + 5 * 60_000, now)).toBe('Now')
  })
})

describe('lastDoneParts', () => {
  it('splits what is set large from what follows it small', () => {
    expect(lastDoneParts(minutesAgo(5), now)).toEqual({ value: 'Now' })
    expect(lastDoneParts(minutesAgo(125), now)).toEqual({ value: '2', unit: 'h ago' })
    expect(lastDoneParts(at(2026, 12, 9, 7), now)).toEqual({ value: '3', unit: 'd ago' })
    expect(lastDoneParts(at(2026, 11, 28, 7), now)).toEqual({ value: '28', unit: 'Nov' })
    expect(lastDoneParts(at(2025, 9, 30, 7), now)).toEqual({ value: '30', unit: 'Sep 2025' })
    expect(lastDoneParts(undefined, now)).toEqual({ value: 'Never' })
  })
})
