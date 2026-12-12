import { describe, expect, it } from 'vitest'
import {
  EMPTY,
  convertWeight,
  formatCompact,
  formatCount,
  formatDate,
  formatDateTime,
  formatDayRange,
  formatDelta,
  formatDistance,
  formatDuration,
  formatEnergy,
  formatGrams,
  formatHeight,
  formatLength,
  formatNumber,
  formatPercent,
  formatRelativeDay,
  formatRelativeTime,
  formatTime,
  formatTimer,
  formatVolume,
  formatWeight,
  toDate,
  toDayString,
  unitLabel,
  weightToKg,
} from './format'

describe('formatNumber', () => {
  it('groups thousands and rounds to whole numbers by default', () => {
    expect(formatNumber(1284)).toBe('1,284')
    expect(formatNumber(82.6)).toBe('83')
    expect(formatNumber(0)).toBe('0')
  })

  it('drops trailing zeros up to maxDecimals and keeps them with decimals', () => {
    expect(formatNumber(82.5, { maxDecimals: 2 })).toBe('82.5')
    expect(formatNumber(82, { maxDecimals: 2 })).toBe('82')
    expect(formatNumber(82, { decimals: 1 })).toBe('82.0')
    expect(formatNumber(81.256, { maxDecimals: 2 })).toBe('81.26')
  })

  it('uses a real minus sign and never prints negative zero', () => {
    expect(formatNumber(-3)).toBe('−3')
    expect(formatNumber(-0.04, { maxDecimals: 1 })).toBe('0')
  })

  it('adds a plus sign on request', () => {
    expect(formatNumber(2.4, { maxDecimals: 1, sign: true })).toBe('+2.4')
    expect(formatNumber(0, { sign: true })).toBe('0')
  })

  it('shows a dash for missing values', () => {
    expect(formatNumber(null)).toBe(EMPTY)
    expect(formatNumber(undefined)).toBe(EMPTY)
    expect(formatNumber(Number.NaN)).toBe(EMPTY)
    expect(formatNumber(null, { fallback: '0' })).toBe('0')
  })
})

describe('compact, percent, delta, count', () => {
  it('keeps small numbers in full and shortens large ones', () => {
    expect(formatCompact(948)).toBe('948')
    expect(formatCompact(6480)).toBe('6,480')
    expect(formatCompact(12_940)).toBe('12.9K')
    expect(formatCompact(4_200_000)).toBe('4.2M')
    expect(formatCompact(-15_000)).toBe('−15K')
    expect(formatCompact(250_400)).toBe('250K')
  })

  it('formats percentages and signed changes', () => {
    expect(formatPercent(42)).toBe('42%')
    expect(formatPercent(18.64, { maxDecimals: 1 })).toBe('18.6%')
    expect(formatDelta(2.44)).toBe('+2.4')
    expect(formatDelta(-1)).toBe('−1')
    expect(formatDelta(0)).toBe('0')
  })

  it('pluralises counts', () => {
    expect(formatCount(1, 'set')).toBe('1 set')
    expect(formatCount(3, 'set')).toBe('3 sets')
    expect(formatCount(2, 'entry', 'entries')).toBe('2 entries')
  })
})

describe('units', () => {
  it('formats weight in the requested unit', () => {
    expect(formatWeight(82.5, 'kg')).toBe('82.5 kg')
    expect(formatWeight(81.25, 'kg')).toBe('81.25 kg')
    expect(formatWeight(100, 'kg')).toBe('100 kg')
    expect(formatWeight(82.5, 'lb')).toBe('181.9 lb')
    expect(formatWeight(82.5, 'kg', { unit: false })).toBe('82.5')
    expect(formatWeight(null, 'kg')).toBe(EMPTY)
  })

  it('round-trips pounds through kilograms', () => {
    expect(convertWeight(weightToKg(45, 'lb'), 'lb')).toBeCloseTo(45, 10)
    expect(weightToKg(100, 'kg')).toBe(100)
  })

  it('formats length and height', () => {
    expect(formatLength(94.5, 'cm')).toBe('94.5 cm')
    expect(formatLength(94.5, 'in')).toBe('37.2 in')
    expect(formatHeight(178, 'cm')).toBe('178 cm')
    expect(formatHeight(178, 'in')).toBe('5′10″')
  })

  it('formats distance, energy, volume and grams', () => {
    expect(formatDistance(5240, 'km')).toBe('5.24 km')
    expect(formatDistance(5240, 'mi')).toBe('3.26 mi')
    expect(formatEnergy(2340)).toBe('2,340 kcal')
    expect(formatEnergy(1000, 'kJ')).toBe('4,184 kJ')
    expect(formatVolume(750)).toBe('750 ml')
    expect(formatVolume(2500)).toBe('2.5 L')
    expect(formatVolume(750, 'fl_oz')).toBe('25.4 fl oz')
    expect(formatGrams(142)).toBe('142 g')
    expect(formatGrams(0.5)).toBe('0.5 g')
    expect(unitLabel('fl_oz')).toBe('fl oz')
  })
})

