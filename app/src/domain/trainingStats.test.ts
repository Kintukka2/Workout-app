// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import type { Exercise, PersonalRecord, Workout, WorkoutSet } from '@/data/types'
import { at, makeExercise, makeSet, makeWorkout, makeWorkoutExercise, resetFactoryIds } from '@/test/factories'
import { addDays, diffDays, toDay } from './dates'
import { achievedRepMaxes, estimate1RM } from './e1rm'
import { exerciseHistory } from './history'
import { replayRecords } from './records'
import {
  bestSet,
  bucketTotals,
  changeFrom,
  exerciseMeasures,
  exerciseTotals,
  groupByMonth,
  groupRecordEvents,
  measureSeries,
  measureValue,
  muscleContributors,
  muscleTrend,
  muscleVolumes,
  recordEvents,
  repMaxes,
  searchWorkouts,
  sessionBests,
  STATS_PERIODS,
  statsWindow,
  strengthProfile,
  trainingTotals,
  workoutRecordEvents,
  workoutsInRange,
} from './trainingStats'
import { muscleSets, summarizeWorkout, tonnageKg, weeklyVolume } from './volume'

const bench = makeExercise({ id: 'bench', name: 'Bench Press (Barbell)', primary: ['chest'], secondary: ['triceps', 'front_delts'] })
const row = makeExercise({ id: 'row', name: 'Bent Over Row (Barbell)', primary: ['lats', 'upper_back'], secondary: ['biceps', 'rear_delts'] })
const squat = makeExercise({ id: 'squat', name: 'Squat (Barbell)', primary: ['quads', 'glutes'], secondary: ['hamstrings', 'lower_back'] })
const incline = makeExercise({ id: 'incline', name: 'Incline Bench Press (Dumbbell)', equipment: 'dumbbell', primary: ['chest'], secondary: ['front_delts'] })
const pullup = makeExercise({ id: 'pullup', name: 'Pull Up', equipment: 'bodyweight', primary: ['lats'], secondary: ['biceps'], tracking: 'bodyweight_reps' })
const plank = makeExercise({ id: 'plank', name: 'Plank', equipment: 'bodyweight', primary: ['abs'], secondary: [], tracking: 'duration' })
const index = new Map<string, Exercise>([bench, row, squat, incline, pullup, plank].map((e) => [e.id, e]))

const TODAY = '2026-12-12'

/** A workout on a day, with totals from its sets. */
function workoutOn(day: string, exercises: Parameters<typeof makeWorkout>[0], overrides: Partial<Workout> = {}): Workout {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  return makeWorkout(exercises, { startedAt: at(y, m, d, 18), ...overrides }, index)
}

/** Stamp record flags the way the repository does: replay each exercise's history, oldest first. */
function stampRecords(workouts: Workout[]): void {
  const ordered = [...workouts].sort((a, b) => a.startedAt - b.startedAt)
  const ids = new Set(ordered.flatMap((w) => w.exerciseIds))
  for (const exerciseId of ids) {
    const sessions = ordered.filter((w) => w.exerciseIds.includes(exerciseId))
    const result = replayRecords(
      sessions.map((w) => ({
        workoutId: w.id,
        ts: w.startedAt,
        tracking: index.get(exerciseId)?.tracking ?? 'weight_reps',
        sets: w.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets),
      })),
    )
    sessions.forEach((workout, i) => {
      const outcome = result.sessions[i]
      if (!outcome) return
      let first = true
      for (const entry of workout.exercises) {
        if (entry.exerciseId !== exerciseId) continue
        if (first && outcome.sessionVolumeRecord) entry.sessionVolumePR = true
        first = false
        for (const set of entry.sets) {
          const flags = outcome.setRecords.get(set.id)
          if (flags) set.prs = [...flags]
        }
      }
    })
  }
  for (const workout of workouts) workout.totals = summarizeWorkout(workout.exercises, index)
}

beforeEach(() => resetFactoryIds())

