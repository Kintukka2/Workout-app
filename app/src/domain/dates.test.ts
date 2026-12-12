// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  ageFromBirthYear,
  dayAt,
  dayEnd,
  dayStart,
  dayToDate,
  describeDuration,
  diffDays,
  durationParts,
  eachDay,
  endOfMonth,
  endOfWeek,
  isDay,
  isInRange,
  lastDays,
  lastWeeks,
  monthKey,
  rangeLastDays,
  secondsBetween,
  splitDuration,
  startOfMonth,
  startOfWeek,
  toDay,
  weekday,
} from './dates'

describe('dates', () => {
  it('formats local days', () => {
    expect(toDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(toDay(new Date(2026, 11, 31, 0, 0).getTime())).toBe('2026-12-31')
  })

  it('validates day strings', () => {
    expect(isDay('2026-02-28')).toBe(true)
    expect(isDay('2024-02-29')).toBe(true)
    expect(isDay('2026-02-30')).toBe(false)
    expect(isDay('2026-2-3')).toBe(false)
    expect(isDay('nope')).toBe(false)
    expect(isDay(20260101)).toBe(false)
  })

  it('round-trips through Date at local midnight', () => {
    const d = dayToDate('2026-03-29')
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 2, 29, 0])
    expect(toDay(dayStart('2026-03-29'))).toBe('2026-03-29')
    expect(toDay(dayEnd('2026-03-29'))).toBe('2026-03-29')
    expect(dayEnd('2026-03-29') + 1).toBe(dayStart('2026-03-30'))
    expect(new Date(dayAt('2026-03-29', 18, 30)).getHours()).toBe(18)
  })

  it('adds and subtracts days across month, year and leap boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01')
    expect(addDays('2026-06-15', 0)).toBe('2026-06-15')
    expect(addDays('2026-01-01', 365)).toBe('2027-01-01')
  })

  it('counts calendar days, unaffected by daylight saving', () => {
    expect(diffDays('2026-01-01', '2026-01-01')).toBe(0)
    expect(diffDays('2026-03-01', '2026-04-01')).toBe(31)
    expect(diffDays('2026-10-01', '2026-11-01')).toBe(31)
    expect(diffDays('2026-04-01', '2026-03-01')).toBe(-31)
    expect(diffDays('2024-01-01', '2025-01-01')).toBe(366)
  })

  it('finds week boundaries for Monday and Sunday starts', () => {
    // 2026-12-09 is a Wednesday.
    expect(weekday('2026-12-09')).toBe(3)
    expect(startOfWeek('2026-12-09', 1)).toBe('2026-12-07')
    expect(endOfWeek('2026-12-09', 1)).toBe('2026-12-13')
    expect(startOfWeek('2026-12-09', 0)).toBe('2026-12-06')
    expect(endOfWeek('2026-12-09', 0)).toBe('2026-12-12')
    // A Sunday belongs to the week that started the previous Monday.
    expect(startOfWeek('2026-12-13', 1)).toBe('2026-12-07')
    expect(startOfWeek('2026-12-13', 0)).toBe('2026-12-13')
    // A Monday starts its own week.
    expect(startOfWeek('2026-12-07', 1)).toBe('2026-12-07')
  })

  it('handles months', () => {
    expect(startOfMonth('2026-02-17')).toBe('2026-02-01')
    expect(endOfMonth('2026-02-17')).toBe('2026-02-28')
    expect(endOfMonth('2024-02-01')).toBe('2024-02-29')
    expect(endOfMonth('2026-12-05')).toBe('2026-12-31')
    expect(monthKey('2026-02-17')).toBe('2026-02')
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2026-03-15', -3)).toBe('2025-12-15')
    expect(addMonths('2026-11-30', 3)).toBe('2027-02-28')
  })

  it('lists days and weeks', () => {
    expect(eachDay('2026-02-27', '2026-03-02')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02'])
    expect(eachDay('2026-03-02', '2026-03-01')).toEqual([])
    expect(lastDays(3, '2026-03-01')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01'])
    expect(lastDays(0, '2026-03-01')).toEqual([])
    expect(lastWeeks(3, '2026-12-09', 1)).toEqual(['2026-11-23', '2026-11-30', '2026-12-07'])
    expect(rangeLastDays(7, '2026-12-09')).toEqual({ from: '2026-12-03', to: '2026-12-09' })
  })

  it('tests range membership with open bounds', () => {
    expect(isInRange('2026-05-05', {})).toBe(true)
    expect(isInRange('2026-05-05', { from: '2026-05-05' })).toBe(true)
    expect(isInRange('2026-05-04', { from: '2026-05-05' })).toBe(false)
    expect(isInRange('2026-05-06', { to: '2026-05-05' })).toBe(false)
    expect(isInRange('2026-05-05', { from: '2026-05-01', to: '2026-05-05' })).toBe(true)
  })

  it('computes age and durations', () => {
    expect(ageFromBirthYear(1990, new Date(2026, 5, 1).getTime())).toBe(36)
    expect(secondsBetween(1000, 61_400)).toBe(60)
    expect(secondsBetween(5000, 1000)).toBe(0)
    expect(splitDuration(3725)).toEqual({ hours: 1, minutes: 2, seconds: 5 })
    expect(splitDuration(-4)).toEqual({ hours: 0, minutes: 0, seconds: 0 })
  })

  it('writes the time a workout took, and totals, in hours and minutes', () => {
    expect(describeDuration(137_520)).toBe('38 h 12 min')
    expect(describeDuration(18_900)).toBe('5 h 15 min')
    expect(describeDuration(2760)).toBe('46 min')
    // An empty part after a larger one is left out, and minutes are rounded.
    expect(describeDuration(18_000)).toBe('5 h')
    expect(describeDuration(3599)).toBe('1 h')
    expect(describeDuration(3629)).toBe('1 h')
    expect(describeDuration(3631)).toBe('1 h 1 min')
    // Under a minute is still a minute; nothing at all is nothing.
    expect(describeDuration(20)).toBe('1 min')
    expect(describeDuration(0)).toBe('0 min')
    expect(describeDuration(-5)).toBe('0 min')
    expect(describeDuration(Number.NaN)).toBe('0 min')
    expect(durationParts(137_520)).toEqual([
      { value: 38, unit: 'h' },
      { value: 12, unit: 'min' },
    ])
    expect(durationParts(2760)).toEqual([{ value: 46, unit: 'min' }])
  })

  it('keeps the seconds of a set or a hold until the hour', () => {
    expect(describeDuration(45, 's')).toBe('45 s')
    expect(describeDuration(75, 's')).toBe('1 min 15 s')
    expect(describeDuration(120, 's')).toBe('2 min')
    expect(describeDuration(0, 's')).toBe('0 s')
    expect(describeDuration(3599, 's')).toBe('59 min 59 s')
    expect(describeDuration(3725, 's')).toBe('1 h 2 min')
    expect(durationParts(75, 's')).toEqual([
      { value: 1, unit: 'min' },
      { value: 15, unit: 's' },
    ])
  })
})
