/**
 * Progression rules: how the next session's targets are derived from the last
 * ones. The engine lives in `@/domain/progression`; these are the user-editable
 * settings it reads. A rule can be set per routine exercise and falls back to
 * `settings.defaultProgression`.
 */

/**
 * Double progression (the default). Work inside a rep range; add a rep at a
 * time until every working set reaches the top of the range, then add weight
 * and start again from the bottom.
 */
export interface DoubleProgressionRule {
  kind: 'double'
  /** Weight added once the top of the range is reached. Defaults to the equipment's smallest step. */
  incrementKg?: number
  /** Sessions in a row below the bottom of the range before the weight is reduced. Default 2. */
  missesBeforeReduce?: number
  /** Size of that reduction as a fraction of the weight. Default 0.05. */
  reducePct?: number
}

/** Linear progression. Add a fixed amount every session the target reps are met. */
export interface LinearProgressionRule {
  kind: 'linear'
  /** Weight added after a successful session. Defaults to the equipment's smallest step. */
  incrementKg?: number
  /** Failed sessions in a row at the same weight before a deload. Default 3. */
  failuresBeforeDeload?: number
  /** Deload size as a fraction of the weight. Default 0.1. */
  deloadPct?: number
}

/** Autoregulated. Pick the weight that should land the target reps at the target RPE. */
export interface RpeProgressionRule {
  kind: 'rpe'
  /** RPE to aim for on working sets, 6-10. */
  targetRpe: number
  /** Largest change from the last weight in one step, as a fraction. Default 0.1. */
  maxStepPct?: number
}

/** Bodyweight work. Add reps (or seconds); at the top of the range add load or a set. */
export interface BodyweightProgressionRule {
  kind: 'bodyweight'
  /** What happens once every set reaches the top of the range. Default `hold`. */
  atTop?: 'add_load' | 'add_set' | 'hold'
  /** External load added when `atTop` is `add_load`. Default 2.5. */
  loadStepKg?: number
  /** Upper limit on working sets when `atTop` is `add_set`. Default 5. */
  maxSets?: number
}

/** No automatic progression: repeat the template as written. */
export interface NoProgressionRule {
  kind: 'none'
}

export type ProgressionRule =
  | DoubleProgressionRule
  | LinearProgressionRule
  | RpeProgressionRule
  | BodyweightProgressionRule
  | NoProgressionRule

export type ProgressionKind = ProgressionRule['kind']

export const PROGRESSION_KINDS = ['double', 'linear', 'rpe', 'bodyweight', 'none'] as const satisfies readonly ProgressionKind[]

export const PROGRESSION_LABELS: Record<ProgressionKind, { name: string; summary: string }> = {
  double: {
    name: 'Double progression',
    summary: 'Add reps until every set reaches the top of the range, then add weight.',
  },
  linear: {
    name: 'Linear',
    summary: 'Add a fixed amount of weight every session the target reps are met.',
  },
  rpe: {
    name: 'RPE target',
    summary: 'Adjust the weight so working sets land on a target effort.',
  },
  bodyweight: {
    name: 'Bodyweight',
    summary: 'Add reps or seconds; add load or a set at the top of the range.',
  },
  none: {
    name: 'Off',
    summary: 'Repeat the template as written.',
  },
}
