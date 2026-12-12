// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { statsWindow, type MuscleVolume } from '@/domain/trainingStats'
import {
  airyLabel,
  bandScaleMax,
  bucketLabel,
  bucketTitle,
  bucketUnit,
  deltaOf,
  formatE1rm,
  formatHoursAhead,
  formatRecordDetail,
  formatRecordValue,
  formatSet,
  formatSets,
  formatVolume,
  furthestUnderBand,
  periodCode,
  previousLabel,
  volumeIn,
} from './text'

const metric = { weight: 'kg', distance: 'km' } as const
const imperial = { weight: 'lb', distance: 'mi' } as const
const TODAY = '2026-12-12'

describe('formatSet', () => {
  it('writes a set the way its exercise is tracked', () => {
    expect(formatSet({ weightKg: 100, reps: 5 }, 'weight_reps', metric)).toBe('100 kg × 5')
    expect(formatSet({ weightKg: 61.25, reps: 8 }, 'weight_reps', metric)).toBe('61.25 kg × 8')
    expect(formatSet({ reps: 12 }, 'weight_reps', metric)).toBe('12 reps')
    expect(formatSet({ reps: 1 }, 'bodyweight_reps', metric)).toBe('1 rep')
    expect(formatSet({ weightKg: 10, reps: 8 }, 'weighted_bodyweight', metric)).toBe('+10 kg × 8')
    expect(formatSet({ reps: 9 }, 'weighted_bodyweight', metric)).toBe('9 reps')
    expect(formatSet({ weightKg: 20, reps: 6 }, 'assisted_bodyweight', metric)).toBe('6 reps · 20 kg assist')
    expect(formatSet({ durationSec: 75 }, 'duration', metric)).toBe('1 min 15 s')
    expect(formatSet({ distanceM: 5200, durationSec: 1500 }, 'distance_duration', metric)).toBe('5.2 km · 25:00')
    expect(formatSet({ weightKg: 60, distanceM: 20 }, 'weight_distance', metric)).toBe('60 kg × 20 m')
  })

  it('converts to the user’s units', () => {
    expect(formatSet({ weightKg: 100, reps: 5 }, 'weight_reps', imperial)).toBe('220.5 lb × 5')
    expect(formatSet({ distanceM: 1609.344, durationSec: 480 }, 'distance_duration', imperial)).toBe('1 mi · 8:00')
  })
})

describe('records', () => {
  it('writes a record value in its own unit', () => {
    expect(formatRecordValue('weight', 102.5, metric)).toBe('102.5 kg')
    expect(formatRecordValue('e1rm', 116.6667, metric)).toBe('116.7 kg')
    // Worked-out values keep one precision, so a column of them lines up.
    expect(formatRecordValue('e1rm', 98, metric)).toBe('98.0 kg')
    expect(formatRecordValue('volume', 2392.5, metric)).toBe('2,393 kg')
    expect(formatRecordValue('session_volume', 6480, imperial)).toBe('14,286 lb')
    expect(formatRecordValue('reps', 12, metric)).toBe('12 reps')
    expect(formatRecordValue('reps', 1, metric)).toBe('1 rep')
    expect(formatRecordValue('duration', 80, metric)).toBe('1 min 20 s')
    expect(formatRecordValue('distance', 5240, metric)).toBe('5.24 km')
  })

  it('adds what a record was set with, when that says something', () => {
    expect(formatRecordDetail({ type: 'e1rm', weightKg: 100, reps: 6 }, 'kg')).toBe('100 kg × 6')
    expect(formatRecordDetail({ type: 'volume', weightKg: 90, reps: 10 }, 'kg')).toBe('90 kg × 10')
    expect(formatRecordDetail({ type: 'weight', weightKg: 105, reps: 3 }, 'kg')).toBe('× 3')
    expect(formatRecordDetail({ type: 'reps', weightKg: 100, reps: 8 }, 'kg')).toBe('at 100 kg')
    // Bodyweight reps and session volume carry nothing more.
    expect(formatRecordDetail({ type: 'reps', weightKg: 0, reps: 14 }, 'kg')).toBeUndefined()
    expect(formatRecordDetail({ type: 'session_volume' }, 'kg')).toBeUndefined()
    expect(formatRecordDetail({ type: 'duration' }, 'kg')).toBeUndefined()
  })
})

