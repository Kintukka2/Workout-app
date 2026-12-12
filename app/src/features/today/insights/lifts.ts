/**
 * Which exercises count as the owner's main lifts, and their estimated-1RM
 * series. Pure: it works on workouts that were already read.
 */
import type { Exercise, Workout } from '@/data/types'
import { exerciseHistory, toPerformancePoints } from '@/domain/history'
import { STANDARD_LIFT_LABELS, standardLiftFor, type StandardLift } from '@/domain/standards'
import type { LiftSeries } from './rules'

type LiftWorkout = Pick<Workout, 'id' | 'name' | 'startedAt' | 'day' | 'exercises' | 'deload'>

/** `Incline Bench Press (Dumbbell)` reads better in a sentence as `Incline bench press`. */
export function sentenceName(name: string): string {
  const base = name.replace(/\s*\([^)]*\)\s*$/, '').trim() || name
  return base.charAt(0).toUpperCase() + base.slice(1).toLowerCase()
}

/** The name a lift goes by in a sentence: the standard lift's label when it is one, else the exercise's own. */
export function liftName(exercise: Pick<Exercise, 'name'> & Partial<Pick<Exercise, 'aliases' | 'equipment'>>): string {
  const lift = standardLiftFor(exercise)
  return lift ? STANDARD_LIFT_LABELS[lift] : sentenceName(exercise.name)
}

/** Main lifts to follow when the standard barbell lifts do not fill the list. */
const MIN_LIFTS = 3

/**
 * The main lifts found in a set of workouts, most trained first.
 *
 * A main lift is, in this order:
 * 1. the plain barbell squat, bench press, deadlift, overhead press and row
 *    (`standardLiftFor`), one exercise per lift, the most trained winning;
 * 2. if those give fewer than three, the most trained compound exercises
 *    logged with weight and reps.
 *
 * An exercise needs two sessions to be listed. Each lift comes with its best
 * estimated 1RM per session, oldest first, deload sessions left out.
 */
export function mainLifts(
  workouts: readonly LiftWorkout[],
  index: ReadonlyMap<string, Exercise>,
  limit = 5,
): LiftSeries[] {
  const sessions = new Map<string, number>()
  for (const workout of workouts) {
    if (workout.deload) continue
    const seen = new Set<string>()
    for (const entry of workout.exercises) {
      if (seen.has(entry.exerciseId) || !entry.sets.some((set) => set.done && set.type !== 'warmup')) continue
      seen.add(entry.exerciseId)
      sessions.set(entry.exerciseId, (sessions.get(entry.exerciseId) ?? 0) + 1)
    }
  }

  const candidates = [...sessions.entries()]
    .map(([id, count]) => ({ exercise: index.get(id), count }))
    .filter((row): row is { exercise: Exercise; count: number } => row.exercise?.tracking === 'weight_reps' && row.count >= 2)
    .sort((a, b) => b.count - a.count || a.exercise.name.localeCompare(b.exercise.name))

  const chosen: { exercise: Exercise; count: number; name: string }[] = []
  const taken = new Set<StandardLift>()
  for (const row of candidates) {
    const lift = standardLiftFor(row.exercise)
    if (!lift || taken.has(lift)) continue
    taken.add(lift)
    chosen.push({ ...row, name: STANDARD_LIFT_LABELS[lift] })
  }
  if (chosen.length < MIN_LIFTS) {
    for (const row of candidates) {
      if (chosen.length >= MIN_LIFTS) break
      if (row.exercise.mechanics !== 'compound' || chosen.some((c) => c.exercise.id === row.exercise.id)) continue
      chosen.push({ ...row, name: sentenceName(row.exercise.name) })
    }
  }

  return chosen
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map(({ exercise, name }) => ({
      exerciseId: exercise.id,
      name,
      points: toPerformancePoints(exerciseHistory(workouts, exercise.id, { tracking: exercise.tracking })),
    }))
}
