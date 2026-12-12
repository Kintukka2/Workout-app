import { describe, expect, it } from 'vitest'
import type { CardioSession, DailyCheckin, MuscleId } from '@/data/types'
import { MUSCLE_IDS } from '@/data/types'
import { addDays } from '@/domain/dates'
import { computeReadiness } from '@/domain/readiness'
import type { MuscleRecovery } from '@/domain/recovery'
import {
  cardioTotals,
  checkinTrend,
  formatHoursToFresh,
  formatPace,
  formatSleep,
  freshnessView,
  joinWords,
  lastReading,
  missingReadinessInputs,
  readinessLevers,
  readingBaseline,
  startingDraft,
} from './recovery'

const TODAY = '2026-12-12'
const checkin = (day: string, values: Partial<DailyCheckin> = {}): DailyCheckin => ({ day, createdAt: 0, updatedAt: 0, ...values })

/** Thirty days of steady readings before today, as a baseline. */
const history = Array.from({ length: 30 }, (_, i) => checkin(addDays(TODAY, -(i + 1)), { sleepHours: 7.5, restingHr: 54, hrvMs: 60 }))

describe('readinessLevers', () => {
  it('ranks what would raise the score by the points it would add', () => {
    const today = checkin(TODAY, { sleepHours: 6, sleepQuality: 3, soreness: 4, energy: 3, stress: 2, mood: 4 })
    const readiness = computeReadiness({ day: TODAY, checkin: today, history })!
    const levers = readinessLevers(readiness, today)
    expect(levers.map((l) => l.id)).toEqual(['soreness', 'sleep', 'energy'])
    expect(levers[0]).toMatchObject({ title: 'Less soreness', detail: '4/5' })
    expect(levers[1]).toMatchObject({ title: 'Sleep 8 hours', detail: '6 h, quality 3/5' })
    expect(levers.every((l) => l.gain >= 1)).toBe(true)
    expect(levers.map((l) => l.gain)).toEqual([...levers.map((l) => l.gain)].sort((a, b) => b - a))
  })

  it('counts eight hours of sleep at the quality that was logged', () => {
    const today = checkin(TODAY, { sleepHours: 6, sleepQuality: 3 })
    const readiness = computeReadiness({ day: TODAY, checkin: today })!
    // Sleep alone: 60 for six hours and 50 for quality give 56; eight hours would give 80.
    expect(readiness.score).toBe(56)
    expect(readinessLevers(readiness, today)).toEqual([{ id: 'sleep', title: 'Sleep 8 hours', detail: '6 h, quality 3/5', gain: 24 }])
  })

  it('asks for better quality once the hours are there', () => {
    const today = checkin(TODAY, { sleepHours: 8.5, sleepQuality: 2 })
    const readiness = computeReadiness({ day: TODAY, checkin: today })!
    expect(readinessLevers(readiness, today)[0]).toMatchObject({ id: 'sleep', title: 'Better sleep quality' })
  })

  it('measures HRV and resting heart rate against their baseline, not perfection', () => {
    const today = checkin(TODAY, { hrvMs: 48, restingHr: 59 })
    const readiness = computeReadiness({ day: TODAY, checkin: today, history })!
    const levers = readinessLevers(readiness, today)
    expect(levers.map((l) => l.id).sort()).toEqual(['hrv', 'resting_hr'])
    // HRV 20% under baseline scores 40; back on baseline is 70, at 60% of the weight.
    expect(levers.find((l) => l.id === 'hrv')?.gain).toBe(18)
    const steady = computeReadiness({ day: TODAY, checkin: checkin(TODAY, { hrvMs: 66, restingHr: 52 }), history })!
    expect(readinessLevers(steady)).toEqual([])
  })

  it('has nothing to suggest when everything is at its best', () => {
    const today = checkin(TODAY, { sleepHours: 8, sleepQuality: 5, soreness: 1, energy: 5, stress: 1, mood: 5 })
    expect(readinessLevers(computeReadiness({ day: TODAY, checkin: today })!, today)).toEqual([])
  })

  it('respects the limit', () => {
    const today = checkin(TODAY, { sleepHours: 5, sleepQuality: 2, soreness: 5, energy: 1, stress: 5, mood: 1 })
    const readiness = computeReadiness({ day: TODAY, checkin: today })!
    expect(readinessLevers(readiness, today)).toHaveLength(3)
    expect(readinessLevers(readiness, today, 6)).toHaveLength(5)
  })
})

