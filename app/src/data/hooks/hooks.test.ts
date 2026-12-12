import { act, renderHook, waitFor } from '@testing-library/react'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/data/db'
import { STAPLE_EXERCISES } from '@/data/library/staples'
import { __setBuiltInForTests } from '@/data/library/store'
import {
  bodyRepo,
  checkinsRepo,
  foodsRepo,
  goalsRepo,
  cardioRepo,
  labsRepo,
  nutritionRepo,
  programsRepo,
  routinesRepo,
  scansRepo,
  settingsRepo,
  workoutsRepo,
} from '@/data/repos'
import { addDays, dayAt, toDay } from '@/domain/dates'
import { resetDb } from '@/test/db'
import { at, makeSet, makeWorkoutExercise, resetFactoryIds } from '@/test/factories'
import {
  useActiveProgram,
  useBiomarkerResults,
  useBodyEntries,
  useCardioSessions,
  useCheckin,
  useCheckins,
  useDailyIntake,
  useDailyWater,
  useExerciseBests,
  useExerciseHistory,
  useFolders,
  useFood,
  useFoods,
  useGoals,
  useLabReport,
  useLabReports,
  useLastPerformance,
  useLatestBiomarkers,
  useLatestScan,
  useLatestWeight,
  useLatestWorkout,
  useLive,
  useMuscleRecovery,
  useNextProgramSession,
  useNutritionDay,
  useNutritionTargets,
  useProgram,
  usePrograms,
  useReadiness,
  useRecentFoods,
  useRecentRecords,
  useRecords,
  useRoutine,
  useRoutines,
  useScan,
  useScans,
  useSettings,
  useSettingsLoaded,
  useSupplements,
  useTargetsHistory,
  useTrainingStreak,
  useWeeklyVolume,
  useWorkout,
  useWorkoutCount,
  useWorkoutDays,
  useWorkouts,
  useWorkoutsOnDay,
  preloadSettings,
} from './index'
import { __resetSettingsCacheForTests } from './settings'

beforeEach(async () => {
  resetFactoryIds()
  await resetDb()
  __resetSettingsCacheForTests()
  __setBuiltInForTests(STAPLE_EXERCISES)
})
afterAll(() => __setBuiltInForTests())

const saveWorkout = (startedAt: number, exerciseId = 'barbell-bench-press', sets: [number, number][] = [[100, 5]]) =>
  workoutsRepo.saveFinished({ name: 'W', startedAt, endedAt: startedAt + 3_600_000, exercises: [makeWorkoutExercise(exerciseId, sets)] })

describe('useSettings', () => {
  it('returns defaults at once, then the stored settings, and follows changes', async () => {
    await settingsRepo.update({ units: { weight: 'lb' } })
    const settings = renderHook(() => useSettings())
    const loaded = renderHook(() => useSettingsLoaded())
    expect(settings.result.current.units.weight).toBe('kg')
    expect(loaded.result.current).toBe(false)
    await waitFor(() => expect(settings.result.current.units.weight).toBe('lb'))
    await waitFor(() => expect(loaded.result.current).toBe(true))
    await act(async () => {
      await settingsRepo.update({ haptics: false })
    })
    await waitFor(() => expect(settings.result.current.haptics).toBe(false))
  })

  it('returns stored settings on the first render once they have been read', async () => {
    await settingsRepo.update({ units: { weight: 'lb' } })
    await preloadSettings()
    const settings = renderHook(() => useSettings())
    const loaded = renderHook(() => useSettingsLoaded())
    expect(settings.result.current.units.weight).toBe('lb')
    expect(loaded.result.current).toBe(true)
  })
})

describe('useLive', () => {
  it('never returns a result that belongs to other parameters', async () => {
    await routinesRepo.create({ name: 'A' })
    const hook = renderHook(({ name }: { name: string }) => useLive(async () => (await db.routines.toArray()).filter((r) => r.name === name).length, ['n', name]), {
      initialProps: { name: 'A' },
    })
    expect(hook.result.current).toBeUndefined()
    await waitFor(() => expect(hook.result.current).toBe(1))
    hook.rerender({ name: 'B' })
    // Loading again rather than showing the count for A.
    expect(hook.result.current).toBeUndefined()
    await waitFor(() => expect(hook.result.current).toBe(0))
  })
})