describe('statsWindow', () => {
  it('covers rolling windows that end today', () => {
    const week = statsWindow('7d', TODAY)
    expect(week.range).toEqual({ from: '2026-12-06', to: TODAY })
    expect(week.days).toBe(7)
    expect(week.previous).toEqual({ from: '2026-11-29', to: '2026-12-05' })

    const month = statsWindow('4w', TODAY)
    expect(month.range).toEqual({ from: '2026-11-15', to: TODAY })
    expect(month.previous).toEqual({ from: '2026-10-18', to: '2026-11-14' })

    expect(statsWindow('12w', TODAY).days).toBe(84)
    expect(statsWindow('1y', TODAY).days).toBe(364)
  })

  it('cuts every period into equal buckets that end today and tile the range', () => {
    for (const period of STATS_PERIODS) {
      const window = statsWindow(period, TODAY, '2026-03-09')
      const { buckets, bucketDays } = window
      expect(buckets.at(-1)?.to).toBe(TODAY)
      expect(buckets[0]?.from <= window.range.from).toBe(true)
      buckets.forEach((bucket, i) => {
        expect(diffDays(bucket.from, bucket.to) + 1).toBe(bucketDays)
        if (i > 0) expect(bucket.from).toBe(addDays(buckets[i - 1]?.to as string, 1))
      })
    }
    expect(statsWindow('7d', TODAY).buckets).toHaveLength(7)
    expect(statsWindow('4w', TODAY).buckets).toHaveLength(4)
    expect(statsWindow('12w', TODAY).buckets).toHaveLength(12)
    expect(statsWindow('1y', TODAY).buckets).toHaveLength(13)
    // The fixed periods tile exactly.
    expect(statsWindow('1y', TODAY).buckets[0]?.from).toBe(statsWindow('1y', TODAY).range.from)
  })

  it('starts "all" at the first workout and has no previous period', () => {
    const window = statsWindow('all', TODAY, '2026-03-09')
    expect(window.range).toEqual({ from: '2026-03-09', to: TODAY })
    expect(window.days).toBe(279)
    expect(window.previous).toBeUndefined()
    expect(window.bucketDays).toBe(28)
    expect(window.buckets).toHaveLength(10)
  })

  it('picks a bucket size that keeps "all" readable', () => {
    expect(statsWindow('all', TODAY).bucketDays).toBe(1)
    // Never a one-bar chart: a short history still shows a week of days.
    expect(statsWindow('all', TODAY).buckets).toHaveLength(7)
    expect(statsWindow('all', TODAY, addDays(TODAY, -9)).buckets).toHaveLength(10)
    expect(statsWindow('all', TODAY, addDays(TODAY, -60)).bucketDays).toBe(7)
    expect(statsWindow('all', TODAY, addDays(TODAY, -400)).bucketDays).toBe(28)
    expect(statsWindow('all', TODAY, addDays(TODAY, -1000)).bucketDays).toBe(91)
    expect(statsWindow('all', TODAY, addDays(TODAY, -3000)).bucketDays).toBe(364)
    expect(statsWindow('all', TODAY, addDays(TODAY, -3000)).buckets.length).toBeLessThanOrEqual(16)
    // A first day in the future is ignored.
    expect(statsWindow('all', TODAY, addDays(TODAY, 3)).range.from).toBe(TODAY)
  })

  it('averages over the weeks actually trained, never less than one', () => {
    expect(statsWindow('12w', TODAY).weeks).toBe(12)
    expect(statsWindow('12w', TODAY, '2026-01-01').weeks).toBe(12)
    // Training started two weeks ago: divide by two weeks, not twelve.
    expect(statsWindow('12w', TODAY, addDays(TODAY, -13)).weeks).toBe(2)
    expect(statsWindow('12w', TODAY, addDays(TODAY, -2)).weeks).toBe(1)
    expect(statsWindow('all', TODAY, TODAY).weeks).toBe(1)
    expect(statsWindow('all', TODAY, addDays(TODAY, -20)).weeks).toBe(3)
    expect(statsWindow('7d', TODAY).weeks).toBe(1)
  })
})

