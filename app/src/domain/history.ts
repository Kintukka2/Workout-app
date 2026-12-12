/**
 * Per-exercise history: one entry per past workout that contained the
 * exercise, with that session's sets and summary numbers.
 */
import type { ExerciseHistoryEntry, TrackingType, Workout, WorkoutSet } from '@/data/types'
import type { PerformancePoint } from './plateau'
import type { PastSession } from './progression'
import { exerciseVolume } from './volume'

/**
 * The entry for one workout, or `undefined` if the exercise has no completed
 * set in it. If the exercise appears more than once in the workout its sets
 * are joined in order.
 */
export function historyEntry(
  workout: Pick<Workout, 'id' | 'name' | 'startedAt' | 'day' | 'exercises' | 'deload'>,
  exerciseId: string,
  tracking: TrackingType = 'weight_reps',
): ExerciseHistoryEntry | undefined {
  const sets: WorkoutSet[] = []
  const notes: string[] = []
  for (const entry of workout.exercises) {
    if (entry.exerciseId !== exerciseId) continue
    for (const set of entry.sets) if (set.done) sets.push(set)
    if (entry.note) notes.push(entry.note)
  }
  if (sets.length === 0) return undefined
  const volume = exerciseVolume(sets, tracking)
  const out: ExerciseHistoryEntry = {
    workoutId: workout.id,
    workoutName: workout.name,
    startedAt: workout.startedAt,
    day: workout.day,
    sets,
    topWeightKg: volume.topWeightKg,
    bestE1rmKg: volume.bestE1rmKg,
    volumeKg: volume.volumeKg,
    reps: volume.reps,
  }
  if (notes.length > 0) out.note = notes.join('\n')
  if (workout.deload) out.deload = true
  return out
}

/**
 * History of an exercise across workouts, newest first.
 *
 * @param before only sessions that started before this instant
 */
export function exerciseHistory(
  workouts: readonly Pick<Workout, 'id' | 'name' | 'startedAt' | 'day' | 'exercises' | 'deload'>[],
  exerciseId: string,
  options: { tracking?: TrackingType; limit?: number; before?: number } = {},
): ExerciseHistoryEntry[] {
  const out: ExerciseHistoryEntry[] = []
  const sorted = [...workouts].sort((a, b) => b.startedAt - a.startedAt)
  for (const workout of sorted) {
    if (options.before !== undefined && workout.startedAt >= options.before) continue
    const entry = historyEntry(workout, exerciseId, options.tracking)
    if (!entry) continue
    out.push(entry)
    if (options.limit !== undefined && out.length >= options.limit) break
  }
  return out
}

/** History entries as input for the progression engine (same order: newest first). */
export function toPastSessions(history: readonly ExerciseHistoryEntry[]): PastSession[] {
  return history.map((entry) => ({
    ts: entry.startedAt,
    sets: entry.sets,
    ...(entry.deload ? { deload: true } : {}),
  }))
}

/**
 * History entries as a series for charts and plateau detection: one point per
 * session, oldest first. Sessions where the measure is 0 are left out, and so
 * are deload sessions (which would read as a dip) unless `includeDeloads` is
 * set.
 */
export function toPerformancePoints(
  history: readonly ExerciseHistoryEntry[],
  measure: 'bestE1rmKg' | 'topWeightKg' | 'volumeKg' | 'reps' = 'bestE1rmKg',
  options: { includeDeloads?: boolean } = {},
): PerformancePoint[] {
  return history
    .filter((entry) => entry[measure] > 0 && (options.includeDeloads || !entry.deload))
    .map((entry) => ({ ts: entry.startedAt, value: entry[measure] }))
    .sort((a, b) => a.ts - b.ts)
}