describe('training hooks', () => {
  it('lists routines and folders live', async () => {
    const routines = renderHook(() => useRoutines())
    const folders = renderHook(() => useFolders())
    await waitFor(() => expect(routines.result.current).toEqual([]))
    let id = ''
    await act(async () => {
      id = (await routinesRepo.create({ name: 'Upper' })).id
      await routinesRepo.create({ name: 'Old', archived: true })
      await (await import('@/data/repos')).foldersRepo.create('Split')
    })
    await waitFor(() => expect(routines.result.current?.map((r) => r.name)).toEqual(['Upper']))
    await waitFor(() => expect(folders.result.current?.map((f) => f.name)).toEqual(['Split']))
    const withArchived = renderHook(() => useRoutines({ includeArchived: true }))
    await waitFor(() => expect(withArchived.result.current).toHaveLength(2))

    const one = renderHook(({ rid }: { rid?: string }) => useRoutine(rid), { initialProps: { rid: id } as { rid?: string } })
    await waitFor(() => expect(one.result.current?.name).toBe('Upper'))
    await act(async () => {
      await routinesRepo.update(id, { name: 'Upper A' })
    })
    await waitFor(() => expect(one.result.current?.name).toBe('Upper A'))
    one.rerender({ rid: 'missing' })
    await waitFor(() => expect(one.result.current).toBeNull())
    one.rerender({ rid: undefined })
    await waitFor(() => expect(one.result.current).toBeNull())
  })

  it('follows programs and the running program', async () => {
    const programs = renderHook(() => usePrograms())
    const active = renderHook(() => useActiveProgram())
    const next = renderHook(() => useNextProgramSession())
    await waitFor(() => expect(active.result.current).toBeNull())
    await waitFor(() => expect(next.result.current).toBeNull())
    let programId = ''
    await act(async () => {
      programId = (await programsRepo.installTemplate('upper-lower-4')).id
      await programsRepo.start(programId)
    })
    await waitFor(() => expect(programs.result.current).toHaveLength(1))
    await waitFor(() => expect(active.result.current?.programId).toBe(programId))
    await waitFor(() => expect(next.result.current?.day.name).toBe('Upper A'))
    await act(async () => {
      await programsRepo.advance()
    })
    await waitFor(() => expect(next.result.current?.day.name).toBe('Lower A'))
    expect(next.result.current?.routine?.name).toBe('Lower A')
    const program = renderHook(() => useProgram(programId))
    await waitFor(() => expect(program.result.current?.name).toBe('Upper / Lower'))
  })

  it('lists workouts live with counts, days and single look-ups', async () => {
    const list = renderHook(() => useWorkouts())
    const count = renderHook(() => useWorkoutCount())
    const latest = renderHook(() => useLatestWorkout())
    const days = renderHook(() => useWorkoutDays())
    await waitFor(() => expect(list.result.current).toEqual([]))
    await waitFor(() => expect(latest.result.current).toBeNull())
    let id = ''
    await act(async () => {
      await saveWorkout(at(2026, 3, 2, 18))
      id = (await saveWorkout(at(2026, 3, 4, 18))).workout.id
    })
    await waitFor(() => expect(list.result.current?.map((w) => w.day)).toEqual(['2026-03-04', '2026-03-02']))
    await waitFor(() => expect(count.result.current).toBe(2))
    await waitFor(() => expect(latest.result.current?.id).toBe(id))
    await waitFor(() => expect(days.result.current).toEqual(['2026-03-02', '2026-03-04']))

    const ranged = renderHook(() => useWorkouts({ from: '2026-03-03', limit: 5 }))
    await waitFor(() => expect(ranged.result.current?.map((w) => w.day)).toEqual(['2026-03-04']))
    const onDay = renderHook(() => useWorkoutsOnDay('2026-03-02'))
    await waitFor(() => expect(onDay.result.current).toHaveLength(1))

    const one = renderHook(() => useWorkout(id))
    await waitFor(() => expect(one.result.current?.day).toBe('2026-03-04'))
    await act(async () => {
      await workoutsRepo.remove(id)
    })
    await waitFor(() => expect(one.result.current).toBeNull())
    await waitFor(() => expect(count.result.current).toBe(1))
  })

  it('serves exercise history, last performance and records, live', async () => {
    const history = renderHook(() => useExerciseHistory('barbell-bench-press'))
    const last = renderHook(() => useLastPerformance('barbell-bench-press'))
    const bests = renderHook(() => useExerciseBests('barbell-bench-press'))
    const records = renderHook(() => useRecords('barbell-bench-press'))
    const recent = renderHook(() => useRecentRecords(3))
    await waitFor(() => expect(history.result.current).toEqual([]))
    await waitFor(() => expect(last.result.current).toBeNull())
    await act(async () => {
      await saveWorkout(at(2026, 3, 2, 18), 'barbell-bench-press', [[100, 5], [100, 4]])
    })
    await waitFor(() => expect(history.result.current).toHaveLength(1))
    expect(history.result.current?.[0]).toMatchObject({ day: '2026-03-02', topWeightKg: 100, volumeKg: 900 })
    await waitFor(() => expect(last.result.current?.sets).toHaveLength(2))
    await waitFor(() => expect(bests.result.current?.weight?.value).toBe(100))
    await act(async () => {
      await saveWorkout(at(2026, 3, 5, 18), 'barbell-bench-press', [[105, 5]])
    })
    await waitFor(() => expect(history.result.current?.map((h) => h.topWeightKg)).toEqual([105, 100]))
    await waitFor(() => expect(last.result.current?.topWeightKg).toBe(105))
    await waitFor(() => expect(bests.result.current?.weight?.value).toBe(105))
    await waitFor(() => expect(records.result.current?.find((r) => r.type === 'weight')?.value).toBe(105))
    await waitFor(() => expect(recent.result.current).toHaveLength(3))
    const limited = renderHook(() => useExerciseHistory('barbell-bench-press', { limit: 1 }))
    await waitFor(() => expect(limited.result.current).toHaveLength(1))
    const all = renderHook(() => useRecords())
    await waitFor(() => expect(all.result.current?.length).toBeGreaterThan(3))
  })

  it('uses the exercise tracking type for history numbers', async () => {
    await workoutsRepo.saveFinished({
      name: 'W',
      startedAt: at(2026, 3, 2),
      endedAt: at(2026, 3, 2, 13),
      exercises: [makeWorkoutExercise('hanging-leg-raise', [makeSet(undefined, 12)])],
    })
    const history = renderHook(() => useExerciseHistory('hanging-leg-raise'))
    await waitFor(() => expect(history.result.current?.[0]).toMatchObject({ reps: 12, volumeKg: 0, bestE1rmKg: 0 }))
  })
})

