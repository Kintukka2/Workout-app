import type { Day, Timestamps, Ts } from './common'

/** Energy and macronutrients. Used both per 100 g on a food and as the total of a meal entry. */
export interface Macros {
  kcal: number
  proteinG: number
  carbsG: number
  fatG: number
  fiberG?: number
  sugarG?: number
  saturatedFatG?: number
  saltG?: number
}

export const MACRO_KEYS = ['kcal', 'proteinG', 'carbsG', 'fatG'] as const

/** A named portion, e.g. `{ label: '1 egg', grams: 55 }`. */
export interface FoodServing {
  label: string
  grams: number
}

export const FOOD_CATEGORIES = [
  'protein',
  'dairy',
  'grains',
  'fruit',
  'vegetables',
  'fats',
  'legumes',
  'snacks',
  'drinks',
  'meals',
  'supplements',
  'other',
] as const
export type FoodCategory = (typeof FOOD_CATEGORIES)[number]

/** A food in the user's database. Built-in staples and custom foods share the table. */
export interface Food extends Timestamps {
  id: string
  name: string
  brand?: string
  barcode?: string
  category?: FoodCategory
  /** Nutrients per 100 g, or per 100 ml when `liquid` is true. */
  per100: Macros
  /** Amounts are millilitres rather than grams. */
  liquid?: boolean
  /** Named portions; the first is the default. May be empty. */
  servings: FoodServing[]
  isCustom?: boolean
  favorite?: boolean
  lastUsedAt?: Ts
  useCount?: number
  archived?: boolean
}

export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const
export type MealSlot = (typeof MEAL_SLOTS)[number]

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snacks',
}

/**
 * Something eaten. `macros` is a snapshot of what the amount contained when it
 * was logged, so later edits to the food never rewrite history.
 */
export interface MealEntry extends Timestamps {
  id: string
  day: Day
  ts: Ts
  meal: MealSlot
  /** Absent for quick-add entries that only carry macros. */
  foodId?: string
  /** Snapshot of the food's name. */
  name: string
  /** Grams (or millilitres) eaten. 0 for quick-add entries. */
  amountG: number
  /** How the amount was entered, e.g. `2 x slice`. */
  servingLabel?: string
  /** Totals for the amount eaten. */
  macros: Macros
  note?: string
}

export const NUTRITION_GOALS = ['cut', 'maintain', 'lean_bulk', 'bulk', 'recomp'] as const
export type NutritionGoal = (typeof NUTRITION_GOALS)[number]

export const NUTRITION_GOAL_LABELS: Record<NutritionGoal, { name: string; summary: string }> = {
  cut: { name: 'Cut', summary: 'Lose fat, keep muscle' },
  maintain: { name: 'Maintain', summary: 'Hold weight steady' },
  lean_bulk: { name: 'Lean bulk', summary: 'Gain slowly, mostly muscle' },
  bulk: { name: 'Bulk', summary: 'Gain faster' },
  recomp: { name: 'Recomp', summary: 'Small deficit, high protein' },
}

/**
 * Daily targets. Rows form a history: the row with the latest `effectiveFrom`
 * on or before a given day is the one in force on that day.
 */
export interface NutritionTargets {
  id: string
  effectiveFrom: Day
  kcal: number
  proteinG: number
  carbsG: number
  fatG: number
  fiberG?: number
  waterMl?: number
  goal?: NutritionGoal
  /** Maintenance estimate the targets were derived from, kcal per day. */
  tdeeKcal?: number
  note?: string
  createdAt: Ts
}

export interface WaterEntry {
  id: string
  day: Day
  ts: Ts
  amountMl: number
}

export const SUPPLEMENT_TIMINGS = ['morning', 'pre_workout', 'post_workout', 'with_meal', 'evening', 'any'] as const
export type SupplementTiming = (typeof SUPPLEMENT_TIMINGS)[number]

export const SUPPLEMENT_TIMING_LABELS: Record<SupplementTiming, string> = {
  morning: 'Morning',
  pre_workout: 'Before training',
  post_workout: 'After training',
  with_meal: 'With a meal',
  evening: 'Evening',
  any: 'Any time',
}

export interface Supplement extends Timestamps {
  id: string
  name: string
  /** Amount per dose, in `doseUnit`. */
  doseAmount?: number
  /** `g`, `mg`, `mcg`, `IU`, `capsule`, ... */
  doseUnit?: string
  timing: SupplementTiming
  /** Days it is taken, 0 Sunday to 6 Saturday. Absent means every day. */
  daysOfWeek?: number[]
  active: boolean
  /** Sort position, ascending. */
  order: number
  note?: string
}

/** A dose taken. One row per dose; no row means not taken. */
export interface SupplementLog {
  id: string
  supplementId: string
  day: Day
  ts: Ts
}

/** Everything about one day of eating, as returned by `useNutritionDay()`. */
export interface NutritionDay {
  day: Day
  entries: MealEntry[]
  /** Entries and their totals per meal slot. Every slot is present. */
  meals: Record<MealSlot, { entries: MealEntry[]; totals: Macros }>
  totals: Macros
  waterMl: number
  water: WaterEntry[]
  /** Targets in force on the day, if any were ever set. */
  targets?: NutritionTargets
  /** Active supplements scheduled for the day with whether each was taken. */
  supplements: { supplement: Supplement; taken: boolean; log?: SupplementLog }[]
}