describe('totals', () => {
  const workouts = [
    workoutOn('2026-12-11', [makeWorkoutExercise('bench', [[100, 5], [100, 5]])], { durationSec: 3000 }),
    workoutOn('2026-12-11', [makeWorkoutExercise('pullup', [makeSet(undefined, 10)])], { durationSec: 600 }),
    workoutOn('2026-12-08', [makeWorkoutExercise('squat', [[140, 5], makeSet(60, 5, { type: 'warmup' })])], { durationSec: 2400 }),
    workoutOn('2026-11-20', [makeWorkoutExercise('row', [[80, 8]])], { durationSec: 1800 }),
  ]

  it('sums the stored totals and counts distinct days', () => {
    const totals = trainingTotals(workouts)
    expect(totals).toEqual({ workouts: 4, days: 3, durationSec: 7800, volumeKg: 1000 + 700 + 640, sets: 5, reps: 10 + 10 + 5 + 8, prs: 0 })
    expect(totals.volumeKg).toBe(tonnageKg(workouts))
    expect(trainingTotals([])).toEqual({ workouts: 0, days: 0, durationSec: 0, volumeKg: 0, sets: 0, reps: 0, prs: 0 })
  })

  it('selects by inclusive day range', () => {
    expect(workoutsInRange(workouts, { from: '2026-12-08', to: '2026-12-11' })).toHaveLength(3)
    expect(workoutsInRange(workouts, { from: '2026-12-09' })).toHaveLength(2)
    expect(workoutsInRange(workouts, { to: '2026-12-07' })).toHaveLength(1)
    expect(workoutsInRange(workouts, {})).toHaveLength(4)
  })

  it('buckets add up to the period', () => {
    for (const period of STATS_PERIODS) {
      const window = statsWindow(period, TODAY, '2026-11-20')
      const inRange = workoutsInRange(workouts, window.range)
      const perBucket = bucketTotals(inRange, window.buckets)
      expect(perBucket).toHaveLength(window.buckets.length)
      const total = trainingTotals(inRange)
      expect(perBucket.reduce((sum, b) => sum + b.volumeKg, 0)).toBe(total.volumeKg)
      expect(perBucket.reduce((sum, b) => sum + b.sets, 0)).toBe(total.sets)
      expect(perBucket.reduce((sum, b) => sum + b.workouts, 0)).toBe(total.workouts)
      expect(perBucket.reduce((sum, b) => sum + b.durationSec, 0)).toBe(total.durationSec)
    }
    const week = bucketTotals(workouts, statsWindow('7d', TODAY).buckets)
    expect(week.map((b) => b.workouts)).toEqual([0, 0, 1, 0, 0, 2, 0])
  })

  it('describes a change against the period before', () => {
    expect(changeFrom(110, 100)).toEqual({ delta: 10, percent: 10 })
    expect(changeFrom(90, 100).percent).toBeCloseTo(-10)
    // Nothing to compare with: no percentage.
    expect(changeFrom(5, 0)).toEqual({ delta: 5 })
  })
})

