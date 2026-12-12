/**
 * Hooks that combine stored data with domain logic, so that numbers shown on
 * more than one screen (readiness on Today and in Vitals, streak on Today and
 * in Stats) always agree.
 */
import { useMemo } from 'react'
import { addDays, toDay } from '@/domain/dates'
import { computeReadiness, type Readiness } from '@/domain/readiness'
import { muscleRecovery, type MuscleRecovery } from '@/domain/recovery'
import { consistency, weekStreak, type Consistency, type WeekStreak } from '@/domain/streaks'
import { dailyLoad, weeklyVolume, type WeekVolume } from '@/domain/volume'
import { useNow } from '@/state/useNow'
import { db } from '../db'
import { useLibrary } from '../library'
import type { Day, MuscleId } from '../types'
import { useLive } from './live'
import { useSettings } from './settings'

/** True once the exercise library is loaded, which the volume and recovery hooks need. */
export function useInsightsReady(): boolean {
  return useLibrary().ready
}

/**
 * Weekly training streak and 12-week consistency, using the user's weekly
 * target and first day of the week from settings.
 */
export function useTrainingStreak(): { streak: WeekStreak; consistency: Consistency } | undefined {
  const settings = useSettings()
  const target = settings.profile.trainingDaysPerWeek
  const weekStartsOn = settings.weekStartsOn
  const days = useLive(async () => (await db.workouts.orderBy('day').keys()) as Day[], ['streakDays'])
  return useMemo(() => {
    if (!days) return undefined
    const options = { target, weekStartsOn }
    return { streak: weekStreak(days, options), consistency: consistency(days, options) }
  }, [days, target, weekStartsOn])
}

/**
 * Freshness of every muscle right now (0 just trained, 1 fresh), from the
 * last two weeks of workouts. Recomputed when workouts change and once a
 * minute, so the numbers keep rising while the screen stays open. Pass `now`
 * to compute it for a fixed moment instead.
 */
export function useMuscleRecovery(now?: number): Record<MuscleId, MuscleRecovery> | undefined {
  const library = useLibrary()
  // Without a clock from the caller, keep our own that ticks once a minute.
  const clock = useNow(60_000, now === undefined)
  const at = now ?? clock
  const from = addDays(toDay(at), -14)
  const workouts = useLive(() => db.workouts.where('day').aboveOrEqual(from).toArray(), ['recoveryWorkouts', from])
  return useMemo(() => {
    if (!workouts || !library.ready) return undefined
    return muscleRecovery(workouts, library.byId, { now: at })
  }, [workouts, library, at])
}

/**
 * The readiness score for a day (default today) from that day's check-in, the
 * 30 days of check-ins before it and the last four weeks of training.
 * `undefined` while loading, `null` when there is nothing to base a score on.
 */
export function useReadiness(day: Day = toDay()): Readiness | null | undefined {
  const from = addDays(day, -30)
  const data = useLive(async () => {
    const [checkins, workouts] = await Promise.all([
      db.checkins.where('day').between(from, day, true, true).toArray(),
      db.workouts.where('day').between(from, day, true, false).toArray(),
    ])
    return { checkins, workouts }
  }, ['readiness', day])
  return useMemo(() => {
    if (!data) return undefined
    const checkin = data.checkins.find((c) => c.day === day)
    const readiness = computeReadiness({
      day,
      history: data.checkins,
      load: dailyLoad(data.workouts),
      ...(checkin ? { checkin } : {}),
    })
    return readiness ?? null
  }, [data, day])
}

/**
 * Volume per week for the last `weeks` weeks (default 12), oldest first, with
 * hard sets per muscle and muscle group. Weeks without training are present
 * with zeros.
 */
export function useWeeklyVolume(weeks = 12): WeekVolume[] | undefined {
  const library = useLibrary()
  const weekStartsOn = useSettings().weekStartsOn
  const end = toDay()
  const from = addDays(end, -7 * weeks)
  const workouts = useLive(() => db.workouts.where('day').aboveOrEqual(from).toArray(), ['weeklyVolume', from])
  return useMemo(() => {
    if (!workouts || !library.ready) return undefined
    return weeklyVolume(workouts, library.byId, { weekStartsOn, weeks, end })
  }, [workouts, library, weekStartsOn, weeks, end])
}
