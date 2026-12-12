import { describe, expect, it } from 'vitest'
import type { BiomarkerDef, BiomarkerResult, BodyScan, Day, MuscleId, PersonalRecord } from '@/data/types'
import { compareScans } from '@/domain/bodycomp'
import type { DeloadAdvice, PerformancePoint } from '@/domain/plateau'
import type { WeekStreak } from '@/domain/streaks'
import { emptyGroupSets, emptyMuscleSets, type WeekVolume } from '@/domain/volume'
import { at } from '@/test/factories'
import {
  balanceInsight,
  biomarkerInsight,
  deloadInsight,
  energyInsight,
  flagMarkers,
  liftInsights,
  liftStatus,
  proteinInsight,
  recordsInsight,
  scanInsight,
  sleepInsight,
  streakInsights,
  volumeInsights,
  weightRateInsight,
  type IntakeDay,
  type LiftSeries,
} from './rules'

const NOW = at(2026, 12, 12, 9)
const TODAY: Day = '2026-12-12'
const DAY_MS = 86_400_000

/** One session a week ending a week before NOW, with the given e1RM values (oldest first). */
function series(values: readonly number[]): PerformancePoint[] {
  return values.map((value, i) => ({ ts: NOW - (values.length - i) * 7 * DAY_MS, value }))
}

const lift = (values: readonly number[], name = 'Bench press', exerciseId = 'barbell-bench-press'): LiftSeries => ({
  exerciseId,
  name,
  points: series(values),
})

describe('liftInsights', () => {
  const options = { now: NOW, unit: 'kg' as const }

  it('says nothing until there are six sessions to judge', () => {
    expect(liftInsights([lift([100, 101, 102, 103, 104])], options)).toEqual([])
    expect(liftStatus(lift([100, 101, 102, 103, 104]), NOW)).toBe('insufficient_data')
  })

  it('reports a lift that is progressing, with the size of the gain', () => {
    const [insight] = liftInsights([lift([100, 100, 101, 102, 103, 104.5])], options)
    expect(insight).toMatchObject({
      id: 'lift_progress:barbell-bench-press',
      kind: 'lift_progress',
      category: 'training',
      tone: 'mint',
      title: 'Bench press e1RM is up 4.5%',
      to: '/stats/exercise/barbell-bench-press',
    })
    expect(insight?.body).toContain('104.5 kg')
    // 4.5% is worth nine points over the base of 50.
    expect(insight?.priority).toBe(59)
  })

  it('keeps quiet about a gain under one percent', () => {
    // Best of the last four is 100.8 against 100 before: progressing for the engine, noise for the feed.
    expect(liftInsights([lift([100, 100, 100.2, 100.4, 100.6, 100.8])], options)).toEqual([])
  })

  it('reports a plateau with how long it has lasted', () => {
    const [insight] = liftInsights([lift([98, 100, 99, 99.5, 100, 99, 99.5, 100], 'Back squat', 'barbell-squat')], options)
    expect(insight).toMatchObject({ kind: 'lift_plateau', tone: 'neutral', title: 'Back squat has stalled for 6 workouts' })
    expect(insight?.body).toContain('100 kg')
    expect(insight?.body).toContain('49 days ago')
    expect(insight?.priority).toBe(67)
  })

  it('reports a lift that is going backwards above a plateau', () => {
    const [insight] = liftInsights([lift([100, 102, 96, 95, 96, 95])], options)
    expect(insight).toMatchObject({ kind: 'lift_regress', tone: 'coral', title: 'Bench press is slipping', priority: 75 })
    expect(insight?.body).toContain('6.4% under the best of 102 kg')
  })

  it('writes weights in the owner unit', () => {
    const [insight] = liftInsights([lift([100, 100, 101, 102, 103, 104.5])], { now: NOW, unit: 'lb' })
    expect(insight?.body).toContain('230.4 lb')
  })

  it('gives each verdict one line, led by the lift it fits most, and names the others', () => {
    const insights = liftInsights(
      [
        lift([98, 100, 99, 99.5, 100, 99, 99.5, 100], 'Back squat', 'barbell-squat'), // stalled for six
        lift([60, 62, 61, 62, 61, 62], 'Overhead press', 'barbell-overhead-press'), // stalled for four
        lift([100, 100, 101, 102, 103, 104.5], 'Bench press', 'barbell-bench-press'), // up 4.5%
        lift([150, 150, 151, 152, 152, 153], 'Deadlift', 'barbell-deadlift'), // up 2%
        lift([90, 92, 86, 85, 86, 85], 'Barbell row', 'barbell-bent-over-row'), // slipping
      ],
      options,
    )
    expect(insights.map((i) => i.id)).toEqual(['lift_regress:barbell-bent-over-row', 'lift_plateau:barbell-squat', 'lift_progress:barbell-bench-press'])
    expect(insights[1]?.body).toContain('Also stalled: overhead press.')
    expect(insights[2]?.body).toContain('Also up: deadlift 2%.')
    expect(insights[0]?.body).not.toContain('Also')
  })
})