describe('body hooks', () => {
  it('follows body entries, weight and scans', async () => {
    const entries = renderHook(() => useBodyEntries())
    const weight = renderHook(() => useLatestWeight())
    const scans = renderHook(() => useScans())
    const latestScan = renderHook(() => useLatestScan())
    await waitFor(() => expect(weight.result.current).toBeNull())
    await waitFor(() => expect(latestScan.result.current).toBeNull())
    let scanId = ''
    await act(async () => {
      await bodyRepo.logWeight(80.5, { day: '2026-03-01' })
      await bodyRepo.logWeight(80.1, { day: '2026-03-03' })
      scanId = (await scansRepo.add({ source: 'evolt', ts: at(2026, 3, 1), weightKg: 80.5 })).id
    })
    await waitFor(() => expect(entries.result.current).toHaveLength(2))
    await waitFor(() => expect(weight.result.current).toBe(80.1))
    await waitFor(() => expect(scans.result.current).toHaveLength(1))
    await waitFor(() => expect(latestScan.result.current?.id).toBe(scanId))
    const ranged = renderHook(() => useBodyEntries({ from: '2026-03-02' }))
    await waitFor(() => expect(ranged.result.current).toHaveLength(1))
    const scan = renderHook(() => useScan(scanId))
    await waitFor(() => expect(scan.result.current?.source).toBe('evolt'))
  })

  it('follows lab reports and results', async () => {
    const reports = renderHook(() => useLabReports())
    const latest = renderHook(() => useLatestBiomarkers())
    const ldl = renderHook(() => useBiomarkerResults({ markerId: 'ldl_cholesterol' }))
    await waitFor(() => expect(reports.result.current).toEqual([]))
    let reportId = ''
    await act(async () => {
      await labsRepo.createReport({ day: '2026-01-10' }, [{ markerId: 'ldl_cholesterol', value: 3.2, unit: 'mmol/L' }])
      reportId = (
        await labsRepo.createReport({ day: '2026-06-10' }, [
          { markerId: 'ldl_cholesterol', value: 2.7, unit: 'mmol/L' },
          { markerId: 'tsh', value: 1.9, unit: 'mU/L' },
        ])
      ).report.id
    })
    await waitFor(() => expect(reports.result.current?.map((r) => r.day)).toEqual(['2026-06-10', '2026-01-10']))
    await waitFor(() => expect(ldl.result.current?.map((r) => r.value)).toEqual([3.2, 2.7]))
    await waitFor(() => expect(latest.result.current?.get('ldl_cholesterol')?.value).toBe(2.7))
    const report = renderHook(() => useLabReport(reportId))
    await waitFor(() => expect(report.result.current?.results).toHaveLength(2))
    const forReport = renderHook(() => useBiomarkerResults({ reportId }))
    await waitFor(() => expect(forReport.result.current).toHaveLength(2))
    const ranged = renderHook(() => useBiomarkerResults({ to: '2026-03-01' }))
    await waitFor(() => expect(ranged.result.current?.map((r) => r.value)).toEqual([3.2]))
    const all = renderHook(() => useBiomarkerResults())
    await waitFor(() => expect(all.result.current).toHaveLength(3))
    const missing = renderHook(() => useLabReport('missing'))
    await waitFor(() => expect(missing.result.current).toBeNull())
  })
})