describe('missingReadinessInputs', () => {
  it('names what the score had no data for, heaviest first', () => {
    const readiness = computeReadiness({ day: TODAY, checkin: checkin(TODAY, { sleepHours: 7, energy: 3 }) })!
    expect(missingReadinessInputs(readiness)).toEqual(['soreness', 'HRV', 'training', 'resting heart rate', 'stress', 'mood'])
    expect(missingReadinessInputs(null)).toHaveLength(8)
  })

  it('joins words for a sentence', () => {
    expect(joinWords([])).toBe('')
    expect(joinWords(['HRV'])).toBe('HRV')
    expect(joinWords(['HRV', 'stress'])).toBe('HRV and stress')
    expect(joinWords(['HRV', 'stress', 'mood'])).toBe('HRV, stress and mood')
  })
})

describe('startingDraft', () => {
  it('starts from the usual sleep and the middle of each scale', () => {
    const recent = [checkin('2026-12-09', { sleepHours: 7 }), checkin('2026-12-10', { sleepHours: 7.3 }), checkin('2026-12-11', { sleepHours: 8.25 })]
    expect(startingDraft(null, recent)).toEqual({ sleepHours: 7.25, sleepQuality: 3, energy: 3, soreness: 2, stress: 2, mood: 3 })
    expect(startingDraft(undefined).sleepHours).toBe(7.5)
  })

  it('starts from today when there is an entry', () => {
    const today = checkin(TODAY, { sleepHours: 6.5, sleepQuality: 4, energy: 2, soreness: 5, stress: 1, mood: 4, restingHr: 52, hrvMs: 71, steps: 9000 })
    expect(startingDraft(today)).toEqual({ sleepHours: 6.5, sleepQuality: 4, energy: 2, soreness: 5, stress: 1, mood: 4, restingHr: 52, hrvMs: 71, steps: 9000 })
  })

  it('leaves optional readings out until they are logged', () => {
    const draft = startingDraft(checkin(TODAY, { sleepHours: 7 }))
    expect('restingHr' in draft || 'hrvMs' in draft || 'steps' in draft).toBe(false)
  })

  it('finds the latest logged reading', () => {
    const recent = [checkin('2026-12-09', { restingHr: 55 }), checkin('2026-12-10', { restingHr: 53, hrvMs: 62 }), checkin('2026-12-11', {})]
    expect(lastReading(recent, 'restingHr')).toBe(53)
    expect(lastReading(recent, 'hrvMs')).toBe(62)
    expect(lastReading(recent, 'steps')).toBeUndefined()
  })
})

describe('checkinTrend', () => {
  const checkins = [
    checkin('2026-11-20', { sleepHours: 6 }),
    checkin('2026-11-25', { sleepHours: 7 }),
    checkin('2026-11-29', { sleepHours: 7.5 }),
    checkin('2026-12-05', { sleepHours: 8 }),
    checkin('2026-12-11', { sleepHours: 6.5, restingHr: 54 }),
  ]

  it('gives one point per day of the window, with gaps', () => {
    const trend = checkinTrend(checkins, 'sleepHours', TODAY)
    expect(trend.points).toHaveLength(14)
    expect(trend.points[0]).toEqual({ day: '2026-11-29', value: 7.5 })
    expect(trend.points[13]).toEqual({ day: TODAY, value: null })
    expect(trend.points.filter((p) => p.value !== null)).toHaveLength(3)
    expect(trend.count).toBe(3)
  })

  it('reports the latest value and the averages of this window and the one before', () => {
    const trend = checkinTrend(checkins, 'sleepHours', TODAY)
    expect(trend.latest).toEqual({ day: '2026-12-11', value: 6.5 })
    expect(trend.average).toBeCloseTo((7.5 + 8 + 6.5) / 3)
    expect(trend.previousAverage).toBeCloseTo(6.5)
  })

  it('is empty without readings', () => {
    const trend = checkinTrend(checkins, 'hrvMs', TODAY)
    expect(trend.count).toBe(0)
    expect(trend.latest).toBeUndefined()
    expect(trend.average).toBeUndefined()
    expect(trend.previousAverage).toBeUndefined()
  })

  it('takes a baseline from the thirty days before, five readings at least', () => {
    expect(readingBaseline(history, 'hrvMs', TODAY)).toBe(60)
    expect(readingBaseline(history.slice(0, 4), 'hrvMs', TODAY)).toBeUndefined()
    expect(readingBaseline([...history, checkin(TODAY, { hrvMs: 200 })], 'hrvMs', TODAY)).toBe(60)
    expect(readingBaseline(history, 'restingHr', addDays(TODAY, 40))).toBeUndefined()
  })

  it('formats hours of sleep', () => {
    expect(formatSleep(7.5)).toBe('7h 30m')
    expect(formatSleep(8)).toBe('8h')
    expect(formatSleep(7.33)).toBe('7h 20m')
    expect(formatSleep(0.1)).toBe('6m')
    expect(formatSleep(0)).toBe('0m')
    expect(formatSleep(undefined)).toBe('–')
  })
})