describe('muscles', () => {
  const workouts = [
    workoutOn('2026-12-10', [makeWorkoutExercise('bench', [[100, 5], [100, 5], [100, 5], makeSet(40, 10, { type: 'warmup' })]), makeWorkoutExercise('incline', [[30, 10], [30, 10]])]),
    workoutOn('2026-12-03', [makeWorkoutExercise('bench', [[100, 5], [100, 5]]), makeWorkoutExercise('row', [[80, 8], [80, 8], [80, 8]])]),
  ]

  it('gives weekly sets per muscle and their standing against the band', () => {
    const volumes = muscleVolumes(workouts, index, 2)
    const chest = volumes.find((v) => v.muscle === 'chest')
    expect(chest).toEqual({ muscle: 'chest', sets: 7, weeklySets: 3.5, status: 'low' })
    expect(volumes.find((v) => v.muscle === 'neck')).toEqual({ muscle: 'neck', sets: 0, weeklySets: 0, status: 'none' })
    expect(volumes.map((v) => v.sets)).toEqual(Object.values(muscleSets(workouts, index)))
    // The status is judged on the rounded figure that is shown.
    const edge = muscleVolumes([workoutOn('2026-12-10', [makeWorkoutExercise('bench', Array.from({ length: 299 }, () => [100, 5] as [number, number]))])], index, 30)
    expect(edge.find((v) => v.muscle === 'chest')).toMatchObject({ weeklySets: 10, status: 'in_range' })
    expect(muscleVolumes(workouts, index, 0.25).find((v) => v.muscle === 'chest')?.status).toBe('high')
  })

  it('lists the exercises that gave a muscle its sets', () => {
    const chest = muscleContributors(workouts, index, 'chest')
    expect(chest).toEqual([
      { exerciseId: 'bench', role: 'primary', workingSets: 5, sets: 5, sessions: 2 },
      { exerciseId: 'incline', role: 'primary', workingSets: 2, sets: 2, sessions: 1 },
    ])
    const delts = muscleContributors(workouts, index, 'front_delts')
    expect(delts.map((c) => [c.exerciseId, c.role, c.sets])).toEqual([
      ['bench', 'secondary', 2.5],
      ['incline', 'secondary', 1],
    ])
    for (const muscle of ['chest', 'front_delts', 'lats', 'biceps', 'quads'] as const) {
      const total = muscleContributors(workouts, index, muscle).reduce((sum, c) => sum + c.sets, 0)
      expect(total).toBe(muscleSets(workouts, index)[muscle])
    }
  })

  it('follows a muscle week by week', () => {
    const window = statsWindow('4w', TODAY)
    expect(muscleTrend(workouts, index, 'chest', window.buckets)).toEqual([0, 0, 2, 5])
    expect(muscleTrend(workouts, index, 'biceps', window.buckets)).toEqual([0, 0, 1.5, 0])
    // Calendar weeks from the weekly-volume function agree when the buckets are calendar weeks.
    const calendar = weeklyVolume(workouts, index, { weeks: 2, end: '2026-12-13' })
    const buckets = calendar.map((w) => ({ from: w.weekStart, to: addDays(w.weekStart, 6) }))
    expect(muscleTrend(workouts, index, 'chest', buckets)).toEqual(calendar.map((w) => w.muscleSets.chest))
  })
})

describe('exercises', () => {
  const workouts = [
    workoutOn('2026-12-10', [makeWorkoutExercise('bench', [[100, 5], [100, 5], [100, 5]]), makeWorkoutExercise('pullup', [makeSet(undefined, 10), makeSet(undefined, 8)]), makeWorkoutExercise('bench', [[80, 10]])]),
    workoutOn('2026-12-03', [makeWorkoutExercise('bench', [[97.5, 5]]), makeWorkoutExercise('plank', [makeSet(undefined, undefined, { durationSec: 60 })]), makeWorkoutExercise('row', [makeSet(60, 8, { type: 'warmup' })])]),
  ]

  it('totals each exercise, most sets first, in step with the workout totals', () => {
    const totals = exerciseTotals(workouts, index)
    expect(totals.map((t) => t.exerciseId)).toEqual(['bench', 'pullup', 'plank'])
    expect(totals[0]).toMatchObject({ sessions: 2, sets: 5, reps: 30, volumeKg: 1500 + 800 + 487.5 })
    expect(totals[1]).toMatchObject({ sessions: 1, sets: 2, reps: 18, volumeKg: 0 })
    expect(totals.reduce((sum, t) => sum + t.sets, 0)).toBe(workouts.reduce((sum, w) => sum + w.totals.sets, 0))
    expect(totals.reduce((sum, t) => sum + t.volumeKg, 0)).toBe(tonnageKg(workouts))
    expect(totals[0]?.lastTs).toBe(workouts[0]?.startedAt)
  })

  it('picks the set that represents a session', () => {
    const heavy = makeSet(100, 5)
    const light = makeSet(90, 9)
    expect(bestSet([makeSet(60, 5, { type: 'warmup' }), heavy, light])).toBe(light)
    expect(estimate1RM(90, 9)).toBeGreaterThan(estimate1RM(100, 5))
    // Warm-ups and unfinished sets never win.
    expect(bestSet([makeSet(200, 5, { type: 'warmup' }), makeSet(150, 5, { done: false }), heavy])).toBe(heavy)
    expect(bestSet([makeSet(200, 5, { type: 'warmup' })])).toBeUndefined()
    expect(bestSet([])).toBeUndefined()
    // Beyond the e1RM range: heaviest, then most reps.
    const high = makeSet(40, 20)
    const higher = makeSet(40, 25)
    expect(bestSet([high, higher])).toBe(higher)
    expect(bestSet([high, higher, makeSet(30, 12)])?.reps).toBe(12)
    // Bodyweight: most reps. Weighted bodyweight: most load, then reps.
    const tenReps = makeSet(undefined, 10)
    expect(bestSet([makeSet(undefined, 8), tenReps], 'bodyweight_reps')).toBe(tenReps)
    const loaded = makeSet(10, 6)
    expect(bestSet([makeSet(undefined, 12), loaded, makeSet(10, 5)], 'weighted_bodyweight')).toBe(loaded)
    // Assisted: least assistance.
    const lessHelp = makeSet(20, 6)
    expect(bestSet([makeSet(30, 10), lessHelp], 'assisted_bodyweight')).toBe(lessHelp)
    // Holds: longest. Cardio: farthest.
    const long = makeSet(undefined, undefined, { durationSec: 75 })
    expect(bestSet([makeSet(undefined, undefined, { durationSec: 60 }), long], 'duration')).toBe(long)
    const far = makeSet(undefined, undefined, { distanceM: 5000, durationSec: 1500 })
    expect(bestSet([makeSet(undefined, undefined, { distanceM: 3000, durationSec: 800 }), far], 'distance_duration')).toBe(far)
    const carry = makeSet(60, undefined, { distanceM: 20 })
    expect(bestSet([makeSet(50, undefined, { distanceM: 40 }), carry], 'weight_distance')).toBe(carry)
  })
})