describe('deloadInsight', () => {
  const advice = (level: DeloadAdvice['level']): DeloadAdvice => ({
    level,
    recommend: level === 'recommended',
    hardWeeks: 8,
    reasons: level === 'none' ? [] : ['8 hard weeks in a row without an easier one.'],
    suggestion: 'Take one week at about half your usual sets.',
  })

  it('passes on what the engine recommends, with its reasons', () => {
    expect(deloadInsight(advice('recommended'), { planned: false })).toMatchObject({
      kind: 'deload',
      category: 'recovery',
      title: 'A lighter week is due',
      body: '8 hard weeks in a row without an easier one. Take one week at about half your usual sets.',
      priority: 85,
      to: '/stats',
    })
    expect(deloadInsight(advice('consider'), { planned: false })).toMatchObject({ title: 'A lighter week is worth considering', priority: 60 })
  })

  it('says nothing when no deload is needed or one is already planned', () => {
    expect(deloadInsight(advice('none'), { planned: false })).toBeUndefined()
    expect(deloadInsight(advice('recommended'), { planned: true })).toBeUndefined()
  })
})

/** A complete week with the given sets per muscle. */
function week(index: number, muscles: Partial<Record<MuscleId, number>>, workouts = 4): WeekVolume {
  return {
    weekStart: `2026-11-${String(2 + index * 7).padStart(2, '0')}`,
    workouts,
    sets: 60,
    reps: 500,
    tonnageKg: 20000,
    durationSec: 4 * 3600,
    muscleSets: { ...emptyMuscleSets(), ...muscles },
    groupSets: emptyGroupSets(),
  }
}

const balanced: Partial<Record<MuscleId, number>> = {
  chest: 12,
  lats: 14,
  upper_back: 12,
  side_delts: 10,
  biceps: 12,
  triceps: 12,
  quads: 14,
  hamstrings: 12,
  glutes: 14,
  calves: 10,
  abs: 10,
}