describe('formatDuration', () => {
  it('summarises in the short style', () => {
    expect(formatDuration(3909)).toBe('1h 5m')
    expect(formatDuration(3600)).toBe('1h')
    expect(formatDuration(2700)).toBe('45m')
    expect(formatDuration(30)).toBe('30s')
    expect(formatDuration(0)).toBe('0s')
  })

  it('keeps seconds in the full style', () => {
    expect(formatDuration(90, 'full')).toBe('1m 30s')
    expect(formatDuration(120, 'full')).toBe('2m')
    expect(formatDuration(3909, 'full')).toBe('1h 5m 9s')
  })

  it('formats clocks and sentences', () => {
    expect(formatDuration(95, 'clock')).toBe('1:35')
    expect(formatDuration(3909, 'clock')).toBe('1:05:09')
    expect(formatDuration(5, 'clock')).toBe('0:05')
    expect(formatDuration(3909, 'long')).toBe('1 hr 5 min')
    expect(formatTimer(null)).toBe('0:00')
    expect(formatDuration(null)).toBe(EMPTY)
  })
})

describe('dates', () => {
  const now = new Date(2026, 11, 12, 10, 30) // Sat 12 Dec 2026, 10:30 local

  it('reads day strings as local midnight', () => {
    const date = toDate('2026-12-12')
    expect(date.getFullYear()).toBe(2026)
    expect(date.getMonth()).toBe(11)
    expect(date.getDate()).toBe(12)
    expect(date.getHours()).toBe(0)
    expect(toDayString(date)).toBe('2026-12-12')
    expect(toDayString(now.getTime())).toBe('2026-12-12')
  })

  it('formats dates in each style', () => {
    expect(formatDate('2026-12-12')).toBe('12 Dec')
    expect(formatDate('2026-12-12', 'medium')).toBe('12 Dec 2026')
    expect(formatDate('2026-12-12', 'weekday')).toBe('Sat 12 Dec')
    expect(formatDate('2026-12-12', 'long')).toBe('Saturday 12 December')
    expect(formatDate('2026-12-12', 'month')).toBe('December 2026')
    expect(formatDate('2026-12-12', 'auto', now)).toBe('12 Dec')
    expect(formatDate('2025-03-04', 'auto', now)).toBe('4 Mar 2025')
    expect(formatDate(null)).toBe(EMPTY)
    expect(formatDate('not a date')).toBe(EMPTY)
  })

  it('formats time of day', () => {
    const morning = new Date(2026, 11, 12, 7, 42)
    expect(formatTime(morning)).toBe('07:42')
    expect(formatTime(morning, true)).toBe('7:42 am')
    expect(formatDateTime(morning)).toBe('Sat 12 Dec · 07:42')
  })

  it('names days relative to today', () => {
    expect(formatRelativeDay('2026-12-12', now)).toBe('Today')
    expect(formatRelativeDay('2026-12-11', now)).toBe('Yesterday')
    expect(formatRelativeDay('2026-12-13', now)).toBe('Tomorrow')
    expect(formatRelativeDay('2026-12-09', now)).toBe('3d ago')
    expect(formatRelativeDay('2026-12-15', now)).toBe('in 3d')
    expect(formatRelativeDay('2026-11-20', now)).toBe('20 Nov')
    expect(formatRelativeDay('2025-11-20', now)).toBe('20 Nov 2025')
  })

  it('names instants relative to now', () => {
    const at = (minutesAgo: number) => now.getTime() - minutesAgo * 60_000
    expect(formatRelativeTime(at(0.2), now)).toBe('Just now')
    expect(formatRelativeTime(at(5), now)).toBe('5m ago')
    expect(formatRelativeTime(at(130), now)).toBe('2h ago')
    expect(formatRelativeTime(at(60 * 24), now)).toBe('Yesterday')
    expect(formatRelativeTime(at(60 * 24 * 3), now)).toBe('3d ago')
    expect(formatRelativeTime(at(60 * 24 * 21), now)).toBe('3w ago')
  })

  it('formats day ranges', () => {
    expect(formatDayRange('2026-12-06', '2026-12-12')).toBe('6–12 Dec')
    expect(formatDayRange('2026-11-28', '2026-12-04')).toBe('28 Nov – 4 Dec')
    expect(formatDayRange('2025-12-28', '2026-01-03')).toBe('28 Dec 2025 – 3 Jan 2026')
  })
})