describe('volume', () => {
  it('rounds to whole units and is written in full', () => {
    expect(volumeIn(1234.56, 'kg')).toBe(1235)
    expect(volumeIn(100, 'lb')).toBe(220)
    expect(formatVolume(153185.4, 'kg')).toBe('153,185 kg')
    // One rule for a column: no value is shortened while its neighbours are not.
    expect([34012, 22913.4, 21004, 9996].map((kg) => formatVolume(kg, 'kg'))).toEqual(['34,012 kg', '22,913 kg', '21,004 kg', '9,996 kg'])
    expect(formatVolume(672, 'kg')).toBe('672 kg')
    expect(formatVolume(100, 'lb')).toBe('220 lb')
    // Only past ten million, and then with a fixed decimal.
    expect(formatVolume(12_345_678, 'kg')).toBe('12.3M kg')
    expect(formatVolume(20_000_000, 'kg')).toBe('20.0M kg')
  })
})

describe('worked-out values', () => {
  it('gives every estimated 1RM one decimal', () => {
    expect([104.5, 98, 95, 92.2].map((kg) => formatE1rm(kg, 'kg'))).toEqual(['104.5 kg', '98.0 kg', '95.0 kg', '92.2 kg'])
    expect(formatE1rm(100, 'lb')).toBe('220.5 lb')
  })

  it('gives every count of credited sets one decimal', () => {
    expect([14.4, 13, 8, 5, 7.5].map(formatSets)).toEqual(['14.4', '13.0', '8.0', '5.0', '7.5'])
  })
})

describe('periods and buckets', () => {
  it('names a period and what it is compared with', () => {
    expect(periodCode(statsWindow('4w', TODAY))).toBe('4W')
    expect(periodCode(statsWindow('all', TODAY))).toBe('All')
    expect(previousLabel(statsWindow('7d', TODAY))).toBe('vs previous 7 days')
    expect(previousLabel(statsWindow('1y', TODAY))).toBe('vs previous 1 year')
  })

  it('labels bars by what they cover', () => {
    const week = statsWindow('7d', TODAY)
    expect(week.buckets.map((b) => bucketLabel(b, week))).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])
    expect(bucketTitle(week.buckets[6])).toBe('Sat 12 Dec')
    expect(bucketUnit(week)).toBe('day')

    const month = statsWindow('4w', TODAY)
    expect(month.buckets.map((b) => bucketLabel(b, month))).toEqual(['15 Nov', '22 Nov', '29 Nov', '6 Dec'])
    expect(bucketTitle(month.buckets[3])).toBe('6–12 Dec')
    expect(bucketUnit(month)).toBe('week')

    const year = statsWindow('1y', TODAY)
    expect(bucketLabel(year.buckets[0], year)).toBe('14 Dec')
    expect(bucketUnit(year)).toBe('4 weeks')

    // A short history under "all" is shown day by day, with dates once it runs past a week.
    const short = statsWindow('all', TODAY, '2026-12-03')
    expect(bucketLabel(short.buckets[0], short)).toBe('3 Dec')
    const long = statsWindow('all', TODAY, '2023-01-01')
    expect(bucketUnit(long)).toBe('13 weeks')
    expect(bucketLabel(long.buckets[0], long)).toMatch(/^[A-Z][a-z]{2} \d{2}$/)
    const decade = statsWindow('all', TODAY, '2015-01-01')
    expect(bucketUnit(decade)).toBe('year')
    expect(bucketLabel(decade.buckets.at(-1) ?? decade.buckets[0], decade)).toBe('2026')
  })

  it('gives long series of bars room between their labels', () => {
    expect(airyLabel('9 Mar', 8)).toBe('9 Mar')
    expect(airyLabel('9 Mar', 30).trim()).toBe('9 Mar')
    expect(airyLabel('9 Mar', 30).length).toBeGreaterThan(5)
  })
})