describe('volumeInsights', () => {
  it('says nothing when every tracked muscle is inside the band', () => {
    expect(volumeInsights([week(0, balanced), week(1, balanced), week(2, balanced)])).toEqual([])
  })

  it('needs two training weeks among the last four', () => {
    const low = { ...balanced, chest: 4 }
    expect(volumeInsights([week(0, low)])).toEqual([])
    expect(volumeInsights([week(0, low), week(1, {}, 0), week(2, {}, 0), week(3, {}, 0)])).toEqual([])
  })

  it('names the lowest muscle under the band and lists the others', () => {
    const weeks = [week(0, { ...balanced, chest: 8, side_delts: 6, abs: 7 }), week(1, { ...balanced, chest: 9, side_delts: 6, abs: 6 })]
    const insights = volumeInsights(weeks)
    expect(insights).toHaveLength(1)
    expect(insights[0]).toMatchObject({
      id: 'volume_low:side_delts',
      kind: 'volume_low',
      eyebrow: 'Volume · Shoulders',
      title: 'Side delts: 6 sets a week',
      to: '/stats/muscles',
      priority: 61,
    })
    expect(insights[0]?.body).toContain('Under the 10 to 20 weekly sets')
    expect(insights[0]?.body).toContain('averaged over 2 weeks')
    expect(insights[0]?.body).toContain('Also low: abs and chest.')
  })

  it('averages training weeks only, over the last four complete weeks', () => {
    // An old week with plenty of chest work falls outside the window; a week off is not averaged in.
    const weeks = [week(0, { ...balanced, chest: 30 }), week(1, { ...balanced, chest: 8 }), week(2, {}, 0), week(3, { ...balanced, chest: 9 }), week(4, { ...balanced, chest: 7 })]
    const [insight] = volumeInsights(weeks)
    expect(insight?.title).toBe('Chest: 8 sets a week')
    expect(insight?.body).toContain('averaged over 3 weeks')
  })

  it('reports muscles nothing trains, and muscles over the band', () => {
    const weeks = [week(0, { ...balanced, calves: 0, quads: 24 }), week(1, { ...balanced, calves: 0, quads: 26 })]
    const insights = volumeInsights(weeks)
    expect(insights.map((i) => i.kind)).toEqual(['volume_none', 'volume_high'])
    expect(insights[0]).toMatchObject({ title: 'No sets for calves', priority: 46 })
    expect(insights[1]).toMatchObject({ title: 'Quads: 25 sets a week', eyebrow: 'Volume · Legs', priority: 52 })
  })

  it('leaves small assisting muscles alone', () => {
    // Forearms, neck and adductors at zero are normal.
    expect(volumeInsights([week(0, { ...balanced, forearms: 0, neck: 0, adductors: 1 }), week(1, balanced)])).toEqual([])
  })
})

describe('balanceInsight', () => {
  it('flags pushing well ahead of pulling', () => {
    const weeks = [week(0, { chest: 16, triceps: 10, front_delts: 10, lats: 10, biceps: 8 }), week(1, { chest: 16, triceps: 10, front_delts: 10, lats: 10, biceps: 8 })]
    expect(balanceInsight(weeks)).toMatchObject({ kind: 'push_pull', title: 'Push outweighs pull 2.0 to 1', priority: 45 })
    expect(balanceInsight(weeks)?.body).toContain('36 pushing sets a week against 18 pulling')
  })

  it('accepts a balanced or pull-heavy split, and too little data', () => {
    expect(balanceInsight([week(0, balanced), week(1, balanced)])).toBeUndefined()
    expect(balanceInsight([week(0, { chest: 6, lats: 30 }), week(1, { chest: 6, lats: 30 })])).toBeUndefined()
    expect(balanceInsight([week(0, { chest: 9, lats: 3 }), week(1, { chest: 9, lats: 3 })])).toBeUndefined()
    expect(balanceInsight([week(0, { chest: 30, lats: 3 })])).toBeUndefined()
  })

  it('notices when nothing pulls at all', () => {
    const weeks = [week(0, { chest: 14, triceps: 10 }), week(1, { chest: 14, triceps: 10 })]
    expect(balanceInsight(weeks)).toMatchObject({ title: 'All pushing, no pulling', priority: 50 })
  })
})

describe('recordsInsight', () => {
  const record = (exerciseId: string, type: PersonalRecord['type'], value: number, day: Day): PersonalRecord => ({
    id: `${exerciseId}|${type}`,
    exerciseId,
    type,
    value,
    workoutId: 'w',
    ts: Date.parse(`${day}T12:00:00`),
    day,
  })
  const names: Record<string, string> = { bench: 'Bench press', squat: 'Back squat', row: 'Barbell row', curl: 'Bicep curl' }
  const options = { today: TODAY, unit: 'kg' as const, exerciseName: (id: string) => names[id] ?? id }

  it('counts lifts with a weight or e1RM record in the last seven days', () => {
    const insight = recordsInsight(
      [
        record('bench', 'e1rm', 112.5, '2026-12-11'),
        record('bench', 'weight', 100, '2026-12-11'),
        record('squat', 'weight', 140, '2026-12-08'),
        record('row', 'e1rm', 95, '2026-12-05'), // eight days ago
        record('curl', 'reps', 14, '2026-12-11'), // rep records are not counted
      ],
      options,
    )
    expect(insight).toMatchObject({ kind: 'records', tone: 'mint', title: 'New bests on 2 lifts', to: '/stats/records', priority: 58 })
    expect(insight?.body).toContain('Bench press 112.5 kg e1RM, Back squat 140 kg.')
  })

  it('names the lift when there is only one, and stays quiet without any', () => {
    expect(recordsInsight([record('squat', 'weight', 140, TODAY)], options)?.title).toBe('New best on Back squat')
    expect(recordsInsight([record('row', 'e1rm', 95, '2026-12-05')], options)).toBeUndefined()
    expect(recordsInsight([], options)).toBeUndefined()
  })
})

