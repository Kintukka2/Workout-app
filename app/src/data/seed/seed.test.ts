// @vitest-environment node
//
// The demo data includes Blobs (placeholder photos), which need the node
// environment to be stored by fake-indexeddb.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { BIOMARKERS, getBiomarker } from '@/data/biomarkers'
import { DATA_TABLES, db } from '@/data/db'
import { exportBackup, parseBackup, restoreBackup, serializeBackup } from '@/data/io'
import { STAPLE_EXERCISES } from '@/data/library/staples'
import { __setBuiltInForTests } from '@/data/library/store'
import { nutritionRepo, programsRepo, recordsRepo, settingsRepo, workoutsRepo } from '@/data/repos'
import type { Exercise } from '@/data/types'
import { evaluateResult } from '@/domain/biomarkers'
import { compareScans, scanCore } from '@/domain/bodycomp'
import { addDays, diffDays, toDay } from '@/domain/dates'
import { exerciseHistory, toPerformancePoints } from '@/domain/history'
import { adaptiveTdee } from '@/domain/nutrition'
import { detectPlateau } from '@/domain/plateau'
import { isValidPosition } from '@/domain/program'
import { computeReadiness } from '@/domain/readiness'
import { muscleRecovery } from '@/domain/recovery'
import { weekStreak } from '@/domain/streaks'
import { weightTrend } from '@/domain/trend'
import { dailyLoad, weeklyVolume } from '@/domain/volume'
import { buildDemoData, clearAllData, demoSeededAt, seedDemoData, type DemoData } from './index'

const NOW = new Date(2026, 11, 12, 20, 30).getTime()
const TODAY = toDay(NOW)
const library = new Map<string, Exercise>(STAPLE_EXERCISES.map((e) => [e.id, e]))

/** The data without Blobs, for comparisons. */
function plain(data: DemoData): unknown {
  return JSON.parse(JSON.stringify({ ...data, photos: data.photos.map(({ blob: _blob, ...rest }) => rest) }))
}