describe('record events', () => {
  function history(): Workout[] {
    const workouts = [
      workoutOn('2026-11-01', [makeWorkoutExercise('bench', [[100, 5], [100, 5]]), makeWorkoutExercise('plank', [makeSet(undefined, undefined, { durationSec: 60 })])]),
      workoutOn('2026-11-08', [makeWorkoutExercise('bench', [[102.5, 5], [100, 6]]), makeWorkoutExercise('plank', [makeSet(undefined, undefined, { durationSec: 75 })])]),
      workoutOn('2026-11-15', [makeWorkoutExercise('bench', [[100, 5]]), makeWorkoutExercise('bench', [[105, 3], [100, 7]])]),
    ]
    stampRecords(workouts)
    return workouts
  }

  it('reads one event per stored flag', () => {
    const workouts = history()
    for (const workout of workouts) {
      expect(workoutRecordEvents(workout, { index })).toHaveLength(workout.totals.prs)
    }
    // The first session of an exercise is a baseline.
    expect(workoutRecordEvents(workouts[0] as Workout)).toEqual([])
    expect(workouts.reduce((sum, w) => sum + w.totals.prs, 0)).toBeGreaterThan(0)
  })

  it('carries the value of each record in its own unit', () => {
    const [, second, third] = history() as [Workout, Workout, Workout]
    const events = workoutRecordEvents(second, { index })
    const byType = (type: string) => events.filter((e) => e.exerciseId === 'bench' && e.type === type)
    expect(byType('weight')[0]).toMatchObject({ value: 102.5, weightKg: 102.5, reps: 5 })
    expect(byType('e1rm')[0]?.value).toBeCloseTo(estimate1RM(100, 6))
    expect(byType('volume')[0]).toMatchObject({ value: 600, weightKg: 100, reps: 6 })
    expect(byType('reps')[0]).toMatchObject({ value: 6, weightKg: 100 })
    expect(byType('session_volume')[0]).toMatchObject({ value: 512.5 + 600 })
    expect(byType('session_volume')[0]?.setId).toBeUndefined()
    expect(events.find((e) => e.exerciseId === 'plank')).toMatchObject({ type: 'duration', value: 75 })

    // An exercise entered twice in one workout: session volume covers both entries, and is reported once.
    const session = workoutRecordEvents(third, { index }).filter((e) => e.type === 'session_volume')
    expect(session).toHaveLength(1)
    expect(session[0]?.value).toBe(500 + 315 + 700)

    // The formula changes the e1RM value only.
    const brzycki = workoutRecordEvents(second, { index, formula: 'brzycki' }).find((e) => e.type === 'e1rm')
    expect(brzycki?.value).toBeCloseTo(estimate1RM(100, 6, { formula: 'brzycki' }))
  })

  it('lists events across workouts newest first', () => {
    const workouts = history()
    const events = recordEvents(workouts, { index })
    expect(events).toHaveLength(workouts.reduce((sum, w) => sum + w.totals.prs, 0))
    for (let i = 1; i < events.length; i++) expect((events[i - 1]?.ts ?? 0) >= (events[i]?.ts ?? 0)).toBe(true)
    expect(events[0]?.day).toBe('2026-11-15')
  })
})