describe('streakInsights', () => {
  const streak = (overrides: Partial<WeekStreak>): WeekStreak => ({ current: 7, longest: 9, thisWeek: 2, target: 4, thisWeekMet: false, ...overrides })
  // TODAY is a Saturday; the week ends on Sunday.
  const options = { today: TODAY, weekStartsOn: 1, trainedToday: false } as const

  it('warns when every remaining day is needed', () => {
    const [insight] = streakInsights(streak({ thisWeek: 2 }), options)
    expect(insight).toMatchObject({ kind: 'streak_at_risk', category: 'habit', title: '2 training days to keep a 7-week streak', priority: 72 })
    expect(insight?.body).toContain('2 days left in the week, so every one of them counts.')
  })

  it('is gentler with a day to spare', () => {
    const [insight] = streakInsights(streak({ thisWeek: 3 }), options)
    expect(insight).toMatchObject({ title: '1 training day to keep a 7-week streak', priority: 56 })
    expect(insight?.body).toContain('one to spare')
  })

  it('does not count today again once it has been trained', () => {
    const [insight] = streakInsights(streak({ thisWeek: 3 }), { ...options, trainedToday: true })
    expect(insight?.priority).toBe(72)
    expect(insight?.body).toContain('1 day left in the week, so it has to be today.')
  })

  it('says nothing when the week is safe, lost, or there is no streak to lose', () => {
    expect(streakInsights(streak({ thisWeek: 2 }), { ...options, today: '2026-12-09' })).toEqual([]) // five days left
    expect(streakInsights(streak({ thisWeek: 0 }), options)).toEqual([]) // four needed, two days left
    expect(streakInsights(streak({ current: 1, thisWeek: 2 }), options)).toEqual([])
  })

  it('marks a milestone in the week that reaches it', () => {
    const [insight] = streakInsights(streak({ current: 12, longest: 12, thisWeek: 4, thisWeekMet: true }), options)
    expect(insight).toMatchObject({ kind: 'streak_milestone', tone: 'mint', title: '12 weeks in a row', priority: 66, to: '/stats' })
  })

  it('marks the longest streak so far, from three weeks', () => {
    expect(streakInsights(streak({ current: 10, longest: 10, thisWeek: 4, thisWeekMet: true }), options)[0]).toMatchObject({
      kind: 'streak_best',
      title: 'Longest streak yet: 10 weeks',
    })
    expect(streakInsights(streak({ current: 2, longest: 2, thisWeek: 4, thisWeekMet: true }), options)).toEqual([])
    expect(streakInsights(streak({ current: 5, longest: 9, thisWeek: 4, thisWeekMet: true }), options)).toEqual([])
  })
})

const intake = (protein: readonly number[], kcal = 2400): IntakeDay[] =>
  protein.map((proteinG, i) => ({ day: `2026-12-${String(5 + i).padStart(2, '0')}`, kcal, proteinG }))

describe('proteinInsight', () => {
  it('flags a week averaging under 90% of target', () => {
    const insight = proteinInsight(intake([150, 140, 160, 130, 150, 176]), { proteinG: 175, goal: 'cut' })
    expect(insight).toMatchObject({
      kind: 'protein_low',
      category: 'fuel',
      tone: 'amber',
      title: 'Protein averaged 151 g, 86% of target',
      to: '/fuel',
      priority: 72,
    })
    expect(insight?.body).toBe('The target is 175 g, reached on 1 of 6 logged days. In a deficit, protein is what protects lean mass.')
  })

  it('explains itself according to the goal', () => {
    expect(proteinInsight(intake([100, 100, 100, 100]), { proteinG: 175, goal: 'lean_bulk' })?.body).toContain('In a surplus')
    expect(proteinInsight(intake([100, 100, 100, 100]), { proteinG: 175 })?.body).toContain('Training only turns into muscle')
  })

  it('rises in priority with the shortfall, up to a limit', () => {
    expect(proteinInsight(intake([100, 100, 100, 100]), { proteinG: 200 })?.priority).toBe(80)
  })

  it('stays quiet on target, without a target, or with too few logged days', () => {
    expect(proteinInsight(intake([160, 160, 160, 160]), { proteinG: 175 })).toBeUndefined()
    expect(proteinInsight(intake([100, 100, 100, 100]), undefined)).toBeUndefined()
    expect(proteinInsight(intake([100, 100, 100, 100]), { proteinG: 0 })).toBeUndefined()
    expect(proteinInsight(intake([100, 100, 100]), { proteinG: 175 })).toBeUndefined()
  })
})

