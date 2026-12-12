/**
 * Data for the stats screens. Every screen reads the same list of workouts
 * once and derives its numbers from it with the functions of
 * `@/domain/trainingStats`, so a figure shown on two screens is the same
 * figure and switching the period never waits on the database.
 */
import { useMemo } from 'react'
import { useExerciseMap, useLibraryReady, useSettings, useWorkouts } from '@/data/hooks'
import type { Day, Exercise, Settings, Workout } from '@/data/types'
import {
  bucketTotals,
  exerciseTotals,
  muscleVolumes,
  statsWindow,
  trainingTotals,
  workoutsInRange,
  type ExerciseTotals,
  type MuscleVolume,
  type StatsPeriod,
  type StatsWindow,
  type TrainingTotals,
} from '@/domain/trainingStats'
import { STATS_PERIODS } from '@/domain/trainingStats'
import { groupBalance, muscleSets, type GroupBalance, type MuscleSets } from '@/domain/volume'
import { useUiPref } from '@/state'
import { useToday } from '@/ui'

export interface StatsData {
  /** Every finished workout, newest first. Empty until `ready`. */
  workouts: Workout[]
  /** The exercise library by id. */
  index: ReadonlyMap<string, Exercise>
  /** False until the workouts and the exercise library have both loaded. */
  ready: boolean
  today: Day
  /** Day of the earliest workout. */
  firstDay: Day | undefined
  settings: Settings
}

const NO_WORKOUTS: Workout[] = []

/** Workouts, exercise library, settings and today's date, for any stats screen. */
export function useStatsData(): StatsData {
  const loaded = useWorkouts()
  const index = useExerciseMap()
  const libraryReady = useLibraryReady()
  const settings = useSettings()
  const today = useToday()
  const workouts = loaded ?? NO_WORKOUTS
  const firstDay = useMemo(
    () => workouts.reduce<Day | undefined>((min, w) => (min === undefined || w.day < min ? w.day : min), undefined),
    [workouts],
  )
  const ready = loaded !== undefined && libraryReady
  // One object for as long as nothing changed, so blocks that do not depend on the period can skip a period switch.
  return useMemo(() => ({ workouts, index, ready, today, firstDay, settings }), [workouts, index, ready, today, firstDay, settings])
}

/** The period chosen on the stats screens. Remembered, and shared by the dashboard and the muscles screen. */
export function useStatsPeriod(): [StatsPeriod, (period: StatsPeriod) => void] {
  const [stored, set] = useUiPref<StatsPeriod>('stats.period', '4w')
  return [STATS_PERIODS.includes(stored) ? stored : '4w', set]
}

export interface PeriodStats {
  window: StatsWindow
  /** Workouts inside the period, newest first. */
  current: Workout[]
  totals: TrainingTotals
  /** Totals of the period before. Absent for `all`, and when nothing was logged then. */
  previousTotals: TrainingTotals | undefined
  /** Totals per chart bucket, oldest first. They add up to `totals`. */
  buckets: TrainingTotals[]
  /** Sets per muscle with the weekly average and its standing against the target band. */
  muscles: MuscleVolume[]
  /** Sets per muscle over the whole period. */
  muscleSets: MuscleSets
  /**
   * Each muscle group's share of the period's sets, and of the period before.
   * A share, not a count: a set works several muscles, so sets per group
   * would add up to more than the sets that were done.
   */
  balance: GroupBalance[]
  previousBalance: GroupBalance[] | undefined
  /** Exercises of the period, most sets first. */
  exercises: ExerciseTotals[]
}

/** Everything the dashboard shows for one period. */
export function usePeriodStats(data: StatsData, period: StatsPeriod): PeriodStats {
  const { workouts, index, today, firstDay } = data
  return useMemo(() => {
    const window = statsWindow(period, today, firstDay)
    const current = workoutsInRange(workouts, window.range)
    const previous = window.previous ? workoutsInRange(workouts, window.previous) : []
    const sets = muscleSets(current, index)
    return {
      window,
      current,
      totals: trainingTotals(current),
      previousTotals: previous.length > 0 ? trainingTotals(previous) : undefined,
      buckets: bucketTotals(current, window.buckets),
      muscles: muscleVolumes(current, index, window.weeks),
      muscleSets: sets,
      balance: groupBalance(sets),
      previousBalance: previous.length > 0 ? groupBalance(muscleSets(previous, index)) : undefined,
      exercises: exerciseTotals(current, index),
    }
  }, [workouts, index, today, firstDay, period])
}
