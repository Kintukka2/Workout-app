import { beforeEach, describe, expect, it } from 'vitest'
import type { Exercise } from '@/data/types'
import { emptyGroupSets, emptyMuscleSets, type WeekVolume } from '@/domain/volume'
import { at, makeExercise, makeWorkout, makeWorkoutExercise, resetFactoryIds } from '@/test/factories'
import { buildInsights, collectInsights, FEED_LIMIT, rankInsights, type InsightInput } from './build'
import { mainLifts, sentenceName } from './lifts'
import type { Insight, InsightCategory } from './types'

const insight = (id: string, category: InsightCategory, priority: number): Insight => ({
  id,
  kind: 'lift_plateau',
  category,
  tone: 'neutral',
  eyebrow: 'Test',
  title: id,
  body: '',
  to: '/',
  priority,
})

describe('rankInsights', () => {
  it('orders by priority and keeps the input order on a tie', () => {
    const ranked = rankInsights([insight('a', 'training', 50), insight('b', 'fuel', 70), insight('c', 'body', 50), insight('d', 'health', 90)])
    expect(ranked.map((i) => i.id)).toEqual(['d', 'b', 'a', 'c'])
  })

  it('never returns more than five', () => {
    const many = Array.from({ length: 9 }, (_, i) => insight(`i${i}`, (['training', 'fuel', 'body', 'health', 'habit', 'recovery'] as const)[i % 6], 40 + i))
    expect(rankInsights(many)).toHaveLength(FEED_LIMIT)
    expect(rankInsights(many, 3)).toHaveLength(3)
  })

  it('gives a category two places while other categories have something to say', () => {
    const ranked = rankInsights([
      insight('t1', 'training', 80),
      insight('t2', 'training', 79),
      insight('t3', 'training', 78),
      insight('t4', 'training', 77),
      insight('f1', 'fuel', 60),
      insight('b1', 'body', 55),
      insight('h1', 'habit', 50),
    ])
    expect(ranked.map((i) => i.id)).toEqual(['t1', 't2', 'f1', 'b1', 'h1'])
  })

  it('fills free places with what was held back', () => {
    const ranked = rankInsights([
      insight('t1', 'training', 80),
      insight('t2', 'training', 79),
      insight('t3', 'training', 78),
      insight('t4', 'training', 77),
      insight('f1', 'fuel', 60),
    ])
    expect(ranked.map((i) => i.id)).toEqual(['t1', 't2', 't3', 't4', 'f1'])
  })

  it('drops repeats of the same insight', () => {
    expect(rankInsights([insight('a', 'training', 50), insight('a', 'training', 50)])).toHaveLength(1)
    expect(rankInsights([])).toEqual([])
  })
})

const NOW = at(2026, 12, 12, 9)
const DAY_MS = 86_400_000

const week = (sets: number): WeekVolume => ({
  weekStart: '2026-11-30',
  workouts: sets > 0 ? 4 : 0,
  sets,
  reps: sets * 8,
  tonnageKg: sets * 400,
  durationSec: 3600,
  muscleSets: { ...emptyMuscleSets(), chest: 12, lats: 12, upper_back: 12, side_delts: 12, biceps: 12, triceps: 12, quads: 12, hamstrings: 12, glutes: 12, calves: 12, abs: 12 },
  groupSets: emptyGroupSets(),
})

function input(overrides: Partial<InsightInput> = {}): InsightInput {
  return {
    today: '2026-12-12',
    now: NOW,
    weekStartsOn: 1,
    units: { weight: 'kg', energy: 'kcal' },
    lifts: [],
    weeks: [],
    recentReadiness: [],
    deloadPlanned: false,
    records: [],
    exerciseName: (id) => id,
    trainedToday: false,
    intake: [],
    markers: [],
    sleep: [],
    ...overrides,
  }
}

describe('buildInsights', () => {
  it('is empty when there is no data', () => {
    expect(buildInsights(input())).toEqual([])
  })

  it('asks the engine about a deload, from weekly sets, lift status and readiness', () => {
    const stalled = (id: string) => ({
      exerciseId: id,
      name: id,
      points: [100, 100, 100, 100, 100, 100, 100].map((value, i) => ({ ts: NOW - (8 - i) * 7 * DAY_MS, value })),
    })
    const base = input({ weeks: Array.from({ length: 8 }, () => week(60)), lifts: [stalled('squat'), stalled('bench')] })
    const all = collectInsights(base)
    expect(all.find((i) => i.kind === 'deload')).toMatchObject({ title: 'A lighter week is due', priority: 85 })
    expect(buildInsights(base)[0]?.kind).toBe('deload')
    // The program already has a lighter week coming: nothing to add.
    expect(collectInsights({ ...base, deloadPlanned: true }).some((i) => i.kind === 'deload')).toBe(false)
    // Three hard weeks are too few to suggest one.
    expect(collectInsights({ ...base, weeks: [week(60), week(20), week(60), week(60)] }).some((i) => i.kind === 'deload')).toBe(false)
  })

  it('combines rules from every area and ranks them', () => {
    const feed = buildInsights(
      input({
        intake: [1, 2, 3, 4, 5].map((d) => ({ day: `2026-12-0${d + 4}`, kcal: 2900, proteinG: 120 })),
        targets: { kcal: 2950, proteinG: 175, goal: 'lean_bulk' },
        weight: { ratePerWeekKg: 0.6, trendKg: 82, weighIns: 12 },
        sleep: [1, 2, 3, 4, 5].map((d) => ({ day: `2026-12-0${d + 4}`, sleepHours: 5.9 })),
        markers: [
          { markerId: 'vitamin_d', name: 'Vitamin D', status: 'low', value: 42, unit: 'nmol/L', decimals: 0, range: { low: 50, high: 125 }, day: '2026-11-20', severity: 0.16 },
        ],
        streak: { current: 12, longest: 12, thisWeek: 4, target: 4, thisWeekMet: true },
      }),
    )
    // The streak and the weight rate tie at 66: the rule that runs first keeps its place.
    expect(feed.map((i) => i.kind)).toEqual(['biomarker', 'protein_low', 'sleep_low', 'streak_milestone', 'weight_rate'])
    expect(feed.map((i) => i.priority)).toEqual([90, 80, 67, 66, 66])
    expect(feed.every((i) => i.title.length > 0 && i.body.length > 0 && i.to.startsWith('/'))).toBe(true)
  })

  it('takes the goal of the nutrition targets for the weight rule', () => {
    const base = input({ weight: { ratePerWeekKg: -1.1, trendKg: 80, weighIns: 9 } })
    expect(buildInsights(base)).toEqual([])
    expect(buildInsights({ ...base, targets: { kcal: 2300, proteinG: 180, goal: 'cut' } })[0]?.id).toBe('weight_rate:fast_loss')
  })
})