describe('energyInsight', () => {
  const days = (kcal: number): IntakeDay[] => intake([150, 150, 150, 150], kcal)

  it('flags eating over target on a cut', () => {
    expect(energyInsight(days(2640), { kcal: 2400, goal: 'cut' }, 'kcal')).toMatchObject({
      kind: 'energy_off',
      title: 'Energy averaged 2,640 kcal, 10% over target',
      priority: 64,
    })
    expect(energyInsight(days(2500), { kcal: 2400, goal: 'cut' }, 'kcal')).toBeUndefined()
    expect(energyInsight(days(2000), { kcal: 2400, goal: 'cut' }, 'kcal')).toBeUndefined()
  })

  it('flags eating under target on a bulk', () => {
    expect(energyInsight(days(2600), { kcal: 2950, goal: 'lean_bulk' }, 'kcal')).toMatchObject({
      title: 'Energy averaged 2,600 kcal, 12% under target',
      priority: 60,
    })
    expect(energyInsight(days(3300), { kcal: 2950, goal: 'bulk' }, 'kcal')).toBeUndefined()
  })

  it('allows more room at maintenance, either way', () => {
    expect(energyInsight(days(2650), { kcal: 2400, goal: 'maintain' }, 'kcal')).toBeUndefined()
    expect(energyInsight(days(2760), { kcal: 2400, goal: 'maintain' }, 'kcal')?.title).toContain('15% over target')
    expect(energyInsight(days(2000), { kcal: 2400 }, 'kcal')?.title).toContain('17% under target')
  })

  it('writes energy in the owner unit', () => {
    expect(energyInsight(days(2640), { kcal: 2400, goal: 'cut' }, 'kJ')?.title).toContain('11,046 kJ')
  })
})

