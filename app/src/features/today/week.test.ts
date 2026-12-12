import { describe, expect, it } from 'vitest'
import type { Day, Workout } from '@/data/types'
import { weekSummary } from './week'

/** A workout reduced to what the summary reads. */
function workout(day: Day, sets: number, volumeKg: number): Pick<Workout, 'day' | 'totals'> {
  return { day, totals: { exercises: 1, sets, reps: sets * 8, volumeKg, prs: 0 } }
}

// 2026-12-07 is a Monday; 2026-12-12 a Saturday.
const options = { today: '2026-12-10', weekStartsOn: 1, target: 4 } as const

describe('weekSummary', () => {
  it('lays out the seven days of the week that contains today', () => {
    const week = weekSummary([], options)
    expect(week.weekStart).toBe('2026-12-07')
    expect(week.weekEnd).toBe('2026-12-13')
    expect(week.days.map((d) => d.letter).join('')).toBe('MTWTFSS')
    expect(week.days.map((d) => d.date)).toEqual([7, 8, 9, 10, 11, 12, 13])
    expect(week.days.filter((d) => d.isToday).map((d) => d.day)).toEqual(['2026-12-10'])
    expect(week.days.filter((d) => d.isFuture).map((d) => d.name)).toEqual(['Friday', 'Saturday', 'Sunday'])
  })

  it('starts on Sunday when the week does', () => {
    const week = weekSummary([], { ...options, weekStartsOn: 0 })
    expect(week.weekStart).toBe('2026-12-06')
    expect(week.days.map((d) => d.letter).join('')).toBe('SMTWTFS')
  })

  it('counts training days, sets and volume of this week only', () => {
    const week = weekSummary(
      [
        workout('2026-12-07', 20, 6000),
        workout('2026-12-08', 18, 9000),
        workout('2026-12-08', 4, 500), // a second session the same day is still one training day
        workout('2026-11-20', 30, 9999),
        workout('2026-12-14', 30, 9999),
      ],
      options,
    )
    expect(week.sessions).toBe(2)
    expect(week.remaining).toBe(2)
    expect(week.sets).toBe(42)
    expect(week.volumeKg).toBe(15500)
    expect(week.days[1]).toMatchObject({ workouts: 2, sets: 22, volumeKg: 9500 })
    expect(week.maxDaySets).toBe(22)
  })

  it('never reports a goal below one or a negative remainder', () => {
    const week = weekSummary([workout('2026-12-07', 10, 1), workout('2026-12-09', 10, 1)], { ...options, target: 0 })
    expect(week.target).toBe(1)
    expect(week.remaining).toBe(0)
    expect(weekSummary([], options).maxDaySets).toBe(1)
  })

  it('compares volume with last week, in total and to the same weekday', () => {
    const lastWeek = [workout('2026-11-30', 20, 8000), workout('2026-12-01', 20, 6000), workout('2026-12-04', 20, 6000)]
    const week = weekSummary([...lastWeek, workout('2026-12-07', 20, 8000), workout('2026-12-09', 20, 7000)], options)
    expect(week.lastWeek).toEqual({ sessions: 3, volumeKg: 20000, volumeToDateKg: 14000 })
    expect(week.shareOfLastWeek).toBeCloseTo(0.75)
    expect(week.verdict).toEqual({ kind: 'ahead', differenceKg: 1000 })
  })

  it('says behind, level or beaten as the numbers have it', () => {
    const lastWeek = [workout('2026-11-30', 20, 10000), workout('2026-12-03', 20, 10000)]
    expect(weekSummary([...lastWeek, workout('2026-12-07', 20, 6000)], options).verdict).toEqual({ kind: 'behind', differenceKg: -14000 })
    // Within 2.5% of last week's total counts as level.
    expect(weekSummary([...lastWeek, workout('2026-12-07', 20, 19600)], options).verdict).toEqual({ kind: 'level', differenceKg: -400 })
    const beaten = weekSummary([...lastWeek, workout('2026-12-07', 20, 21000)], options).verdict
    expect(beaten.kind).toBe('beaten')
    if (beaten.kind === 'beaten') expect(beaten.fraction).toBeCloseTo(0.05)
  })

  it('has no verdict to give without a last week or before the first session', () => {
    const empty = weekSummary([workout('2026-12-07', 20, 6000)], options)
    expect(empty.verdict).toEqual({ kind: 'no_baseline' })
    expect(empty.shareOfLastWeek).toBeUndefined()
    const notStarted = weekSummary([workout('2026-12-01', 20, 6000)], options)
    expect(notStarted.verdict).toEqual({ kind: 'not_started', lastWeekKg: 6000 })
    expect(notStarted.shareOfLastWeek).toBe(0)
  })
})