describe('mainLifts', () => {
  const bench = makeExercise({ id: 'barbell-bench-press', name: 'Bench Press (Barbell)', equipment: 'barbell', mechanics: 'compound' })
  const squat = makeExercise({ id: 'barbell-squat', name: 'Squat (Barbell)', equipment: 'barbell', mechanics: 'compound', primary: ['quads'] })
  const incline = makeExercise({ id: 'dumbbell-incline-bench-press', name: 'Incline Bench Press (Dumbbell)', equipment: 'dumbbell', mechanics: 'compound' })
  const legPress = makeExercise({ id: 'machine-leg-press', name: 'Leg Press (Machine)', equipment: 'machine', mechanics: 'compound', primary: ['quads'] })
  const curl = makeExercise({ id: 'dumbbell-bicep-curl', name: 'Bicep Curl (Dumbbell)', equipment: 'dumbbell', mechanics: 'isolation', primary: ['biceps'] })
  const pullUp = makeExercise({ id: 'pull-up', name: 'Pull Up', equipment: 'bodyweight', mechanics: 'compound', tracking: 'weighted_bodyweight', primary: ['lats'] })
  const index = new Map<string, Exercise>([bench, squat, incline, legPress, curl, pullUp].map((e) => [e.id, e]))

  beforeEach(() => resetFactoryIds())

  const session = (week: number, exercises: [string, number][], deload = false) =>
    makeWorkout(
      exercises.map(([id, weight]) => makeWorkoutExercise(id, [[weight, 5]])),
      { startedAt: at(2026, 9, 1) + week * 7 * DAY_MS, ...(deload ? { deload: true } : {}) },
    )

  it('names the standard barbell lifts and orders them by how often they are trained', () => {
    const workouts = [
      session(0, [['barbell-squat', 100], ['barbell-bench-press', 80]]),
      session(1, [['barbell-squat', 102.5], ['barbell-bench-press', 82.5]]),
      session(2, [['barbell-squat', 105]]),
    ]
    const lifts = mainLifts(workouts, index)
    expect(lifts.map((l) => [l.exerciseId, l.name])).toEqual([
      ['barbell-squat', 'Back squat'],
      ['barbell-bench-press', 'Bench press'],
    ])
    // Estimated 1RM per session (Epley: weight x (1 + reps / 30)), oldest first.
    expect(lifts[0]?.points.map((p) => Math.round(p.value * 10) / 10)).toEqual([116.7, 119.6, 122.5])
  })

  it('fills up with the most trained compound lifts when the barbell ones are few', () => {
    const workouts = [0, 1, 2].map((w) =>
      session(w, [['machine-leg-press', 200], ['dumbbell-incline-bench-press', 30], ['dumbbell-bicep-curl', 14], ['pull-up', 10], ['barbell-squat', 100]]),
    )
    const lifts = mainLifts(workouts, index)
    expect(lifts.map((l) => l.name).sort()).toEqual(['Back squat', 'Incline bench press', 'Leg press'])
    // Isolation work and exercises not logged as weight x reps are never main lifts.
    expect(lifts.some((l) => l.exerciseId === 'dumbbell-bicep-curl' || l.exerciseId === 'pull-up')).toBe(false)
  })

  it('needs two sessions, and leaves deload sessions out of the series', () => {
    expect(mainLifts([session(0, [['barbell-squat', 100]])], index)).toEqual([])
    const lifts = mainLifts(
      [session(0, [['barbell-squat', 100]]), session(1, [['barbell-squat', 90]], true), session(2, [['barbell-squat', 105]])],
      index,
    )
    expect(lifts[0]?.points).toHaveLength(2)
  })

  it('respects the limit', () => {
    const workouts = [0, 1].map((w) => session(w, [['barbell-squat', 100], ['barbell-bench-press', 80]]))
    expect(mainLifts(workouts, index, 1)).toHaveLength(1)
  })

  it('writes names the way a sentence wants them', () => {
    expect(sentenceName('Incline Bench Press (Dumbbell)')).toBe('Incline bench press')
    expect(sentenceName('Pull Up')).toBe('Pull up')
    expect(sentenceName('(odd)')).toBe('(odd)')
  })
})