describe('weightRateInsight', () => {
  const base = { trendKg: 80, weighIns: 10 }

  it('needs a goal, a rate and enough weigh-ins', () => {
    expect(weightRateInsight({ ...base, ratePerWeekKg: -1.2 }, 'kg')).toBeUndefined()
    expect(weightRateInsight({ ...base, goal: 'cut' }, 'kg')).toBeUndefined()
    expect(weightRateInsight({ ...base, weighIns: 5, ratePerWeekKg: -1.2, goal: 'cut' }, 'kg')).toBeUndefined()
  })

  it('judges a cut: too fast, on track, not moving', () => {
    expect(weightRateInsight({ ...base, ratePerWeekKg: -1.0, goal: 'cut' }, 'kg')).toMatchObject({
      id: 'weight_rate:fast_loss',
      tone: 'coral',
      title: 'Weight is falling 1.0 kg a week',
      priority: 74,
      to: '/body/weight',
    })
    expect(weightRateInsight({ ...base, ratePerWeekKg: -0.5, goal: 'cut' }, 'kg')).toBeUndefined()
    const flat = weightRateInsight({ ...base, ratePerWeekKg: 0.02, goal: 'cut' }, 'kg')
    expect(flat).toMatchObject({ id: 'weight_rate:no_loss', title: 'Weight has held level on a cut', priority: 68 })
    expect(flat?.body).toContain('The trend is flat')
    expect(weightRateInsight({ ...base, ratePerWeekKg: 0.3, goal: 'cut' }, 'kg')?.body).toContain('up 0.3 kg a week')
  })

  it('judges a bulk: too fast, on track, not moving', () => {
    expect(weightRateInsight({ ...base, ratePerWeekKg: 0.5, goal: 'lean_bulk' }, 'kg')).toMatchObject({
      id: 'weight_rate:fast_gain',
      title: 'Weight is rising 0.5 kg a week',
    })
    expect(weightRateInsight({ ...base, ratePerWeekKg: 0.25, goal: 'lean_bulk' }, 'kg')).toBeUndefined()
    expect(weightRateInsight({ ...base, ratePerWeekKg: 0.5, goal: 'bulk' }, 'kg')).toBeUndefined()
    expect(weightRateInsight({ ...base, ratePerWeekKg: -0.1, goal: 'bulk' }, 'kg')).toMatchObject({ id: 'weight_rate:no_gain', priority: 62 })
  })

  it('judges maintenance and recomposition', () => {
    expect(weightRateInsight({ ...base, ratePerWeekKg: 0.3, goal: 'maintain' }, 'kg')).toBeUndefined()
    expect(weightRateInsight({ ...base, ratePerWeekKg: -0.5, goal: 'maintain' }, 'kg')).toMatchObject({
      id: 'weight_rate:drift',
      title: 'Weight is drifting down 0.5 kg a week',
    })
    expect(weightRateInsight({ ...base, ratePerWeekKg: -0.7, goal: 'recomp' }, 'kg')?.id).toBe('weight_rate:fast_loss')
    expect(weightRateInsight({ ...base, ratePerWeekKg: -0.4, goal: 'recomp' }, 'kg')).toBeUndefined()
  })

  it('writes the rate in pounds for a pound user', () => {
    expect(weightRateInsight({ ...base, ratePerWeekKg: -1.0, goal: 'cut' }, 'lb')?.title).toBe('Weight is falling 2.2 lb a week')
  })

  it('suggests the adjustment in the owner units', () => {
    expect(weightRateInsight({ ...base, ratePerWeekKg: -0.1, goal: 'bulk' }, 'kg')?.body).toContain('Another 200 kcal a day')
    expect(weightRateInsight({ ...base, ratePerWeekKg: -0.1, goal: 'bulk' }, 'kg', 'kJ')?.body).toContain('Another 850 kJ a day')
    expect(weightRateInsight({ ...base, ratePerWeekKg: -0.5, goal: 'maintain' }, 'lb', 'kJ')?.body).toBe(
      'At maintenance the trend should hold within half a pound. Shift intake by about 850 kJ a day, or change the goal.',
    )
  })
})

function scan(day: Day, weightKg: number, leanKg: number, fatKg: number): BodyScan {
  const ts = Date.parse(`${day}T08:00:00`)
  return { id: day, day, ts, source: 'manual', weightKg, leanBodyMassKg: leanKg, fatMassKg: fatKg, createdAt: ts, updatedAt: ts }
}

