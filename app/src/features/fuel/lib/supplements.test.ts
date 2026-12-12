import { describe, expect, it } from 'vitest'
import { addDays } from '@/domain/dates'
import { describeSupplement, formatDose, formatWeekdays, supplementStreak, takenDaysBySupplement } from './supplements'

const TODAY = '2026-12-12' // a Saturday

/** The `n` days before today, most recent first. */
const before = (...offsets: number[]) => offsets.map((n) => addDays(TODAY, -n))

describe('supplementStreak', () => {
  it('counts days in a row for a daily supplement', () => {
    expect(supplementStreak([TODAY, ...before(1, 2, 3)], TODAY)).toEqual({ current: 4, longest: 4, takenToday: true })
  })

  it('does not break while today is still open', () => {
    expect(supplementStreak(before(1, 2, 3), TODAY)).toEqual({ current: 3, longest: 3, takenToday: false })
  })

  it('breaks on a missed day and remembers the longest run', () => {
    expect(supplementStreak([TODAY, ...before(2, 3, 4, 5, 6)], TODAY)).toEqual({ current: 1, longest: 5, takenToday: true })
    expect(supplementStreak([], TODAY)).toEqual({ current: 0, longest: 0, takenToday: false })
  })

  it('skips days off for a scheduled supplement', () => {
    // Monday, Wednesday, Friday. Friday the 11th, Wednesday the 9th and Monday the 7th taken.
    const schedule = [1, 3, 5]
    const taken = ['2026-12-11', '2026-12-09', '2026-12-07']
    expect(supplementStreak(taken, TODAY, schedule)).toEqual({ current: 3, longest: 3, takenToday: false })
    // Wednesday missed: the streak is Friday alone, the longest run is Friday the 4th back to Monday the 30th.
    const broken = ['2026-12-11', '2026-12-07', '2026-12-04', '2026-12-02', '2026-11-30']
    expect(supplementStreak(broken, TODAY, schedule)).toEqual({ current: 1, longest: 4, takenToday: false })
  })

  it('waits for a scheduled today before counting it', () => {
    const schedule = [6] // Saturdays
    expect(supplementStreak(['2026-12-05', '2026-11-28'], TODAY, schedule)).toEqual({ current: 2, longest: 2, takenToday: false })
    expect(supplementStreak([TODAY, '2026-12-05', '2026-11-28'], TODAY, schedule)).toEqual({ current: 3, longest: 3, takenToday: true })
  })

  it('treats an empty or full schedule as every day', () => {
    expect(supplementStreak(before(1, 2), TODAY, []).current).toBe(2)
    expect(supplementStreak(before(1, 2), TODAY, [0, 1, 2, 3, 4, 5, 6]).current).toBe(2)
  })
})

describe('wording', () => {
  it('groups log days by supplement', () => {
    const map = takenDaysBySupplement([
      { supplementId: 'a', day: '2026-12-10' },
      { supplementId: 'a', day: '2026-12-11' },
      { supplementId: 'b', day: '2026-12-11' },
    ])
    expect([...(map.get('a') ?? [])]).toEqual(['2026-12-10', '2026-12-11'])
    expect(map.get('b')?.size).toBe(1)
  })

  it('formats a dose', () => {
    expect(formatDose({ doseAmount: 5, doseUnit: 'g' })).toBe('5 g')
    expect(formatDose({ doseAmount: 2, doseUnit: 'capsule' })).toBe('2 capsules')
    expect(formatDose({ doseAmount: 1, doseUnit: 'capsule' })).toBe('1 capsule')
    expect(formatDose({ doseAmount: 2.5, doseUnit: 'mg' })).toBe('2.5 mg')
    expect(formatDose({})).toBe('')
  })

  it('lists weekdays from Monday', () => {
    expect(formatWeekdays([5, 1, 3])).toBe('Mon, Wed, Fri')
    expect(formatWeekdays([0, 6])).toBe('Sat, Sun')
    expect(formatWeekdays([])).toBe('')
    expect(formatWeekdays(undefined)).toBe('')
  })

  it('describes a supplement in a line', () => {
    expect(describeSupplement({ doseAmount: 5, doseUnit: 'g', timing: 'any' })).toBe('5 g · Any time')
    expect(describeSupplement({ timing: 'evening', daysOfWeek: [1, 4] })).toBe('Evening · Mon, Thu')
  })
})
