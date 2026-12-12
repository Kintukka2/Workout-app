// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { addDays } from './dates'
import { consistency, countByDay, dayStreak, weekStreak } from './streaks'

// 2026-12-07 is a Monday; "today" in these tests is Wednesday 2026-12-09.
const TODAY = '2026-12-09'

/** `n` training days in the week starting `monday`. */
function week(monday: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(monday, i * 2))
}

describe('weekStreak', () => {
  it('is zero with no training', () => {
    expect(weekStreak([], { today: TODAY })).toEqual({
      current: 0,
      longest: 0,
      thisWeek: 0,
      target: 3,
      thisWeekMet: false,
    })
  })

  it('counts consecutive weeks that met the target', () => {
    const days = [...week('2026-11-16', 3), ...week('2026-11-23', 3), ...week('2026-11-30', 4)]
    const streak = weekStreak(days, { today: TODAY })
    // The current week has no sessions yet, but it is not over, so the streak stands.
    expect(streak.current).toBe(3)
    expect(streak.longest).toBe(3)
    expect(streak.thisWeek).toBe(0)
    expect(streak.thisWeekMet).toBe(false)
  })

  it('adds the current week once it meets the target', () => {
    const days = [...week('2026-11-30', 3), '2026-12-07', '2026-12-08', '2026-12-09']
    const streak = weekStreak(days, { today: TODAY })
    expect(streak.current).toBe(2)
    expect(streak.thisWeek).toBe(3)
    expect(streak.thisWeekMet).toBe(true)
  })

  it('breaks on a week below target', () => {
    const days = [...week('2026-11-16', 3), ...week('2026-11-23', 2), ...week('2026-11-30', 3)]
    const streak = weekStreak(days, { today: TODAY })
    expect(streak.current).toBe(1)
    expect(streak.longest).toBe(1)
  })

  it('remembers the longest run after a gap', () => {
    const days = [
      ...week('2026-09-07', 3),
      ...week('2026-09-14', 3),
      ...week('2026-09-21', 3),
      ...week('2026-09-28', 3),
      // gap
      ...week('2026-11-30', 3),
    ]
    const streak = weekStreak(days, { today: TODAY })
    expect(streak.current).toBe(1)
    expect(streak.longest).toBe(4)
  })

  it('counts a day once however many sessions it had', () => {
    const days = ['2026-11-30', '2026-11-30', '2026-11-30']
    expect(weekStreak(days, { today: TODAY }).current).toBe(0)
  })

  it('honours the target and the first day of the week', () => {
    const days = week('2026-11-30', 2)
    expect(weekStreak(days, { today: TODAY, target: 2 }).current).toBe(1)
    expect(weekStreak(days, { today: TODAY, target: 3 }).current).toBe(0)
    // Sunday 6 Dec belongs to the Monday week of 30 Nov, but to the Sunday week of 6 Dec.
    const sunday = ['2026-12-02', '2026-12-04', '2026-12-06']
    expect(weekStreak(sunday, { today: TODAY, weekStartsOn: 1 }).current).toBe(1)
    expect(weekStreak(sunday, { today: TODAY, weekStartsOn: 0 }).current).toBe(0)
    expect(weekStreak(sunday, { today: TODAY, weekStartsOn: 0 }).thisWeek).toBe(1)
  })

  it('ignores days after today', () => {
    const streak = weekStreak([...week('2026-12-14', 3)], { today: TODAY })
    expect(streak.current).toBe(0)
    expect(streak.longest).toBe(0)
  })
})

describe('dayStreak', () => {
  it('counts days up to today', () => {
    const streak = dayStreak(['2026-12-07', '2026-12-08', '2026-12-09'], TODAY)
    expect(streak).toEqual({ current: 3, longest: 3, todayDone: true })
  })

  it('keeps yesterday\'s run alive until today is over', () => {
    const streak = dayStreak(['2026-12-07', '2026-12-08'], TODAY)
    expect(streak).toEqual({ current: 2, longest: 2, todayDone: false })
  })

  it('resets after a missed day', () => {
    const streak = dayStreak(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07'], TODAY)
    expect(streak).toEqual({ current: 0, longest: 4, todayDone: false })
  })

  it('handles an empty history and duplicates', () => {
    expect(dayStreak([], TODAY)).toEqual({ current: 0, longest: 0, todayDone: false })
    expect(dayStreak(['2026-12-09', '2026-12-09'], TODAY).current).toBe(1)
  })
})

describe('consistency', () => {
  it('scores full marks when every week meets the target', () => {
    const days = [0, 1, 2, 3].flatMap((i) => week(addDays('2026-11-09', 7 * i), 3))
    const result = consistency(days, { today: TODAY, weeks: 5 })
    expect(result.weeks).toHaveLength(5)
    expect(result.weeks[4]).toEqual({ weekStart: '2026-12-07', count: 0, met: false })
    // The unfinished current week is not scored.
    expect(result.score).toBe(1)
    expect(result.averagePerWeek).toBe(3)
    expect(result.totalDays).toBe(12)
  })

  it('gives partial credit and caps over-achievement', () => {
    const days = [...week('2026-11-23', 1), ...week('2026-11-30', 4)]
    const result = consistency(days, { today: TODAY, weeks: 3, target: 2 })
    // Scored weeks: 1 of 2, then 4 capped to 2 of 2.
    expect(result.score).toBeCloseTo(0.75, 9)
    expect(result.averagePerWeek).toBe(2.5)
    expect(result.weeks.map((w) => w.met)).toEqual([false, true, false])
  })

  it('includes the current week once it is met', () => {
    const days = ['2026-12-07', '2026-12-08', '2026-12-09']
    const result = consistency(days, { today: TODAY, weeks: 2 })
    expect(result.score).toBe(0.5)
    expect(result.weeks[1]?.met).toBe(true)
  })

  it('returns zeros for no training', () => {
    const result = consistency([], { today: TODAY, weeks: 4 })
    expect(result.score).toBe(0)
    expect(result.averagePerWeek).toBe(0)
    expect(result.totalDays).toBe(0)
  })

  it('counts entries per day', () => {
    const counts = countByDay(['2026-12-01', '2026-12-01', '2026-12-03'])
    expect(counts.get('2026-12-01')).toBe(2)
    expect(counts.get('2026-12-03')).toBe(1)
    expect(counts.has('2026-12-02')).toBe(false)
  })
})