describe('scanInsight', () => {
  const options = { today: TODAY, unit: 'kg' as const }
  const before = scan('2026-11-10', 82, 66, 16)
  const insightFor = (after: BodyScan) => scanInsight(compareScans(before, after), after, options)

  it('reports a recomposition', () => {
    expect(insightFor(scan('2026-12-08', 81.8, 66.9, 14.9))).toMatchObject({
      kind: 'scan_change',
      category: 'body',
      tone: 'mint',
      eyebrow: 'Scan · 8 Dec',
      title: 'Lean mass up 0.9 kg, fat down 1.1 kg',
      to: '/body/scans/compare',
      priority: 78, // fresh: four days old
    })
    expect(insightFor(scan('2026-12-08', 81.8, 66.9, 14.9))?.body).toContain('in 28 days')
  })

  it('reads each kind of change for what it is', () => {
    expect(insightFor(scan('2026-12-01', 82.8, 66.8, 16))).toMatchObject({ title: 'Lean mass up 0.8 kg since the last scan', tone: 'mint', priority: 66 })
    expect(insightFor(scan('2026-12-01', 81, 66, 15))).toMatchObject({ title: 'Fat down 1.0 kg since the last scan', tone: 'mint' })
    expect(insightFor(scan('2026-12-01', 84, 67, 17))).toMatchObject({ title: 'Lean mass up 1.0 kg, fat up 1.0 kg', tone: 'neutral', priority: 60 })
    expect(insightFor(scan('2026-12-01', 83, 66, 17))).toMatchObject({ title: 'Fat up 1.0 kg since the last scan', tone: 'coral', priority: 72 })
    expect(insightFor(scan('2026-12-01', 80, 65, 15))).toMatchObject({ title: 'Fat down 1.0 kg, lean mass down 1.0 kg', priority: 70 })
    expect(insightFor(scan('2026-12-01', 81, 65, 16))).toMatchObject({ title: 'Lean mass down 1.0 kg since the last scan', tone: 'coral', priority: 80 })
  })

  it('lets the news age: lower after three weeks, gone after 45 days', () => {
    expect(insightFor(scan('2026-11-18', 82.8, 66.8, 16))?.priority).toBe(58)
    expect(scanInsight(compareScans(scan('2026-09-01', 82, 66, 16), scan('2026-10-20', 82.8, 66.8, 16)), { day: '2026-10-20' }, options)).toBeUndefined()
  })

  it('ignores changes within scan noise and scans that cannot be compared', () => {
    expect(insightFor(scan('2026-12-08', 82.1, 66.1, 16))).toBeUndefined()
    const bare: BodyScan = { ...scan('2026-12-08', 82, 66, 16), leanBodyMassKg: undefined, fatMassKg: undefined, weightKg: undefined }
    expect(insightFor(bare)).toBeUndefined()
  })

  it('writes masses in the owner unit', () => {
    const after = scan('2026-12-08', 81.8, 66.9, 14.9)
    expect(scanInsight(compareScans(before, after), after, { today: TODAY, unit: 'lb' })?.title).toBe('Lean mass up 2.0 lb, fat down 2.4 lb')
  })
})

const VITAMIN_D: BiomarkerDef = {
  id: 'vitamin_d',
  name: 'Vitamin D',
  aliases: [],
  category: 'nutrients',
  unit: 'nmol/L',
  reference: { male: { low: 50, high: 125 }, female: { low: 50, high: 125 } },
  description: 'Supports bone, muscle and immune function',
  decimals: 0,
}
const LDL: BiomarkerDef = {
  id: 'ldl',
  name: 'LDL cholesterol',
  aliases: [],
  category: 'lipids',
  unit: 'mmol/L',
  reference: { male: { high: 3 }, female: { high: 3 } },
  description: 'Carries cholesterol to the arteries.',
  decimals: 1,
}
const FERRITIN: BiomarkerDef = {
  id: 'ferritin',
  name: 'Ferritin',
  aliases: [],
  category: 'iron',
  unit: 'µg/L',
  reference: { male: { low: 30, high: 400 }, female: { low: 15, high: 150 } },
  description: 'Iron stores.',
  decimals: 0,
}
const CATALOGUE = new Map([VITAMIN_D, LDL, FERRITIN].map((def) => [def.id, def]))
const getDef = (id: string) => CATALOGUE.get(id)

const result = (markerId: string, value: number, day: Day, extra: Partial<BiomarkerResult> = {}): BiomarkerResult => ({
  id: `${markerId}-${day}`,
  reportId: 'r1',
  markerId,
  day,
  value,
  unit: CATALOGUE.get(markerId)?.unit ?? 'U/L',
  ...extra,
})