describe('nutrition and tracking hooks', () => {
  const DAY = '2026-04-06'

  it('follows a day of eating', async () => {
    const day = renderHook(() => useNutritionDay(DAY))
    await waitFor(() => expect(day.result.current?.entries).toEqual([]))
    await act(async () => {
      await nutritionRepo.quickAdd({ name: 'Lunch', macros: { kcal: 600, proteinG: 40, carbsG: 60, fatG: 20 }, meal: 'lunch', day: DAY })
      await nutritionRepo.addWater(500, { day: DAY })
      await nutritionRepo.setTargets({ kcal: 2500, proteinG: 180, carbsG: 280, fatG: 75, effectiveFrom: '2026-01-01' })
      await nutritionRepo.createSupplement({ name: 'Creatine' })
    })
    await waitFor(() => expect(day.result.current?.totals.kcal).toBe(600))
    await waitFor(() => expect(day.result.current?.waterMl).toBe(500))
    await waitFor(() => expect(day.result.current?.targets?.kcal).toBe(2500))
    await waitFor(() => expect(day.result.current?.supplements).toHaveLength(1))
    expect(day.result.current?.meals.lunch.entries).toHaveLength(1)

    const targets = renderHook(() => useNutritionTargets(DAY))
    await waitFor(() => expect(targets.result.current?.kcal).toBe(2500))
    const none = renderHook(() => useNutritionTargets('2025-01-01'))
    await waitFor(() => expect(none.result.current).toBeNull())
    const history = renderHook(() => useTargetsHistory())
    await waitFor(() => expect(history.result.current).toHaveLength(1))
    const intake = renderHook(() => useDailyIntake({ from: '2026-04-01' }))
    await waitFor(() => expect(intake.result.current).toEqual([{ day: DAY, totals: { kcal: 600, proteinG: 40, carbsG: 60, fatG: 20 }, entries: 1 }]))
    const water = renderHook(() => useDailyWater())
    await waitFor(() => expect(water.result.current?.get(DAY)).toBe(500))
    const supplements = renderHook(() => useSupplements())
    await waitFor(() => expect(supplements.result.current?.map((s) => s.name)).toEqual(['Creatine']))
  })

  it('installs starter foods on first use and searches them', async () => {
    const foods = renderHook(({ q }: { q: string }) => useFoods(q, 100), { initialProps: { q: '' } })
    await waitFor(() => expect(foods.result.current?.length).toBeGreaterThanOrEqual(60))
    foods.rerender({ q: 'salmon' })
    await waitFor(() => expect(foods.result.current?.map((f) => f.name)).toEqual(['Salmon, cooked']))
    const salmon = (await foodsRepo.get('food-salmon-cooked'))!
    const recent = renderHook(() => useRecentFoods())
    await act(async () => {
      await nutritionRepo.logFood({ food: salmon, amountG: 140, meal: 'dinner', day: DAY })
    })
    await waitFor(() => expect(recent.result.current?.[0]?.id).toBe(salmon.id))
    const food = renderHook(() => useFood(salmon.id))
    await waitFor(() => expect(food.result.current?.useCount).toBe(1))
  })

  it('follows check-ins, cardio and goals', async () => {
    const checkins = renderHook(() => useCheckins())
    const one = renderHook(() => useCheckin('2026-03-01'))
    const cardio = renderHook(() => useCardioSessions())
    const goals = renderHook(() => useGoals())
    await waitFor(() => expect(one.result.current).toBeNull())
    await act(async () => {
      await checkinsRepo.save({ sleepHours: 7 }, '2026-03-01')
      await checkinsRepo.save({ sleepHours: 8 }, '2026-03-02')
      await cardioRepo.add({ activity: 'run', durationSec: 1800, startedAt: at(2026, 3, 1) })
      await goalsRepo.create({ kind: 'body_weight', title: 'Cut to 78', targetValue: 78 })
    })
    await waitFor(() => expect(checkins.result.current?.map((c) => c.sleepHours)).toEqual([7, 8]))
    await waitFor(() => expect(one.result.current?.sleepHours).toBe(7))
    await waitFor(() => expect(cardio.result.current).toHaveLength(1))
    await waitFor(() => expect(goals.result.current?.map((g) => g.title)).toEqual(['Cut to 78']))
  })
})