describe('record groups', () => {
  it('gathers the records of one exercise in one workout, leading with the one that matters most', () => {
    const workouts = [
      workoutOn('2026-11-01', [makeWorkoutExercise('bench', [[100, 5], [90, 8]]), makeWorkoutExercise('row', [[80, 8]])]),
      workoutOn('2026-11-08', [makeWorkoutExercise('bench', [[105, 5], [90, 10]]), makeWorkoutExercise('row', [[82.5, 8]])]),
    ]
    stampRecords(workouts)
    const events = recordEvents(workouts, { index })
    const groups = groupRecordEvents(events)
    expect(groups.map((g) => g.exerciseId).sort()).toEqual(['bench', 'row'])
    expect(groups.reduce((sum, g) => sum + g.events.length, 0)).toBe(events.length)
    const benchGroup = groups.find((g) => g.exerciseId === 'bench')
    expect(benchGroup?.lead.type).toBe('e1rm')
    expect(benchGroup?.events[0]).toBe(benchGroup?.lead)
    expect(benchGroup?.events.map((e) => e.type)).toEqual(['e1rm', 'weight', 'volume', 'reps', 'session_volume'])
    expect(benchGroup?.day).toBe('2026-11-08')
    expect(groupRecordEvents([])).toEqual([])
  })
})

describe('strength profile', () => {
  const record = (exerciseId: string, value: number, type: PersonalRecord['type'] = 'e1rm'): PersonalRecord => ({
    id: `${exerciseId}|${type}`,
    exerciseId,
    type,
    value,
    workoutId: 'w',
    ts: at(2026, 12, 1),
    day: '2026-12-01',
  })

  it('rates the best estimated 1RM of each standard lift', () => {
    const profile = strengthProfile({
      records: [record('bench', 100), record('squat', 140), record('row', 90), record('incline', 60), record('bench', 120, 'weight'), record('gone', 300)],
      index,
      sex: 'male',
      bodyweightKg: 80,
    })
    // In the order of the standards: squat, bench, row. The incline press and unknown exercises have no standard.
    expect(profile.lifts.map((l) => l.lift)).toEqual(['squat', 'bench', 'row'])
    expect(profile.lifts.map((l) => l.exerciseId)).toEqual(['squat', 'bench', 'row'])
    const benchRating = profile.lifts[1]?.rating
    expect(benchRating?.oneRmKg).toBe(100)
    expect(benchRating?.level).toBe('intermediate')
    expect(benchRating?.isEstimate).toBe(true)
    const mean = profile.lifts.reduce((sum, l) => sum + l.rating.score, 0) / 3
    expect(profile.overall?.score).toBeCloseTo(mean)
  })

  it('uses the strongest variation of a lift and returns nothing without lifts', () => {
    const benchAlias = makeExercise({ id: 'bench2', name: 'Flat Bench Press', equipment: 'barbell' })
    const wider = new Map(index).set(benchAlias.id, benchAlias)
    const profile = strengthProfile({ records: [record('bench', 100), record('bench2', 110)], index: wider, sex: 'female', bodyweightKg: 60 })
    expect(profile.lifts).toHaveLength(1)
    expect(profile.lifts[0]).toMatchObject({ lift: 'bench', exerciseId: 'bench2' })
    expect(profile.lifts[0]?.rating.oneRmKg).toBe(110)

    const empty = strengthProfile({ records: [record('incline', 60)], index, sex: 'male', bodyweightKg: 80 })
    expect(empty).toEqual({ lifts: [] })
  })
})