describe('biomarkers', () => {
  it('flags the markers outside their range, worst first', () => {
    const flags = flagMarkers(
      [result('vitamin_d', 42, '2026-11-03'), result('ldl', 4.2, '2026-11-03'), result('ferritin', 120, '2026-11-03')],
      getDef,
      'male',
    )
    expect(flags.map((f) => [f.markerId, f.status])).toEqual([
      ['ldl', 'high'],
      ['vitamin_d', 'low'],
    ])
    expect(flags[0]?.severity).toBeCloseTo(0.4)
    expect(flags[1]?.severity).toBeCloseTo(0.16)
  })

  it('judges against the range printed on the report first, and by sex', () => {
    expect(flagMarkers([result('vitamin_d', 42, '2026-11-03', { refLow: 40, refHigh: 150 })], getDef, 'male')).toEqual([])
    expect(flagMarkers([result('ferritin', 20, '2026-11-03')], getDef, 'male').map((f) => f.status)).toEqual(['low'])
    expect(flagMarkers([result('ferritin', 20, '2026-11-03')], getDef, 'female')).toEqual([])
  })

  it('handles a custom marker with only a reported range', () => {
    const flags = flagMarkers([result('custom:zinc', 8, '2026-11-03', { name: 'Zinc', unit: 'µmol/L', refLow: 10, refHigh: 18 })], getDef)
    expect(flags[0]).toMatchObject({ name: 'Zinc', status: 'low', unit: 'µmol/L' })
  })

  it('leads with the worst marker and names the rest', () => {
    const flags = flagMarkers([result('vitamin_d', 42, '2026-11-03'), result('ldl', 4.2, '2026-11-03')], getDef, 'male')
    const insight = biomarkerInsight(flags, TODAY)
    expect(insight).toMatchObject({
      id: 'biomarker:ldl',
      kind: 'biomarker',
      category: 'health',
      tone: 'coral',
      eyebrow: 'Labs · 3 Nov',
      title: 'LDL cholesterol is high',
      to: '/body/vitals/ldl',
      priority: 90,
    })
    expect(insight?.body).toBe('4.2 mmol/L against a reference of 3 or less. Carries cholesterol to the arteries. Also outside range: Vitamin D.')
  })

  it('keeps the unit in its own case and encodes custom ids in the link', () => {
    const flags = flagMarkers([result('custom:zinc', 8, '2026-11-03', { name: 'Zinc', unit: 'µmol/L', refLow: 10, refHigh: 18 })], getDef)
    const insight = biomarkerInsight(flags, TODAY)
    expect(insight?.body).toContain('8 µmol/L against a reference of 10 to 18.')
    expect(insight?.to).toBe('/body/vitals/custom%3Azinc')
    expect(insight?.eyebrow).not.toMatch(/mol/)
  })

  it('ranks an old test lower and says a retest is due', () => {
    const flags = flagMarkers([result('vitamin_d', 42, '2026-05-01')], getDef, 'male')
    const insight = biomarkerInsight(flags, TODAY)
    expect(insight?.priority).toBe(72)
    expect(insight?.body).toContain('The test is 8 months old')
    expect(insight?.body).toContain('Supports bone, muscle and immune function.')
  })

  it('prefers what commonly moves a value to what the marker is', () => {
    const creatinine: BiomarkerDef = {
      id: 'creatinine',
      name: 'Creatinine',
      aliases: [],
      category: 'kidney',
      unit: 'µmol/L',
      reference: { male: { low: 60, high: 100 } },
      description: 'A waste product of muscle.',
      decimals: 0,
      caveat: 'Runs higher with more muscle mass',
    }
    const flags = flagMarkers([result('creatinine', 104, '2026-11-14', { unit: 'µmol/L' })], () => creatinine, 'male')
    expect(biomarkerInsight(flags, TODAY)?.body).toBe('104 µmol/L against a reference of 60 to 100. Runs higher with more muscle mass.')
  })

  it('says nothing when every marker is in range', () => {
    expect(biomarkerInsight(flagMarkers([result('ferritin', 120, '2026-11-03')], getDef, 'male'), TODAY)).toBeUndefined()
  })
})

describe('sleepInsight', () => {
  const nights = (hours: readonly (number | undefined)[]) => hours.map((sleepHours, i) => ({ day: `2026-12-${String(6 + i).padStart(2, '0')}`, sleepHours }))

  it('flags a week averaging under six and a half hours', () => {
    expect(sleepInsight(nights([6, 5.5, 6.5, 6, undefined, 6]))).toMatchObject({
      kind: 'sleep_low',
      category: 'recovery',
      tone: 'violet',
      title: 'Sleep averaged 6.0 h over 5 nights',
      to: '/body/recovery',
      priority: 66,
    })
  })

  it('stays quiet on enough sleep or too few nights', () => {
    expect(sleepInsight(nights([7, 6.5, 7.5, 6.5]))).toBeUndefined()
    expect(sleepInsight(nights([5, 5, 5]))).toBeUndefined()
  })
})
