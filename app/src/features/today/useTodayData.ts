/**
 * Everything the Today screen reads, gathered once. Each live query runs a
 * single time here and the cards receive plain values, so a number shown in
 * two cards (the week's sessions, a muscle's freshness) is the same number.
 *
 * A field is `undefined` while its data is loading; the card it feeds shows a
 * skeleton until then.
 */
import { useMemo } from 'react'
import { getBiomarker } from '@/data/biomarkers'
import {
  useBodyEntries,
  useCheckin,
  useCheckins,
  useDailyIntake,
  useExerciseMap,
  useInsightsReady,
  useLatestBiomarkers,
  useLatestWeight,
  useMuscleRecovery,
  useNextProgramSession,
  useNutritionDay,
  useReadiness,
  useRoutines,
  useScans,
  useTrainingStreak,
  useWeeklyVolume,
  useWorkouts,
} from '@/data/hooks'
import type { BodyScan, DailyCheckin, Day, Exercise, MuscleId, NutritionDay, Routine, Settings } from '@/data/types'
import { compareScans, type ScanDelta } from '@/domain/bodycomp'
import { addDays, dayEnd } from '@/domain/dates'
import { targetsForDay, type SplitTargetsRow } from '@/domain/dayTargets'
import { computeReadiness, type Readiness } from '@/domain/readiness'
import { estimateRoutineDuration, routineSessionDurations } from '@/domain/routineDuration'
import type { MuscleRecovery } from '@/domain/recovery'
import type { WeekStreak } from '@/domain/streaks'
import { weightTrend, type WeightTrend } from '@/domain/trend'
import { dailyLoad } from '@/domain/volume'
import { useIsWorkoutActive } from '@/state'
import { useToday } from '@/ui/useToday'
import { buildInsights } from './insights/build'
import { liftName, mainLifts } from './insights/lifts'
import { brokenRecords } from './insights/records'
import { flagMarkers } from './insights/rules'
import type { Insight } from './insights/types'
import { planToday, type DurationEstimate, type ProgramContext, type TodayPlan } from './plan'
import { weekSummary, type WeekSummary } from './week'

/** Days of workouts kept in memory for trends: half a year of sessions. */
const HISTORY_DAYS = 182
/** Days of weigh-ins behind the weight trend. */
const WEIGHT_DAYS = 90

export interface TodayData {
  today: Day
  exercises: ReadonlyMap<string, Exercise>

  /** Today's readiness; `null` when there is nothing to score. */
  readiness: Readiness | null | undefined
  /** Today's check-in; `null` when there is none yet. */
  checkin: DailyCheckin | null | undefined
  /** Yesterday's readiness, for the change since. */
  readinessYesterday: Readiness | null | undefined

  /** What the training card shows. */
  plan: TodayPlan | undefined
  /** How long the next session is likely to take. */
  duration: DurationEstimate | undefined
  recovery: Record<MuscleId, MuscleRecovery> | undefined

  week: WeekSummary | undefined
  streak: WeekStreak | undefined

  nutrition: NutritionDay | undefined
  /** The latest body weight ever logged, for the water goal when no target sets one: `null` when there is none. */
  latestWeightKg: number | null | undefined

  /** The weight trend over the last 90 days. */
  weight: WeightTrend | undefined
  /** The latest scan, the one before it and what changed between them. */
  scan: { latest: BodyScan; previous?: BodyScan; delta?: ScanDelta } | null | undefined

  /** The ranked feed, five at most. */
  insights: Insight[] | undefined
  /** Anything at all has been logged recently: decides which empty state the feed shows. */
  hasHistory: boolean | undefined
}

/**
 * @param settings the stored settings, read by the screen in the same query it gates onboarding on
 */