describe('one exercise', () => {
  const workouts = [
    workoutOn('2026-11-01', [makeWorkoutExercise('bench', [makeSet(60, 5, { type: 'warmup' }), [100, 5], [100, 4]])]),
    workoutOn('2026-11-08', [makeWorkoutExercise('bench', [[90, 5], [90, 5]])], { deload: true }),
    workoutOn('2026-11-15', [makeWorkoutExercise('bench', [[102.5, 5], [95, 8], [80, 14]])]),
    workoutOn('2026-11-16', [makeWorkoutExercise('pullup', [makeSet(undefined, 9), makeSet(undefined, 7)]), makeWorkoutExercise('plank', [makeSet(undefined, undefined, { durationSec: 60 }), makeSet(undefined, undefined, { durationSec: 45 })])]),
  ]
  stampRecords(workouts)
  const benchHistory = exerciseHistory(workouts, 'bench', { tracking: 'weight_reps' })

  it('offers the measures that suit how an exercise is tracked', () => {
    expect(exerciseMeasures('weight_reps')).toEqual(['e1rm', 'topWeight', 'volume'])
    expect(exerciseMeasures('bodyweight_reps')[0]).toBe('bestReps')
    expect(exerciseMeasures('weighted_bodyweight')).toContain('topWeight')
    expect(exerciseMeasures('duration')).toEqual(['longestHold', 'totalTime'])
    expect(exerciseMeasures('distance_duration')[0]).toBe('distance')
    expect(exerciseMeasures('weight_distance')).toEqual(['topWeight', 'distance'])
  })

  it('reads a measure from a session', () => {
    const latest = benchHistory[0]
    if (!latest) throw new Error('no history')
    expect(measureValue(latest, 'e1rm')).toBe(latest.bestE1rmKg)
    expect(measureValue(latest, 'topWeight')).toBe(latest.topWeightKg)
    expect(measureValue(latest, 'topWeight')).toBe(102.5)
    expect(measureValue(latest, 'volume')).toBe(512.5 + 760 + 1120)
    expect(measureValue(latest, 'bestReps')).toBe(14)
    expect(measureValue(latest, 'totalReps')).toBe(27)

    const hold = exerciseHistory(workouts, 'plank', { tracking: 'duration' })[0]
    if (!hold) throw new Error('no history')
    expect(measureValue(hold, 'longestHold')).toBe(60)
    expect(measureValue(hold, 'totalTime')).toBe(105)
    expect(measureValue(hold, 'e1rm')).toBe(0)
  })

  it('charts a measure oldest first, without deloads unless asked', () => {
    const series = measureSeries(benchHistory, 'e1rm')
    expect(series.map((p) => p.day)).toEqual(['2026-11-01', '2026-11-15'])
    expect(series[1]?.value).toBeCloseTo(estimate1RM(95, 8))
    expect(measureSeries(benchHistory, 'volume', { includeDeloads: true }).map((p) => p.value)).toEqual([900, 900, 2392.5])
    // A measure the exercise does not have gives no points.
    expect(measureSeries(benchHistory, 'longestHold')).toEqual([])
  })

  it('sets what was lifted beside what the estimate predicts', () => {
    const rows = repMaxes(benchHistory)
    expect(rows).toHaveLength(12)
    const achieved = achievedRepMaxes(benchHistory.flatMap((entry) => entry.sets.filter((s) => s.type !== 'warmup')))
    for (const row of rows) expect(row.achievedKg).toBe(achieved.get(row.reps))
    expect(rows[0]).toMatchObject({ reps: 1, achievedKg: 102.5, achievedReps: 5 })
    expect(rows[4]).toMatchObject({ reps: 5, achievedKg: 102.5 })
    expect(rows[5]).toMatchObject({ reps: 6, achievedKg: 95, achievedReps: 8 })
    expect(rows[11]).toMatchObject({ reps: 12, achievedKg: 80, achievedReps: 14 })
    // Predictions come from the best estimated 1RM and fall as reps rise.
    const best = Math.max(...benchHistory.map((entry) => entry.bestE1rmKg))
    expect(rows[0]?.predictedKg).toBeCloseTo(best)
    for (let i = 1; i < rows.length; i++) expect((rows[i]?.predictedKg ?? 0) < (rows[i - 1]?.predictedKg ?? 0)).toBe(true)
    // The earliest set to reach a weight keeps the date.
    expect(toDay(rows[0]?.achievedTs)).toBe('2026-11-15')
    expect(repMaxes([]).every((row) => row.achievedKg === undefined && row.predictedKg === undefined)).toBe(true)
    expect(repMaxes(benchHistory, { maxReps: 5 })).toHaveLength(5)
  })

  it('gives each session its best set and the records it broke', () => {
    const sessions = sessionBests(benchHistory)
    expect(sessions.map((s) => s.entry.day)).toEqual(['2026-11-15', '2026-11-08', '2026-11-01'])
    expect(sessions[0]?.best).toMatchObject({ weightKg: 95, reps: 8 })
    expect(sessions[0]?.records).toEqual(expect.arrayContaining(['weight', 'e1rm', 'volume']))
    expect(new Set(sessions[0]?.records).size).toBe(sessions[0]?.records.length)
    expect(sessions[2]?.records).toEqual([])
    expect(sessions[2]?.best).toMatchObject({ weightKg: 100, reps: 5 })

    const pullups = sessionBests(exerciseHistory(workouts, 'pullup', { tracking: 'bodyweight_reps' }), 'bodyweight_reps')
    expect(pullups[0]?.best?.reps).toBe(9)
    const warmupOnly: WorkoutSet[] = [makeSet(40, 10, { type: 'warmup' })]
    expect(sessionBests([{ ...(benchHistory[0] as (typeof benchHistory)[number]), sets: warmupOnly }])[0]?.best).toBeUndefined()
  })
})