describe('buildDemoData', () => {
  const data = buildDemoData({ now: NOW, library })

  it('is deterministic for the same moment and seed', () => {
    const again = buildDemoData({ now: NOW, library })
    expect(plain(again)).toEqual(plain(data))
    const other = buildDemoData({ now: NOW, library, seed: 7 })
    expect(plain(other)).not.toEqual(plain(data))
  })

  it('covers about nine months and stops at now', () => {
    const first = data.workouts[0]!
    const last = data.workouts.at(-1)!
    expect(diffDays(first.day, TODAY)).toBeGreaterThanOrEqual(266)
    expect(diffDays(first.day, TODAY)).toBeLessThanOrEqual(282)
    expect(diffDays(last.day, TODAY)).toBeLessThanOrEqual(4)
    for (const w of data.workouts) expect(w.endedAt).toBeLessThanOrEqual(NOW)
    for (const e of data.bodyEntries) expect(e.ts).toBeLessThanOrEqual(NOW)
    for (const m of data.mealEntries) expect(m.ts).toBeLessThanOrEqual(NOW)
    for (const c of data.checkins) expect(c.day <= TODAY).toBe(true)
    for (const s of data.scans) expect(s.ts).toBeLessThanOrEqual(NOW)
  })

  it('has the expected amount of everything', () => {
    expect(data.settings).toHaveLength(1)
    expect(data.workouts.length).toBeGreaterThanOrEqual(130)
    expect(data.workouts.length).toBeLessThanOrEqual(165)
    expect(data.routines).toHaveLength(6)
    expect(data.folders).toHaveLength(2)
    expect(data.programs).toHaveLength(1)
    expect(data.scans).toHaveLength(10)
    expect(data.scans.map((s) => s.source).sort()).toEqual(['dexa', 'evolt', 'evolt', 'evolt', 'evolt', 'evolt', 'evolt', 'evolt', 'evolt', 'inbody'])
    expect(data.labReports).toHaveLength(3)
    expect(data.biomarkerResults.length).toBeGreaterThanOrEqual(110)
    expect(data.bodyEntries.filter((e) => e.weightKg !== undefined).length).toBeGreaterThanOrEqual(215)
    expect(data.bodyEntries.filter((e) => e.measurementsCm !== undefined)).toHaveLength(10)
    expect(data.checkins.length).toBeGreaterThanOrEqual(225)
    expect(data.mealEntries.length).toBeGreaterThanOrEqual(2000)
    expect(data.waterEntries.length).toBeGreaterThanOrEqual(1000)
    expect(data.nutritionTargets).toHaveLength(3)
    expect(data.supplements).toHaveLength(4)
    expect(data.supplementLogs.length).toBeGreaterThanOrEqual(600)
    expect(data.cardioSessions.length).toBeGreaterThanOrEqual(20)
    expect(data.goals).toHaveLength(5)
    expect(data.photos).toHaveLength(12)
    expect(data.exercises.map((e) => e.name)).toEqual(['Landmine Press'])
    expect(data.foods.length).toBeGreaterThanOrEqual(60)
  })

  it('uses unique ids everywhere', () => {
    const ids: string[] = []
    for (const w of data.workouts) {
      ids.push(w.id)
      for (const e of w.exercises) {
        ids.push(e.id)
        for (const s of e.sets) ids.push(s.id)
      }
    }
    for (const r of data.routines) {
      ids.push(r.id)
      for (const e of r.exercises) {
        ids.push(e.id)
        for (const s of e.sets) ids.push(s.id)
      }
    }
    for (const rows of [data.bodyEntries, data.scans, data.photos, data.labReports, data.biomarkerResults, data.mealEntries, data.waterEntries, data.supplements, data.supplementLogs, data.cardioSessions, data.goals, data.folders, data.programs]) {
      for (const row of rows) ids.push(row.id)
    }
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(data.checkins.map((c) => c.day)).size).toBe(data.checkins.length)
  })

  it('only refers to exercises and routines that exist', () => {
    const known = new Set([...library.keys(), ...data.exercises.map((e) => e.id)])
    const routineIds = new Set(data.routines.map((r) => r.id))
    for (const w of data.workouts) {
      for (const id of w.exerciseIds) expect(known.has(id), id).toBe(true)
      if (w.routineId) expect(routineIds.has(w.routineId)).toBe(true)
    }
    for (const r of data.routines) for (const e of r.exercises) expect(known.has(e.exerciseId), e.exerciseId).toBe(true)
    for (const week of data.programs[0]!.weeks) for (const day of week.days) expect(routineIds.has(day.routineId)).toBe(true)
    const foodIds = new Set(data.foods.map((f) => f.id))
    for (const m of data.mealEntries) expect(foodIds.has(m.foodId!)).toBe(true)
    for (const r of data.biomarkerResults) expect(getBiomarker(r.markerId), r.markerId).toBeDefined()
  })

  it('shows progressive overload on the main lifts', () => {
    for (const id of ['barbell-bench-press', 'barbell-squat', 'barbell-deadlift', 'barbell-overhead-press']) {
      const points = toPerformancePoints(exerciseHistory(data.workouts, id))
      expect(points.length, id).toBeGreaterThanOrEqual(25)
      const early = Math.max(...points.slice(0, 4).map((p) => p.value))
      const late = Math.max(...points.slice(-4).map((p) => p.value))
      expect(late / early, id).toBeGreaterThan(1.05)
      expect(late / early, id).toBeLessThan(1.3)
    }
  })

  it('logs plausible sets: loadable weights, reps in range, warm-ups lighter than work', () => {
    for (const w of data.workouts) {
      expect(w.durationSec).toBeGreaterThan(900)
      expect(w.durationSec).toBeLessThan(3 * 3600)
      for (const e of w.exercises) {
        const exercise = library.get(e.exerciseId)
        const work = e.sets.filter((s) => s.type === 'normal')
        expect(work.length).toBeGreaterThan(0)
        let previous = w.startedAt
        for (const s of e.sets) {
          expect(s.done).toBe(true)
          expect(s.completedAt!).toBeGreaterThan(previous)
          previous = s.completedAt!
          if (s.reps !== undefined) expect(s.reps).toBeGreaterThanOrEqual(1)
          if (s.rpe !== undefined) expect(s.rpe >= 6 && s.rpe <= 10 && (s.rpe * 2) % 1 === 0).toBe(true)
          if (s.weightKg !== undefined && exercise?.equipment === 'barbell') expect((s.weightKg * 100) % 250).toBe(0)
        }
        const top = Math.max(...work.map((s) => s.weightKg ?? 0))
        for (const s of e.sets.filter((x) => x.type === 'warmup')) expect(s.weightKg!).toBeLessThan(top)
      }
    }
  })

  it('includes lighter weeks, a week off and the odd missed session', () => {
    const perWeek = new Map<number, number>()
    const start = data.workouts[0]!.day
    for (const w of data.workouts) {
      const week = Math.floor(diffDays(start, w.day) / 7)
      perWeek.set(week, (perWeek.get(week) ?? 0) + 1)
    }
    const weeks = [...Array(39).keys()].map((i) => perWeek.get(i) ?? 0)
    expect(weeks.filter((n) => n === 0).length).toBeGreaterThanOrEqual(1)
    expect(weeks.filter((n) => n > 0 && n < 4).length).toBeGreaterThanOrEqual(3)
    expect(weeks.filter((n) => n >= 4).length).toBeGreaterThanOrEqual(20)
    // Deload weeks have one working set fewer on the bench.
    const benchSets = exerciseHistory(data.workouts, 'barbell-bench-press').map((h) => h.sets.filter((s) => s.type === 'normal').length)
    expect(new Set(benchSets)).toEqual(new Set([3, 4]))
  })

  it('tells a consistent body story', () => {
    const trend = weightTrend(data.bodyEntries)
    const weights = trend.points.map((p) => p.value)
    expect(Math.min(...weights)).toBeGreaterThan(79.5)
    expect(Math.max(...weights)).toBeLessThan(86.5)
    // Down through the cut, then back up.
    const third = Math.floor(trend.points.length / 3)
    expect(trend.points[third]!.trend).toBeLessThan(trend.points[0]!.trend - 2)
    expect(trend.points.at(-1)!.trend).toBeGreaterThan(trend.points[third]!.trend + 1.5)

    const bia = data.scans.filter((s) => s.source !== 'dexa')
    for (const scan of bia) {
      const core = scanCore(scan)
      expect(core.leanKg! + core.fatKg!).toBeCloseTo(core.weightKg!, 0)
      expect(scan.bodyFatPct!).toBeGreaterThan(13)
      expect(scan.bodyFatPct!).toBeLessThan(22)
      expect(scan.intracellularFluidMl! + scan.extracellularFluidMl!).toBeCloseTo(scan.totalBodyWaterMl!, -2)
      const segments = Object.values(scan.segmentalLeanKg!).reduce((a, b) => a + b, 0)
      expect(segments / scan.leanBodyMassKg!).toBeGreaterThan(0.8)
      expect(segments / scan.leanBodyMassKg!).toBeLessThan(0.95)
    }
    const delta = compareScans(bia[0]!, bia.at(-1)!)
    expect(delta.leanKg!).toBeGreaterThan(2)
    expect(delta.fatKg!).toBeLessThan(-2)
    expect(delta.kind).toBe('recomposition')

    const dexa = data.scans.find((s) => s.source === 'dexa')!
    expect(dexa.dexa?.regions).toHaveLength(6)
    expect(dexa.dexa?.tScore).toBe(0.9)
    const total = dexa.dexa!.regions!.find((r) => r.region === 'Total')!
    expect(total.totalMassKg!).toBeCloseTo(dexa.weightKg!, 0)
  })

  it('keeps check-ins and nutrition in believable ranges', () => {
    for (const c of data.checkins) {
      expect(c.sleepHours!).toBeGreaterThanOrEqual(4.75)
      expect(c.sleepHours!).toBeLessThanOrEqual(9.5)
      for (const key of ['sleepQuality', 'energy', 'soreness', 'stress', 'mood'] as const) {
        if (c[key] !== undefined) expect([1, 2, 3, 4, 5]).toContain(c[key])
      }
      if (c.restingHr !== undefined) expect(c.restingHr > 44 && c.restingHr < 70).toBe(true)
      if (c.hrvMs !== undefined) expect(c.hrvMs > 25 && c.hrvMs < 100).toBe(true)
    }
    const byDay = new Map<string, number>()
    for (const m of data.mealEntries) byDay.set(m.day, (byDay.get(m.day) ?? 0) + m.macros.kcal)
    const full = [...byDay.values()].filter((kcal) => kcal > 1700)
    expect(full.length).toBeGreaterThan(200)
    const mean = full.reduce((a, b) => a + b, 0) / full.length
    expect(mean).toBeGreaterThan(2350)
    expect(mean).toBeLessThan(3050)
    expect(data.nutritionTargets.map((t) => t.goal)).toEqual(['cut', 'maintain', 'lean_bulk'])
  })

  it('gives lab values that are mostly in range, with the intended exceptions', () => {
    const [first, , last] = data.labReports
    const statusOf = (reportId: string, markerId: string) => {
      const result = data.biomarkerResults.find((r) => r.reportId === reportId && r.markerId === markerId)!
      return evaluateResult(getBiomarker(markerId), result, 'male').status
    }
    expect(statusOf(first!.id, 'vitamin_d')).toBe('low')
    expect(statusOf(last!.id, 'vitamin_d')).toBe('optimal')
    expect(statusOf(first!.id, 'ldl_cholesterol')).toBe('high')
    expect(statusOf(last!.id, 'ldl_cholesterol')).toBe('in_range')
    expect(statusOf(last!.id, 'creatinine')).toBe('high')
    const statuses = data.biomarkerResults.map((r) => evaluateResult(getBiomarker(r.markerId), r, 'male').status)
    const outOfRange = statuses.filter((s) => s === 'low' || s === 'high').length
    expect(outOfRange / statuses.length).toBeLessThan(0.15)
    expect(statuses.includes('unknown')).toBe(false)
    // Only catalogue markers are used.
    expect(data.biomarkerResults.every((r) => BIOMARKERS.some((d) => d.id === r.markerId))).toBe(true)
  })

  it('leaves the program at a valid position', () => {
    const [active] = data.activeProgram
    const [program] = data.programs
    expect(active!.programId).toBe(program!.id)
    expect(isValidPosition(program!, active!)).toBe(true)
    expect(active!.cycle).toBeGreaterThanOrEqual(4)
    const workoutIds = new Set(data.workouts.map((w) => w.id))
    for (const c of active!.completed) expect(workoutIds.has(c.workoutId)).toBe(true)
  })

  it('can leave the photos out', () => {
    expect(buildDemoData({ now: NOW, library, includePhotos: false }).photos).toEqual([])
  })

  it('feeds the analytics with sensible numbers', () => {
    const streak = weekStreak(data.workouts.map((w) => w.day), { target: 3, today: TODAY })
    expect(streak.longest).toBeGreaterThanOrEqual(8)

    const weeks = weeklyVolume(data.workouts.map((w) => ({ ...w, totals: { ...w.totals } })), library, { end: TODAY, weeks: 12 })
    const typical = weeks.filter((w) => w.workouts >= 4)
    expect(typical.length).toBeGreaterThan(5)
    for (const w of typical) {
      // Eight direct chest sets in a normal week, six in a lighter one.
      expect(w.muscleSets.chest).toBeGreaterThanOrEqual(6)
      expect(w.muscleSets.chest).toBeLessThanOrEqual(12)
      expect(w.muscleSets.quads).toBeGreaterThan(6)
      expect(w.tonnageKg).toBeGreaterThan(15_000)
    }

    const recovery = muscleRecovery(data.workouts, library, { now: NOW })
    expect(Object.values(recovery).every((m) => m.freshness >= 0 && m.freshness <= 1)).toBe(true)

    const readiness = computeReadiness({
      day: TODAY,
      checkin: data.checkins.at(-1)!.day === TODAY ? data.checkins.at(-1)! : data.checkins.at(-2)!,
      history: data.checkins,
      load: dailyLoad(data.workouts),
    })
    expect(readiness!.score).toBeGreaterThan(20)
    expect(readiness!.score).toBeLessThanOrEqual(100)

    const from = addDays(TODAY, -28)
    const intake = new Map<string, number>()
    for (const m of data.mealEntries) if (m.day >= from) intake.set(m.day, (intake.get(m.day) ?? 0) + m.macros.kcal)
    const energy = [
      ...[...intake].filter(([, kcal]) => kcal > 1700).map(([day, intakeKcal]) => ({ day, intakeKcal })),
      ...data.bodyEntries.filter((e) => e.day >= from && e.weightKg !== undefined).map((e) => ({ day: e.day, weightKg: e.weightKg! })),
    ]
    const tdee = adaptiveTdee(energy)
    expect(tdee!.tdeeKcal).toBeGreaterThan(2000)
    expect(tdee!.tdeeKcal).toBeLessThan(3600)

    const bench = detectPlateau(toPerformancePoints(exerciseHistory(data.workouts, 'barbell-bench-press')), { now: NOW })
    expect(['progressing', 'plateau', 'regressing']).toContain(bench.status)
  })
})

