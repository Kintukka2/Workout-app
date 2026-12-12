/**
 * Words for exercises: the one-line description under a name, the labels of
 * the tracking types and the order equipment is offered in.
 */
import { EQUIPMENT, MUSCLES } from '@/data/types'
import type { EquipmentId, Exercise, ExerciseCategory, TrackingType } from '@/data/types'

/** `Chest · Barbell`: primary muscles, then equipment. */
export function exerciseSubtitle(exercise: Pick<Exercise, 'primary' | 'equipment'>): string {
  const muscles = exercise.primary.map((muscle) => MUSCLES[muscle].name).join(', ')
  const equipment = EQUIPMENT[exercise.equipment].name
  return muscles ? `${muscles} · ${equipment}` : equipment
}

/** Equipment in the order a gym-goer reaches for it, most common first. */
export const EQUIPMENT_ORDER: readonly EquipmentId[] = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'bodyweight',
  'kettlebell',
  'smith',
  'ez_bar',
  'band',
  'trap_bar',
  'plate',
  'suspension',
  'stability_ball',
  'medicine_ball',
  'cardio_machine',
  'other',
]

export const TRACKING_LABELS: Record<TrackingType, { name: string; summary: string }> = {
  weight_reps: { name: 'Weight and reps', summary: 'Barbell, dumbbell, machine and cable lifts' },
  bodyweight_reps: { name: 'Bodyweight reps', summary: 'Reps only; body weight is the load' },
  weighted_bodyweight: { name: 'Weighted bodyweight', summary: 'Reps, with optional added load' },
  assisted_bodyweight: { name: 'Assisted bodyweight', summary: 'Reps, with the assistance used' },
  reps_only: { name: 'Reps only', summary: 'Band work and drills' },
  duration: { name: 'Duration', summary: 'Holds and stretches, timed' },
  distance_duration: { name: 'Distance and time', summary: 'Cardio' },
  weight_distance: { name: 'Weight and distance', summary: 'Carries and sleds' },
}

export const CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  strength: 'Strength',
  olympic: 'Olympic',
  plyometric: 'Plyometric',
  core: 'Core',
  cardio: 'Cardio',
  mobility: 'Mobility',
}

/** True when a set of this exercise carries a weight. */
export function usesWeight(tracking: TrackingType): boolean {
  return (
    tracking === 'weight_reps' ||
    tracking === 'weighted_bodyweight' ||
    tracking === 'assisted_bodyweight' ||
    tracking === 'weight_distance'
  )
}

/** True when a set of this exercise counts reps. */
export function usesReps(tracking: TrackingType): boolean {
  return (
    tracking === 'weight_reps' ||
    tracking === 'bodyweight_reps' ||
    tracking === 'weighted_bodyweight' ||
    tracking === 'assisted_bodyweight' ||
    tracking === 'reps_only'
  )
}

/** True when a set of this exercise is timed. */
export function usesDuration(tracking: TrackingType): boolean {
  return tracking === 'duration' || tracking === 'distance_duration'
}

/** True when a set of this exercise covers a distance. */
export function usesDistance(tracking: TrackingType): boolean {
  return tracking === 'distance_duration' || tracking === 'weight_distance'
}
