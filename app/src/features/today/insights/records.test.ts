import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { __setBuiltInForTests } from '@/data/library/store'
import { recordsRepo, workoutsRepo } from '@/data/repos'
import type { Day, Exercise, WorkoutExercise } from '@/data/types'
import { toDay } from '@/domain/dates'
import { resetDb } from '@/test/db'
import { at, makeExercise, makeSet, makeWorkout, makeWorkoutExercise, resetFactoryIds } from '@/test/factories'
import { collectInsights, type InsightInput } from './build'
import { brokenRecords, RECORD_NEWS_DAYS } from './records'
import { recordsInsight } from './rules'

const bench = makeExercise({ id: 'barbell-bench-press', name: 'Bench Press (Barbell)', equipment: 'barbell', primary: ['chest'] })
const pulldown = makeExercise({ id: 'cable-lat-pulldown', name: 'Lat Pulldown (Cable)', equipment: 'cable', primary: ['lats'] })
const library: Exercise[] = [bench, pulldown]
const index = new Map(library.map((exercise) => [exercise.id, exercise]))
const names: Record<string, string> = { [bench.id]: 'Bench press', [pulldown.id]: 'Lat pulldown' }

const DAY_MS = 86_400_000
/** A Saturday, at half past six in the evening. */
const START = at(2026, 12, 12, 18, 30)
const TODAY: Day = toDay(START)
const options = { today: TODAY, unit: 'kg' as const, exerciseName: (id: string) => names[id] ?? id }

/** The rest of what the feed takes, with nothing in it to say. */
const quiet: Omit<InsightInput, 'records'> = {
  today: TODAY,
  now: START,
  weekStartsOn: 1,
  units: { weight: 'kg', energy: 'kcal' },
  lifts: [],
  weeks: [],
  recentReadiness: [],
  deloadPlanned: false,
  exerciseName: options.exerciseName,
  trainedToday: true,
  intake: [],
  markers: [],
  sleep: [],
}

describe('brokenRecords, on workouts as the repository stores them', () => {
  beforeEach(async () => {
    resetFactoryIds()
    await resetDb()
    __setBuiltInForTests(library)
  })
  afterAll(() => __setBuiltInForTests())

  const save = (daysAgo: number, exercises: WorkoutExercise[]) => {
    const startedAt = START - daysAgo * DAY_MS
    return workoutsRepo.saveFinished({ name: 'Upper', startedAt, endedAt: startedAt + 3_600_000, exercises })
  }

  it('gives no new-best insight after the first workout with an exercise: it is the baseline', async () => {
    const { workout } = await save(0, [makeWorkoutExercise(bench.id, [[60, 8], [60, 8]]), makeWorkoutExercise(pulldown.id, [[50, 8], [50, 8]])])
    // The repository flags nothing, though the records cache now holds these lifts as the bests.
    expect(workout.totals.prs).toBe(0)
    const cached = await recordsRepo.recent()
    expect(cached.some((record) => record.type === 'e1rm' && record.day === TODAY)).toBe(true)

    const records = brokenRecords(await workoutsRepo.list(), index, { today: TODAY })
    expect(records).toEqual([])
    expect(recordsInsight(records, options)).toBeUndefined()
    expect(collectInsights({ ...quiet, records }).filter((insight) => insight.kind === 'records')).toEqual([])
    // Fed from the cache, as the feed once was, the same workout would be announced as two new bests.
    expect(recordsInsight(cached, options)?.title).toBe('New bests on 2 lifts')
  })

  it('announces what a later workout breaks, and counts as the workout does', async () => {
    await save(3, [makeWorkoutExercise(bench.id, [[60, 8]]), makeWorkoutExercise(pulldown.id, [[50, 8]])])
    const { workout } = await save(0, [makeWorkoutExercise(bench.id, [[62.5, 8]]), makeWorkoutExercise(pulldown.id, [[50, 8]])])
    expect(workout.totals.prs).toBeGreaterThan(0)

    const records = brokenRecords(await workoutsRepo.list(), index, { today: TODAY })
    // One event per stored flag: the feed and `totals.prs` cannot disagree.
    expect(records).toHaveLength(workout.totals.prs)
    expect(new Set(records.map((record) => record.exerciseId))).toEqual(new Set([bench.id]))
    const insight = recordsInsight(records, options)
    expect(insight).toMatchObject({ kind: 'records', title: 'New best on Bench press', to: '/stats/records' })
    // 62.5 kg x 8 by Epley.
    expect(insight?.body).toContain('Bench press 79.2 kg e1RM')
  })
})

describe('brokenRecords', () => {
  const session = (daysAgo: number, flagged: boolean) =>
    makeWorkout([makeWorkoutExercise(bench.id, [makeSet(80, 5, flagged ? { prs: ['e1rm', 'weight'] } : {})])], {
      startedAt: START - daysAgo * DAY_MS,
    })

  it('reads the flags stored on the sets, and nothing else', () => {
    expect(brokenRecords([session(1, false)], index, { today: TODAY })).toEqual([])
    const events = brokenRecords([session(1, true)], index, { today: TODAY })
    expect(events.map((event) => event.type).sort()).toEqual(['e1rm', 'weight'])
    expect(events.every((event) => event.exerciseId === bench.id)).toBe(true)
  })

  it('keeps a record as news for a week, today included', () => {
    expect(brokenRecords([session(RECORD_NEWS_DAYS - 1, true)], index, { today: TODAY })).toHaveLength(2)
    expect(brokenRecords([session(RECORD_NEWS_DAYS, true)], index, { today: TODAY })).toEqual([])
  })

  it('values an estimated 1RM with the formula in settings', () => {
    const e1rm = (formula: 'epley' | 'brzycki') => brokenRecords([session(0, true)], index, { today: TODAY, formula }).find((event) => event.type === 'e1rm')?.value
    expect(e1rm('epley')).toBeCloseTo(80 * (1 + 5 / 30), 6)
    expect(e1rm('brzycki')).toBeCloseTo(80 * (36 / (37 - 5)), 6)
  })
})