export function useTodayData(settings: Settings): TodayData {
  const today = useToday()
  const yesterday = addDays(today, -1)
  const libraryReady = useInsightsReady()
  const exercises = useExerciseMap()

  const readiness = useReadiness(today)
  const readinessYesterday = useReadiness(yesterday)
  const checkin = useCheckin(today)

  const active = useIsWorkoutActive()
  const session = useNextProgramSession()
  const routines = useRoutines()
  const recovery = useMuscleRecovery()
  const training = useTrainingStreak()

  const workouts = useWorkouts({ from: addDays(today, -HISTORY_DAYS) })
  const weeks = useWeeklyVolume(13)
  const latestWeightKg = useLatestWeight()

  const storedNutrition = useNutritionDay(today)
  const intake = useDailyIntake({ from: addDays(today, -7), to: yesterday })
  const bodyEntries = useBodyEntries({ from: addDays(today, -WEIGHT_DAYS), to: today })
  const scans = useScans()
  const markers = useLatestBiomarkers()
  const checkins = useCheckins({ from: addDays(today, -37), to: today })

  // The stored targets are a base day. Under a training/rest split today's own
  // numbers differ, and Today has to show what Fuel shows (@/domain/dayTargets).
  const nutrition = useMemo(() => {
    const targets = storedNutrition?.targets
    if (!storedNutrition || !targets) return storedNutrition
    const workoutDays = new Set((workouts ?? []).map((w) => w.day))
    const { kcal, proteinG, carbsG, fatG } = targetsForDay(targets as SplitTargetsRow, today, workoutDays)
    return { ...storedNutrition, targets: { ...targets, kcal, proteinG, carbsG, fatG } }
  }, [storedNutrition, workouts, today])

  const { weekStartsOn } = settings
  const target = settings.profile.trainingDaysPerWeek
  const { defaultSec: defaultRestSec, warmupSec: warmupRestSec } = settings.restTimer

  const week = useMemo(
    () => (workouts ? weekSummary(workouts, { today, weekStartsOn, target }) : undefined),
    [workouts, today, weekStartsOn, target],
  )

  const plan = useMemo<TodayPlan | undefined>(() => {
    // The session being logged decides on its own; everything else waits for the data it is judged on.
    if (active) return { kind: 'resume' }
    if (!workouts || !week || session === undefined || !routines || !recovery || readiness === undefined || checkin === undefined) {
      return undefined
    }
    let programSession: { routine: Routine; program: ProgramContext } | undefined
    if (session?.routine) {
      const program: ProgramContext = {
        programId: session.program.id,
        programName: session.program.name,
        dayName: session.day.name,
        week: session.weekIndex + 1,
        weeks: session.program.weeks.length,
        deload: session.week.deload === true || (session.week.intensity ?? 1) < 1,
      }
      if (session.week.intensity !== undefined) program.intensity = session.week.intensity
      if (session.week.setDelta !== undefined) program.setDelta = session.week.setDelta
      programSession = { routine: session.routine, program }
    }
    return planToday({
      active: false,
      todayWorkouts: workouts.filter((w) => w.day === today),
      routines,
      week: { sessions: week.sessions, target: week.target },
      recovery,
      index: exercises,
      ...(programSession ? { programSession } : {}),
      // Only a score that rests on a check-in may call off a session.
      ...(checkin && readiness ? { readiness: { score: readiness.score, level: readiness.level } } : {}),
    })
  }, [active, workouts, week, session, routines, recovery, readiness, checkin, today, exercises])

  const nextRoutine = plan && 'next' in plan ? plan.next?.routine : undefined
  const duration = useMemo(() => {
    if (!nextRoutine || !workouts) return undefined
    // The same estimate, from the same sessions, as the routine's card on Train.
    return estimateRoutineDuration(nextRoutine.exercises, { defaultRestSec, warmupRestSec }, routineSessionDurations(workouts, nextRoutine.id))
  }, [nextRoutine, workouts, defaultRestSec, warmupRestSec])

  const weight = useMemo(() => (bodyEntries ? weightTrend(bodyEntries) : undefined), [bodyEntries])

  const scan = useMemo(() => {
    if (!scans) return undefined
    const latest = scans[0]
    if (!latest) return null
    const previous = scans[1]
    return previous ? { latest, previous, delta: compareScans(previous, latest) } : { latest }
  }, [scans])

  const sex = settings.profile.sex
  const units = settings.units
  const streak = training?.streak

  // Records as everything else counts them: the flags stored on the week's workouts. Not the records cache, which
  // also holds the bests of an exercise's first workout, and a first workout is a baseline, not a record.
  const formula = settings.e1rmFormula
  const records = useMemo(() => (workouts ? brokenRecords(workouts, exercises, { today, formula }) : undefined), [workouts, exercises, today, formula])

  const insights = useMemo(() => {
    if (
      !libraryReady ||
      !workouts ||
      !weeks ||
      !records ||
      !streak ||
      !intake ||
      !nutrition ||
      !weight ||
      scan === undefined ||
      !markers ||
      !checkins ||
      session === undefined
    ) {
      return undefined
    }
    // The end of today: "days ago" in the feed then counts calendar days, and the feed only changes with the data.
    const now = dayEnd(today)
    const load = dailyLoad(workouts)
    const checkinByDay = new Map(checkins.map((c) => [c.day, c]))
    const recentReadiness: number[] = []
    for (let i = 1; i <= 7; i++) {
      const day = addDays(today, -i)
      const entry = checkinByDay.get(day)
      if (!entry) continue
      const score = computeReadiness({ day, checkin: entry, history: checkins, load })?.score
      if (score !== undefined) recentReadiness.push(score)
    }
    const programWeeks = session?.program.weeks
    const deloadPlanned =
      session != null && (programWeeks?.[session.weekIndex]?.deload === true || programWeeks?.[session.weekIndex + 1]?.deload === true)
    const fortnight = addDays(today, -13)
    const targets = nutrition.targets

    return buildInsights({
      today,
      now,
      weekStartsOn,
      units: { weight: units.weight, energy: units.energy },
      lifts: mainLifts(workouts, exercises),
      // The last row is the week in progress, which always looks light.
      weeks: weeks.slice(0, -1),
      recentReadiness,
      deloadPlanned,
      records,
      exerciseName: (id) => {
        const exercise = exercises.get(id)
        return exercise ? liftName(exercise) : 'Unknown exercise'
      },
      streak,
      trainedToday: workouts.some((w) => w.day === today),
      intake: intake.map((d) => ({ day: d.day, kcal: d.totals.kcal, proteinG: d.totals.proteinG })),
      ...(targets
        ? { targets: { kcal: targets.kcal, proteinG: targets.proteinG, ...(targets.goal ? { goal: targets.goal } : {}) } }
        : {}),
      weight: {
        weighIns: weight.points.filter((p) => p.day >= fortnight).length,
        ...(weight.ratePerWeekKg !== undefined ? { ratePerWeekKg: weight.ratePerWeekKg } : {}),
        ...(weight.trendKg !== undefined ? { trendKg: weight.trendKg } : {}),
      },
      ...(scan?.delta ? { scan: { delta: scan.delta, latest: scan.latest } } : {}),
      markers: flagMarkers(markers.values(), getBiomarker, sex),
      sleep: checkins.filter((c) => c.day > addDays(today, -7)),
    })
  }, [
    libraryReady,
    workouts,
    weeks,
    records,
    streak,
    intake,
    nutrition,
    weight,
    scan,
    markers,
    checkins,
    session,
    today,
    weekStartsOn,
    units.weight,
    units.energy,
    exercises,
    sex,
  ])

  const hasHistory =
    workouts && bodyEntries && scans && markers && checkins && intake
      ? workouts.length + bodyEntries.length + scans.length + markers.size + checkins.length + intake.length > 0
      : undefined

  return {
    today,
    exercises,
    readiness,
    checkin,
    readinessYesterday,
    plan,
    duration,
    recovery,
    week,
    streak,
    nutrition,
    latestWeightKg,
    weight,
    scan,
    insights,
    hasHistory,
  }
}