describe('small formatters', () => {
  it('rounds a recovery time to what the model can know', () => {
    expect(formatHoursAhead(0.4)).toBe('under an hour')
    expect(formatHoursAhead(13.6)).toBe('14 h')
    expect(formatHoursAhead(47.4)).toBe('47 h')
    expect(formatHoursAhead(60)).toBe('3 days')
  })

  it('turns a change into a delta, or nothing when there is nothing to compare', () => {
    expect(deltaOf(undefined, 'percent')).toBeUndefined()
    expect(deltaOf({ delta: 5 }, 'percent')).toBeUndefined()
    expect(deltaOf({ delta: 5 }, 'count')).toEqual({ value: 5, good: 'neutral' })
    expect(deltaOf({ delta: -3, percent: -7.24 }, 'percent', 'vs last')).toEqual({ value: -7, unit: '%', decimals: 0, good: 'neutral', label: 'vs last' })
    expect(deltaOf({ delta: 30, percent: 33.3 }, 'percent')).toEqual({ value: 33, unit: '%', decimals: 0, good: 'neutral' })
    // Every percentage has the same precision, and a change under half a percent is none.
    expect(deltaOf({ delta: 1, percent: 0.4 }, 'percent')?.value).toBe(0)
    expect(deltaOf({ delta: -1, percent: -0.4 }, 'percent')?.value).toBe(0)
  })

  it('never colours a change against the period before: there is no goal to judge it by', () => {
    for (const change of [{ delta: 5, percent: 12 }, { delta: -5, percent: -12 }]) {
      expect(deltaOf(change, 'percent')?.good).toBe('neutral')
      expect(deltaOf(change, 'count')?.good).toBe('neutral')
    }
  })

  it('scales the band chart to its rows, never below the band', () => {
    const row = (weeklySets: number): MuscleVolume => ({ muscle: 'chest', sets: weeklySets, weeklySets, status: 'low' })
    expect(bandScaleMax([])).toBe(24)
    expect(bandScaleMax([row(8), row(14.7)])).toBe(24)
    expect(bandScaleMax([row(31)])).toBe(36)
  })
})

describe('the muscles the dashboard names', () => {
  const row = (muscle: MuscleVolume['muscle'], weeklySets: number): MuscleVolume => ({
    muscle,
    sets: weeklySets * 4,
    weeklySets,
    status: weeklySets <= 0 ? 'none' : weeklySets < 10 ? 'low' : weeklySets > 20 ? 'high' : 'in_range',
  })

  it('lists the five furthest under the band, lowest first', () => {
    const muscles = [row('quads', 14), row('chest', 6.6), row('obliques', 1.6), row('traps', 5.4), row('adductors', 3.3), row('side_delts', 4), row('calves', 8.3), row('lats', 22)]
    const { rows, under } = furthestUnderBand(muscles)
    expect(under).toBe(true)
    expect(rows.map((m) => m.muscle)).toEqual(['obliques', 'adductors', 'side_delts', 'traps', 'chest'])
    expect(furthestUnderBand(muscles, 2).rows.map((m) => m.muscle)).toEqual(['obliques', 'adductors'])
  })

  it('leaves out muscles with no sets at all: they are counted, not listed', () => {
    const { rows } = furthestUnderBand([row('neck', 0), row('abductors', 0), row('chest', 6), row('quads', 12)])
    expect(rows.map((m) => m.muscle)).toEqual(['chest'])
  })

  it('shows the lowest as they stand when nothing is under the band', () => {
    const { rows, under } = furthestUnderBand([row('quads', 14), row('lats', 22), row('chest', 11), row('neck', 0)])
    expect(under).toBe(false)
    expect(rows.map((m) => m.muscle)).toEqual(['chest', 'quads', 'lats'])
    expect(furthestUnderBand([])).toEqual({ rows: [], under: false })
  })
})