describe('history', () => {
  const workouts = [
    workoutOn('2026-12-10', [makeWorkoutExercise('bench', [[100, 5]])], { name: 'Upper A' }),
    workoutOn('2026-12-02', [makeWorkoutExercise('squat', [[140, 5]])], { name: 'Lower A' }),
    workoutOn('2026-11-28', [makeWorkoutExercise('row', [[80, 8]]), makeWorkoutExercise('pullup', [makeSet(undefined, 8)])], { name: 'Upper B' }),
    workoutOn('2025-12-30', [makeWorkoutExercise('bench', [[90, 5]])], { name: 'Old upper' }),
  ]

  it('groups by calendar month in the order given', () => {
    const groups = groupByMonth(workouts)
    expect(groups.map((g) => g.month)).toEqual(['2026-12', '2026-11', '2025-12'])
    expect(groups[0]?.workouts.map((w) => w.name)).toEqual(['Upper A', 'Lower A'])
    expect(groups[0]?.totals).toEqual(trainingTotals(workouts.slice(0, 2)))
    expect(groups.reduce((sum, g) => sum + g.totals.volumeKg, 0)).toBe(tonnageKg(workouts))
    expect(groupByMonth([])).toEqual([])
  })

  it('searches by routine name and by exercise', () => {
    const name = (id: string) => index.get(id)?.name
    expect(searchWorkouts(workouts, '', name)).toHaveLength(4)
    expect(searchWorkouts(workouts, '  ', name)).toHaveLength(4)
    expect(searchWorkouts(workouts, 'upper', name).map((w) => w.name)).toEqual(['Upper A', 'Upper B', 'Old upper'])
    expect(searchWorkouts(workouts, 'SQUAT', name).map((w) => w.name)).toEqual(['Lower A'])
    expect(searchWorkouts(workouts, 'pull', name).map((w) => w.name)).toEqual(['Upper B'])
    // Every word has to match, in any order, within the name or within one exercise.
    expect(searchWorkouts(workouts, 'press bench', name).map((w) => w.name)).toEqual(['Upper A', 'Old upper'])
    expect(searchWorkouts(workouts, 'barbell row', name).map((w) => w.name)).toEqual(['Upper B'])
    // Words are not matched across the name and the exercises: "upper b" is Upper B, not every upper day with a barbell.
    expect(searchWorkouts(workouts, 'upper b', name).map((w) => w.name)).toEqual(['Upper B'])
    expect(searchWorkouts(workouts, 'upper bench', name)).toEqual([])
    expect(searchWorkouts(workouts, 'upper squat', name)).toEqual([])
    // An exercise that no longer resolves does not break the search.
    expect(searchWorkouts(workouts, 'bench', () => undefined)).toEqual([])
  })
})
