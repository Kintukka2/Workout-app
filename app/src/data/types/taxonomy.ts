/**
 * Shared vocabulary for muscles, muscle groups, equipment and exercise tracking.
 * The exercise library, the body map and the analytics all key off these ids.
 */

export const MUSCLE_IDS = [
  'chest',
  'front_delts',
  'side_delts',
  'rear_delts',
  'biceps',
  'triceps',
  'forearms',
  'traps',
  'lats',
  'upper_back',
  'lower_back',
  'abs',
  'obliques',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'abductors',
  'calves',
  'neck',
] as const

export type MuscleId = (typeof MUSCLE_IDS)[number]

export const MUSCLE_GROUP_IDS = ['chest', 'back', 'shoulders', 'arms', 'core', 'legs'] as const

export type MuscleGroupId = (typeof MUSCLE_GROUP_IDS)[number]

export interface MuscleInfo {
  id: MuscleId
  name: string
  group: MuscleGroupId
}

export const MUSCLES: Record<MuscleId, MuscleInfo> = {
  chest: { id: 'chest', name: 'Chest', group: 'chest' },
  front_delts: { id: 'front_delts', name: 'Front delts', group: 'shoulders' },
  side_delts: { id: 'side_delts', name: 'Side delts', group: 'shoulders' },
  rear_delts: { id: 'rear_delts', name: 'Rear delts', group: 'shoulders' },
  biceps: { id: 'biceps', name: 'Biceps', group: 'arms' },
  triceps: { id: 'triceps', name: 'Triceps', group: 'arms' },
  forearms: { id: 'forearms', name: 'Forearms', group: 'arms' },
  traps: { id: 'traps', name: 'Traps', group: 'back' },
  lats: { id: 'lats', name: 'Lats', group: 'back' },
  upper_back: { id: 'upper_back', name: 'Upper back', group: 'back' },
  lower_back: { id: 'lower_back', name: 'Lower back', group: 'back' },
  abs: { id: 'abs', name: 'Abs', group: 'core' },
  obliques: { id: 'obliques', name: 'Obliques', group: 'core' },
  glutes: { id: 'glutes', name: 'Glutes', group: 'legs' },
  quads: { id: 'quads', name: 'Quads', group: 'legs' },
  hamstrings: { id: 'hamstrings', name: 'Hamstrings', group: 'legs' },
  adductors: { id: 'adductors', name: 'Adductors', group: 'legs' },
  abductors: { id: 'abductors', name: 'Abductors', group: 'legs' },
  calves: { id: 'calves', name: 'Calves', group: 'legs' },
  neck: { id: 'neck', name: 'Neck', group: 'shoulders' },
}

export const MUSCLE_GROUPS: Record<MuscleGroupId, { id: MuscleGroupId; name: string }> = {
  chest: { id: 'chest', name: 'Chest' },
  back: { id: 'back', name: 'Back' },
  shoulders: { id: 'shoulders', name: 'Shoulders' },
  arms: { id: 'arms', name: 'Arms' },
  core: { id: 'core', name: 'Core' },
  legs: { id: 'legs', name: 'Legs' },
}

export const EQUIPMENT_IDS = [
  'barbell',
  'dumbbell',
  'kettlebell',
  'machine',
  'cable',
  'smith',
  'bodyweight',
  'band',
  'ez_bar',
  'trap_bar',
  'plate',
  'medicine_ball',
  'stability_ball',
  'suspension',
  'cardio_machine',
  'other',
] as const

export type EquipmentId = (typeof EQUIPMENT_IDS)[number]

export const EQUIPMENT: Record<EquipmentId, { id: EquipmentId; name: string }> = {
  barbell: { id: 'barbell', name: 'Barbell' },
  dumbbell: { id: 'dumbbell', name: 'Dumbbell' },
  kettlebell: { id: 'kettlebell', name: 'Kettlebell' },
  machine: { id: 'machine', name: 'Machine' },
  cable: { id: 'cable', name: 'Cable' },
  smith: { id: 'smith', name: 'Smith machine' },
  bodyweight: { id: 'bodyweight', name: 'Bodyweight' },
  band: { id: 'band', name: 'Band' },
  ez_bar: { id: 'ez_bar', name: 'EZ bar' },
  trap_bar: { id: 'trap_bar', name: 'Trap bar' },
  plate: { id: 'plate', name: 'Plate' },
  medicine_ball: { id: 'medicine_ball', name: 'Medicine ball' },
  stability_ball: { id: 'stability_ball', name: 'Stability ball' },
  suspension: { id: 'suspension', name: 'Suspension trainer' },
  cardio_machine: { id: 'cardio_machine', name: 'Cardio machine' },
  other: { id: 'other', name: 'Other' },
}

/** How a set of this exercise is measured. Drives the columns of the set row. */
export const TRACKING_TYPES = [
  'weight_reps',
  'bodyweight_reps',
  'weighted_bodyweight',
  'assisted_bodyweight',
  'reps_only',
  'duration',
  'distance_duration',
  'weight_distance',
] as const

export type TrackingType = (typeof TRACKING_TYPES)[number]

export const EXERCISE_CATEGORIES = [
  'strength',
  'olympic',
  'plyometric',
  'core',
  'cardio',
  'mobility',
] as const

export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number]