describe('seedDemoData', () => {
  beforeAll(async () => {
    __setBuiltInForTests(STAPLE_EXERCISES)
    await clearAllData()
  })
  afterAll(() => __setBuiltInForTests())

  it('fills every table and builds what is derived', async () => {
    expect(await demoSeededAt()).toBeUndefined()
    const summary = await seedDemoData({ now: NOW })
    expect(await demoSeededAt()).toBe(NOW)
    for (const name of DATA_TABLES) {
      if (name === 'attachments') continue
      expect(await db.table(name).count(), name).toBeGreaterThan(0)
    }
    expect(summary.workouts).toBe(await workoutsRepo.count())
    expect(summary.scans).toBe(10)
    expect(summary.records).toBeGreaterThan(100)

    const settings = await settingsRepo.get()
    expect(settings.onboardedAt).toBeDefined()
    expect(settings.profile).toMatchObject({ sex: 'male', heightCm: 181, trainingDaysPerWeek: 4 })

    // Records were stamped in date order.
    const workouts = await workoutsRepo.list()
    const withRecords = workouts.filter((w) => w.totals.prs > 0)
    expect(withRecords.length).toBeGreaterThan(25)
    expect(workouts.at(-1)!.totals.prs).toBe(0)
    const bests = await recordsRepo.bests('barbell-bench-press')
    expect(bests.e1rm!.value).toBeGreaterThan(95)
    expect(bests.e1rm!.value).toBeLessThan(125)
    expect((await db.exerciseMeta.get('barbell-squat'))).toMatchObject({ favorite: true })
    expect((await db.exerciseMeta.get('barbell-squat'))!.useCount).toBeGreaterThan(25)

    const next = await programsRepo.next()
    expect(next?.routine).toBeDefined()
    const today = await nutritionRepo.day(addDays(TODAY, -1))
    expect(today.targets?.goal).toBe('lean_bulk')
    const photo = (await db.photos.toArray())[0]!
    expect(photo.blob).toBeInstanceOf(Blob)
    expect(await photo.blob.text()).toContain('<svg')
  })

  it('gives the same result when seeded again', async () => {
    const before = await exportBackup({ includePhotos: false })
    await seedDemoData({ now: NOW })
    const after = await exportBackup({ includePhotos: false })
    expect(after.data).toEqual(before.data)
  })

  it('produces rows that pass backup validation and survive a round trip', async () => {
    const backup = await exportBackup()
    const parsed = parseBackup(serializeBackup(backup))
    if (!parsed.ok) throw new Error(`${parsed.error}\n${parsed.issues.join('\n')}`)
    expect(parsed.skipped).toEqual([])
    expect(parsed.summary.counts.workouts).toBe(backup.data.workouts.length)
    expect(parsed.summary.counts.photos).toBe(12)

    await clearAllData()
    expect(await workoutsRepo.count()).toBe(0)
    await restoreBackup(parsed.backup)
    const restored = await exportBackup()
    expect(restored.data).toEqual(backup.data)
    const photo = (await db.photos.toArray())[0]!
    expect(photo.blob.type).toBe('image/svg+xml')
    expect(await photo.blob.text()).toContain('DEMO')
  })

  it('clears everything', async () => {
    await clearAllData()
    for (const table of db.tables) expect(await table.count(), table.name).toBe(0)
    expect(await demoSeededAt()).toBeUndefined()
    expect((await settingsRepo.get()).onboardedAt).toBeUndefined()
  })
})