describe('insight hooks', () => {
  it('computes the training streak from workouts and settings', async () => {
    const today = toDay()
    const streak = renderHook(() => useTrainingStreak())
    await waitFor(() => expect(streak.result.current?.streak.current).toBe(0))
    await act(async () => {
      await settingsRepo.update({ profile: { trainingDaysPerWeek: 1 } })
      await saveWorkout(dayAt(today, 8))
      await saveWorkout(dayAt(addDays(today, -7), 8))
    })
    await waitFor(() => expect(streak.result.current?.streak).toMatchObject({ current: 2, target: 1, thisWeekMet: true }))
    expect(streak.result.current?.consistency.weeks).toHaveLength(12)
  })

  it('computes muscle recovery and weekly volume', async () => {
    const now = Date.now()
    const recovery = renderHook(() => useMuscleRecovery(now))
    const volume = renderHook(() => useWeeklyVolume(4))
    await waitFor(() => expect(recovery.result.current?.chest.freshness).toBe(1))
    await waitFor(() => expect(volume.result.current).toHaveLength(4))
    await act(async () => {
      await saveWorkout(now - 3_600_000, 'barbell-bench-press', [[100, 8], [100, 8], [100, 8], [100, 8]])
    })
    await waitFor(() => expect(recovery.result.current?.chest.freshness).toBeLessThan(0.6))
    expect(recovery.result.current?.quads.freshness).toBe(1)
    await waitFor(() => expect(volume.result.current?.at(-1)?.muscleSets.chest).toBe(4))
    expect(volume.result.current?.at(-1)?.groupSets.arms).toBe(2)
  })

  it('computes readiness from the check-in and recent training', async () => {
    const day = '2026-06-15'
    const readiness = renderHook(() => useReadiness(day))
    await waitFor(() => expect(readiness.result.current).toBeNull())
    await act(async () => {
      await checkinsRepo.save({ sleepHours: 8, soreness: 1, energy: 5 }, day)
    })
    await waitFor(() => expect(readiness.result.current?.score).toBe(100))
    await act(async () => {
      await checkinsRepo.save({ sleepHours: 5, soreness: 4 }, day)
      for (let i = 1; i <= 6; i++) await saveWorkout(dayAt(addDays(day, -i), 18), 'barbell-squat', [[100, 5], [100, 5], [100, 5], [100, 5], [100, 5]])
    })
    await waitFor(() => expect(readiness.result.current?.contributors.some((c) => c.id === 'training_load')).toBe(true))
    expect(readiness.result.current?.score).toBeLessThan(60)
    expect(readiness.result.current?.contributors.map((c) => c.id)).toContain('sleep')
  })
})
