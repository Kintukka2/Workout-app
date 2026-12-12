/**
 * Which numbers a set of an exercise carries, by how the exercise is tracked
 * (see the table in `@/data/types/workout`).
 */
import type { TrackingType } from '@/data/types'

/** True when a set carries a weight: a load, added load or assistance. */
export function usesWeight(tracking: TrackingType): boolean {
  return (
    tracking === 'weight_reps' ||
    tracking === 'weighted_bodyweight' ||
    tracking === 'assisted_bodyweight' ||
    tracking === 'weight_distance'
  )
}

/** True when a set counts reps. */
export function usesReps(tracking: TrackingType): boolean {
  return (
    tracking === 'weight_reps' ||
    tracking === 'bodyweight_reps' ||
    tracking === 'weighted_bodyweight' ||
    tracking === 'assisted_bodyweight' ||
    tracking === 'reps_only'
  )
}

/** True when a set is timed. */
export function usesDuration(tracking: TrackingType): boolean {
  return tracking === 'duration' || tracking === 'distance_duration'
}

/** True when a set covers a distance. */
export function usesDistance(tracking: TrackingType): boolean {
  return tracking === 'distance_duration' || tracking === 'weight_distance'
}