describe('freshnessView', () => {
  const recovery = (overrides: Partial<Record<MuscleId, Partial<MuscleRecovery>>>): Record<MuscleId, MuscleRecovery> =>
    Object.fromEntries(
      MUSCLE_IDS.map((muscle) => [muscle, { muscle, freshness: 1, fatigue: 0, hoursToFresh: 0, status: 'fresh', ...overrides[muscle] }]),
    ) as Record<MuscleId, MuscleRecovery>

  it('splits muscles into ready and recovering', () => {
    const view = freshnessView(
      recovery({
        quads: { freshness: 0.3, hoursToFresh: 40, lastTrainedAt: 1, status: 'fatigued' },
        glutes: { freshness: 0.6, hoursToFresh: 12, lastTrainedAt: 1, status: 'recovering' },
        chest: { freshness: 0.85, lastTrainedAt: 1 },
      }),
    )
    expect(view.recovering.map((m) => m.muscle)).toEqual(['glutes', 'quads'])
    expect(view.ready).toHaveLength(18)
    expect(view.ready.slice(0, 3).map((m) => m.muscle)).toEqual(['chest', 'front_delts', 'side_delts'])
    expect(view.intensity.quads).toBe(0.3)
    expect(view.untrained).toBe(false)
  })

  it('says when nothing was trained at all', () => {
    const view = freshnessView(recovery({}))
    expect(view.untrained).toBe(true)
    expect(view.recovering).toEqual([])
  })

  it('words the time until a muscle is ready', () => {
    expect(formatHoursToFresh(0)).toBe('ready')
    expect(formatHoursToFresh(0.8)).toBe('ready in 1 h')
    expect(formatHoursToFresh(13.4)).toBe('ready in 13 h')
    expect(formatHoursToFresh(50)).toBe('ready in 2 d')
  })
})

describe('cardio', () => {
  const session = (values: Partial<CardioSession>): CardioSession => ({ id: 'x', day: TODAY, startedAt: 0, activity: 'run', durationSec: 1800, createdAt: 0, updatedAt: 0, ...values })

  it('gives runs and walks a pace and rides a speed', () => {
    expect(formatPace(session({ distanceM: 5000, durationSec: 1615 }), 'km')).toBe('5:23 /km')
    expect(formatPace(session({ distanceM: 5000, durationSec: 1615 }), 'mi')).toBe('8:40 /mi')
    expect(formatPace(session({ activity: 'cycle', distanceM: 27400, durationSec: 3600 }), 'km')).toBe('27.4 km/h')
    expect(formatPace(session({ activity: 'cycle', distanceM: 16093.44, durationSec: 3600 }), 'mi')).toBe('10 mph')
  })

  it('gives nothing without a distance or for other activities', () => {
    expect(formatPace(session({}), 'km')).toBeUndefined()
    expect(formatPace(session({ activity: 'row', distanceM: 2000 }), 'km')).toBeUndefined()
    expect(formatPace(session({ distanceM: 0 }), 'km')).toBeUndefined()
  })

  it('totals a range of days', () => {
    const sessions = [
      session({ day: '2026-12-07', durationSec: 1800, distanceM: 5000 }),
      session({ day: '2026-12-09', durationSec: 2400 }),
      session({ day: '2026-12-13', durationSec: 3000, distanceM: 8000 }),
      session({ day: '2026-12-01', durationSec: 9999, distanceM: 9999 }),
    ]
    expect(cardioTotals(sessions, '2026-12-07', '2026-12-13')).toEqual({ sessions: 3, durationSec: 7200, distanceM: 13000 })
    expect(cardioTotals([], '2026-12-07', '2026-12-13')).toEqual({ sessions: 0, durationSec: 0, distanceM: 0 })
  })
})
