import type { Sex, Timestamps, Ts } from './common'
import type { ProgressionRule } from './progression'
import type { EquipmentId } from './taxonomy'

export type WeightUnit = 'kg' | 'lb'
export type LengthUnit = 'cm' | 'in'
export type DistanceUnit = 'km' | 'mi'
export type EnergyUnit = 'kcal' | 'kJ'
export type VolumeUnit = 'ml' | 'fl_oz'

/** Display units. Storage is always SI; convert with `@/domain/units`. */
export interface UnitPrefs {
  /** Loads and body weight. */
  weight: WeightUnit
  /** Height and tape measurements. */
  length: LengthUnit
  /** Cardio and carries. */
  distance: DistanceUnit
  energy: EnergyUnit
  /** Water and other fluids. */
  volume: VolumeUnit
}

export const EXPERIENCE_LEVELS = ['beginner', 'intermediate', 'advanced'] as const
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number]

export const TRAINING_GOALS = [
  'strength',
  'hypertrophy',
  'fat_loss',
  'endurance',
  'general_health',
  'performance',
] as const
export type TrainingGoal = (typeof TRAINING_GOALS)[number]

export const TRAINING_GOAL_LABELS: Record<TrainingGoal, string> = {
  strength: 'Get stronger',
  hypertrophy: 'Build muscle',
  fat_loss: 'Lose fat',
  endurance: 'Improve endurance',
  general_health: 'Stay healthy',
  performance: 'Athletic performance',
}

export const ACTIVITY_LEVELS = ['sedentary', 'light', 'moderate', 'active', 'very_active'] as const
/** Everyday activity outside the gym plus training, used for the TDEE estimate. */
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number]

export const ACTIVITY_LEVEL_LABELS: Record<ActivityLevel, { name: string; summary: string }> = {
  sedentary: { name: 'Sedentary', summary: 'Desk job, little exercise' },
  light: { name: 'Lightly active', summary: 'Light exercise 1-3 days a week' },
  moderate: { name: 'Moderately active', summary: 'Training 3-5 days a week' },
  active: { name: 'Very active', summary: 'Hard training 6-7 days a week' },
  very_active: { name: 'Extremely active', summary: 'Physical job plus hard training' },
}

export interface Profile {
  name?: string
  sex?: Sex
  birthYear?: number
  heightCm?: number
  experience?: ExperienceLevel
  /** In priority order; the first is the main goal. */
  goals: TrainingGoal[]
  activityLevel?: ActivityLevel
  /** Sessions per week the user aims for. Drives streaks and consistency. */
  trainingDaysPerWeek: number
}

export interface RestTimerPrefs {
  /** Start the timer automatically when a set is completed. */
  autoStart: boolean
  /** Rest after a working set, seconds. Used when neither the set nor the exercise sets its own. */
  defaultSec: number
  /** Rest after a warm-up set, seconds. 0 means no timer for warm-ups. */
  warmupSec: number
  /** Size of the add / subtract buttons, seconds. */
  stepSec: number
  /** Vibrate when the timer ends. */
  vibrate: boolean
  /** Play a sound when the timer ends. */
  sound: boolean
}

export interface BarDef {
  id: string
  name: string
  weightKg: number
}

export interface PlateDef {
  weightKg: number
  /** Plates of this size owned in total; the calculator loads `count / 2` per side at most. */
  count: number
}

/**
 * Bars and plates available for the plate calculator. Weights are stored in kg
 * like everything else: a 45 lb plate is stored as 20.41 kg and shown as 45 lb.
 * `defaultEquipment('lb')` in `@/data/defaults` builds a pound inventory.
 */
export interface EquipmentPrefs {
  bars: BarDef[]
  defaultBarId: string
  plates: PlateDef[]
  /**
   * Smallest weight step per equipment type, used to round suggested weights.
   * Missing entries fall back to `defaultIncrementKg()` in `@/domain/progression`.
   */
  incrementsKg: Partial<Record<EquipmentId, number>>
}

export type E1rmFormulaId = 'epley' | 'brzycki'

/** Clock style for times of day. Pass `settings.timeFormat === '12h'` as `hour12` to `formatTime()`. */
export type TimeFormat = '24h' | '12h'

/** The single settings row (`id` is always `'settings'`). Read with `useSettings()`. */
export interface Settings extends Timestamps {
  id: 'settings'
  units: UnitPrefs
  profile: Profile
  restTimer: RestTimerPrefs
  equipment: EquipmentPrefs
  /** Master switch for vibration feedback. */
  haptics: boolean
  /** Master switch for sound effects. */
  sound: boolean
  /** 0 Sunday, 1 Monday. */
  weekStartsOn: 0 | 1
  /** Keep the screen on during a workout. */
  keepAwake: boolean
  e1rmFormula: E1rmFormulaId
  /** Rule used by routine exercises that do not set their own. */
  defaultProgression: ProgressionRule
  /** Set when the first-run flow is completed. Absent means onboarding is still due. */
  onboardedAt?: Ts
  /** Clock style for times of day. Absent means 24-hour. */
  timeFormat?: TimeFormat
  /** Offer the RPE field while logging sets. Absent means on; only `false` hides it. */
  showRpe?: boolean
  /** Reduce motion whatever the system setting says. Absent or false follows the system. */
  reducedMotion?: boolean
}

/** Patch accepted by `settingsRepo.update()`. Nested groups are merged key by key; arrays and the rule are replaced. */
export interface SettingsPatch {
  units?: Partial<UnitPrefs>
  profile?: Partial<Profile>
  restTimer?: Partial<RestTimerPrefs>
  equipment?: Partial<EquipmentPrefs>
  haptics?: boolean
  sound?: boolean
  weekStartsOn?: 0 | 1
  keepAwake?: boolean
  e1rmFormula?: E1rmFormulaId
  defaultProgression?: ProgressionRule
  onboardedAt?: Ts
  timeFormat?: TimeFormat
  showRpe?: boolean
  reducedMotion?: boolean
}
