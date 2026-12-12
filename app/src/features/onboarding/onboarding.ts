/**
 * The first-run flow in data: its steps, the answers it collects, how they
 * map onto settings, and which built-in program fits them. Pure, so it can be
 * unit tested; the screen in this folder does the reading and writing.
 */
import type { ProgramTemplate } from '@/data/library/programs'
import type {
  EquipmentId,
  EquipmentPrefs,
  ExperienceLevel,
  PlateDef,
  Settings,
  SettingsPatch,
  Sex,
  TrainingGoal,
  UnitPrefs,
} from '@/data/types'
import { defaultIncrementKg } from '@/domain/progression'
import { cmToFeetInches, cmToIn, inToCm, kgToLb, lbToKg, round } from '@/domain/units'

// ── Steps ──────────────────────────────────────────────────────────────────

export const STEPS = ['welcome', 'profile', 'level', 'schedule', 'data', 'start'] as const
export type StepId = (typeof STEPS)[number]

/** The steps that ask something, in order. The welcome screen is not counted. */
export const FORM_STEPS: readonly StepId[] = STEPS.slice(1)

export function isStep(value: string | null | undefined): value is StepId {
  return (STEPS as readonly string[]).includes(value ?? '')
}

export const nextStep = (step: StepId): StepId | undefined => STEPS[STEPS.indexOf(step) + 1]
export const previousStep = (step: StepId): StepId | undefined => STEPS[STEPS.indexOf(step) - 1]

/** Where a step lives. The welcome screen is the bare route. */
export const stepPath = (step: StepId): string => (step === 'welcome' ? '/onboarding' : `/onboarding?step=${step}`)

// ── Answers ────────────────────────────────────────────────────────────────

export type UnitSystem = 'metric' | 'imperial'

/** What the starting-point step chose: a built-in program, nothing, or the program already running. */
export type StartChoice = { kind: 'template'; templateId: string } | { kind: 'empty' } | { kind: 'keep' }

export interface Draft {
  units: UnitSystem
  sex?: Sex
  birthYear?: number
  heightCm?: number
  weightKg?: number
  experience?: ExperienceLevel
  /** In the order they were picked: the first is the main goal. */
  goals: TrainingGoal[]
  daysPerWeek: number
  barId: string
  /** Plate sizes the owner does not have, as kg weights. */
  missingPlatesKg: number[]
  /** Workout history and body scans to import after setup. */
  importHistory: boolean
  importScans: boolean
  start?: StartChoice
}

export const MAX_GOALS = 3
export const DAYS_RANGE = { min: 1, max: 7 } as const

/** Where the flow starts from: what settings already hold, so a second run shows the current answers. */
export function draftFromSettings(settings: Settings, latestWeightKg?: number | null): Draft {
  const { profile, units, equipment } = settings
  const draft: Draft = {
    units: units.weight === 'lb' ? 'imperial' : 'metric',
    goals: profile.goals.slice(0, MAX_GOALS),
    daysPerWeek: clampDays(profile.trainingDaysPerWeek),
    barId: equipment.bars.some((bar) => bar.id === equipment.defaultBarId) ? equipment.defaultBarId : (equipment.bars[0]?.id ?? ''),
    missingPlatesKg: equipment.plates.filter((plate) => plate.count < 2).map((plate) => plate.weightKg),
    importHistory: false,
    importScans: false,
  }
  if (profile.sex) draft.sex = profile.sex
  if (profile.birthYear !== undefined) draft.birthYear = profile.birthYear
  if (profile.heightCm !== undefined) draft.heightCm = profile.heightCm
  if (profile.experience) draft.experience = profile.experience
  if (latestWeightKg != null && latestWeightKg > 0) draft.weightKg = latestWeightKg
  return draft
}

export function clampDays(days: number): number {
  return Math.min(DAYS_RANGE.max, Math.max(DAYS_RANGE.min, Math.round(Number.isFinite(days) ? days : 3)))
}

/** Pick or drop a goal. The order of picking is kept; a fourth pick is ignored. */
export function toggleGoal(goals: readonly TrainingGoal[], goal: TrainingGoal): TrainingGoal[] {
  if (goals.includes(goal)) return goals.filter((g) => g !== goal)
  return goals.length >= MAX_GOALS ? [...goals] : [...goals, goal]
}

// ── Profile fields ─────────────────────────────────────────────────────────

export const BIRTH_YEAR_MIN = 1900
/** Youngest age the flow accepts. */
const MIN_AGE = 10

/**
 * A typed birth year as a four-digit year, or `undefined` when it cannot be
 * one. Two digits are read as the most recent year that makes the owner at
 * least ten: in 2026, `95` is 1995 and `08` is 2008.
 */
export function normalizeBirthYear(input: number | null | undefined, thisYear: number): number | undefined {
  if (input == null || !Number.isFinite(input)) return undefined
  let year = Math.round(input)
  if (year >= 0 && year < 100) {
    const recent = Math.floor(thisYear / 100) * 100 + year
    year = recent <= thisYear - MIN_AGE ? recent : recent - 100
  }
  return year >= BIRTH_YEAR_MIN && year <= thisYear - MIN_AGE ? year : undefined
}

export const HEIGHT_CM = { min: 100, max: 250 } as const
export const WEIGHT_KG = { min: 25, max: 350 } as const

/** A typed height in the unit system's unit (cm or inches) as centimetres, or `undefined` when implausible. */
export function heightFromInput(input: number | null | undefined, units: UnitSystem): number | undefined {
  if (input == null || !Number.isFinite(input) || input <= 0) return undefined
  const cm = units === 'imperial' ? inToCm(input) : input
  return cm >= HEIGHT_CM.min && cm <= HEIGHT_CM.max ? round(cm, 1) : undefined
}

/** A stored height as the number the keypad shows: whole centimetres or whole inches. */
export function heightToInput(heightCm: number | undefined, units: UnitSystem): number | null {
  if (heightCm === undefined) return null
  return Math.round(units === 'imperial' ? cmToIn(heightCm) : heightCm)
}

/** `5 ft 10 in` for a number of inches, as a hint under the keypad. */
export function feetInchesText(inches: number | null): string {
  if (inches == null || !(inches > 0)) return 'Total inches: 5 ft 10 in is 70'
  const { feet, inches: rest } = cmToFeetInches(inToCm(inches))
  return `${feet} ft ${rest} in`
}

/** A typed body weight in the unit system's unit as kilograms, or `undefined` when implausible. */
export function weightFromInput(input: number | null | undefined, units: UnitSystem): number | undefined {
  if (input == null || !Number.isFinite(input) || input <= 0) return undefined
  const kg = units === 'imperial' ? lbToKg(input) : input
  return kg >= WEIGHT_KG.min && kg <= WEIGHT_KG.max ? round(kg, 2) : undefined
}

export function weightToInput(weightKg: number | undefined, units: UnitSystem): number | null {
  if (weightKg === undefined) return null
  return round(units === 'imperial' ? kgToLb(weightKg) : weightKg, 1)
}

// ── Settings patches ───────────────────────────────────────────────────────

/** The display units a unit system stands for. Energy stays as it is. */
export function unitsFor(system: UnitSystem): Pick<UnitPrefs, 'weight' | 'length' | 'distance' | 'volume'> {
  return system === 'imperial'
    ? { weight: 'lb', length: 'in', distance: 'mi', volume: 'fl_oz' }
    : { weight: 'kg', length: 'cm', distance: 'km', volume: 'ml' }
}

/**
 * Profile answers as a settings patch. An answer that was left out, or taken
 * back on a second run, is written as `undefined`, which clears what was stored.
 */
export function profilePatch(draft: Draft): SettingsPatch {
  const { length, distance, volume } = unitsFor(draft.units)
  // The weight unit is switched with `settingsRepo.setWeightUnit()`, which also swaps an untouched plate set.
  return {
    units: { length, distance, volume },
    profile: { sex: draft.sex, birthYear: draft.birthYear, heightCm: draft.heightCm },
  }
}

export function levelPatch(draft: Draft): SettingsPatch {
  const profile: NonNullable<SettingsPatch['profile']> = { goals: [...draft.goals] }
  if (draft.experience) profile.experience = draft.experience
  return { profile }
}

/** Bar-loaded equipment whose smallest step follows the smallest plates owned. */
const PLATE_LOADED: readonly EquipmentId[] = ['barbell', 'ez_bar', 'trap_bar', 'smith']

/** The plates with the missing sizes set to none. Sizes stay listed so they can be switched back on in settings. */
export function platesWithout(plates: readonly PlateDef[], defaults: readonly PlateDef[], missingKg: readonly number[]): PlateDef[] {
  const missing = (weightKg: number): boolean => missingKg.some((kg) => Math.abs(kg - weightKg) < 0.005)
  return plates.map((plate) => {
    if (missing(plate.weightKg)) return { ...plate, count: 0 }
    if (plate.count >= 2) return plate
    // Switched back on: restore the usual number of that size.
    const usual = defaults.find((d) => Math.abs(d.weightKg - plate.weightKg) < 0.005)?.count ?? 4
    return { ...plate, count: usual }
  })
}

/**
 * The smallest jump a bar can make with the plates owned: a pair of the
 * smallest size. `undefined` when no pair is owned.
 */
export function smallestJumpKg(plates: readonly PlateDef[]): number | undefined {
  const owned = plates.filter((plate) => plate.count >= 2 && plate.weightKg > 0).map((plate) => plate.weightKg)
  return owned.length > 0 ? round(Math.min(...owned) * 2, 3) : undefined
}

/**
 * Schedule and equipment answers as a settings patch: the weekly goal, the
 * default bar, the plates owned, and the smallest step for bar-loaded lifts.
 * The step is only stored when it is larger than the default, so the
 * progression engine never suggests a weight the plates cannot make.
 */
export function schedulePatch(draft: Draft, equipment: EquipmentPrefs, defaults: EquipmentPrefs): SettingsPatch {
  const plates = platesWithout(equipment.plates, defaults.plates, draft.missingPlatesKg)
  const jump = smallestJumpKg(plates)
  const incrementsKg = { ...equipment.incrementsKg }
  for (const kind of PLATE_LOADED) {
    const usual = defaultIncrementKg(kind, draft.units === 'imperial' ? 'lb' : 'kg')
    if (jump !== undefined && jump > usual + 0.005) incrementsKg[kind] = jump
    else delete incrementsKg[kind]
  }
  const patch: SettingsPatch = {
    profile: { trainingDaysPerWeek: clampDays(draft.daysPerWeek) },
    equipment: { plates, incrementsKg },
  }
  if (equipment.bars.some((bar) => bar.id === draft.barId)) (patch.equipment as Partial<EquipmentPrefs>).defaultBarId = draft.barId
  return patch
}

// ── Starting point ─────────────────────────────────────────────────────────

const LEVEL_RANK: Record<ExperienceLevel, number> = { beginner: 0, intermediate: 1, advanced: 2 }

/** How well a program built for one goal serves another, 0-20. */
const GOAL_FIT: Record<TrainingGoal, Partial<Record<TrainingGoal, number>>> = {
  strength: { strength: 20, hypertrophy: 8, general_health: 6 },
  hypertrophy: { hypertrophy: 20, strength: 8, general_health: 6 },
  fat_loss: { general_health: 14, hypertrophy: 14, strength: 10 },
  endurance: { general_health: 16, hypertrophy: 6, strength: 6 },
  general_health: { general_health: 20, hypertrophy: 8, strength: 8 },
  performance: { strength: 16, hypertrophy: 10, general_health: 8 },
}

/** The second and third goals count for less than the main one. */
const GOAL_WEIGHT = [1, 0.4, 0.2]

export interface ProgramMatch {
  template: ProgramTemplate
  /** Higher fits better. */
  score: number
  /** The best fit of the list. */
  recommended: boolean
  /** One line on how it fits the days asked for. */
  fit: string
}

export interface ProgramAnswers {
  daysPerWeek: number
  experience?: ExperienceLevel
  goals: readonly TrainingGoal[]
}

/** How a program fits the answers. See `rankPrograms()` for the rules. */
export function scoreProgram(template: ProgramTemplate, answers: ProgramAnswers): number {
  const extraDays = template.daysPerWeek - answers.daysPerWeek
  const days = extraDays === 0 ? 40 : extraDays < 0 ? 40 + 8 * extraDays : 10 - 15 * extraDays
  const gap = Math.abs(LEVEL_RANK[template.level] - LEVEL_RANK[answers.experience ?? 'beginner'])
  const level = gap === 0 ? 25 : gap === 1 ? 10 : -10
  const goal = answers.goals.reduce((sum, wanted, i) => sum + (GOAL_FIT[wanted][template.goal] ?? 0) * (GOAL_WEIGHT[i] ?? 0), 0)
  return days + level + goal
}

function fitLine(template: ProgramTemplate, daysPerWeek: number): string {
  const extra = template.daysPerWeek - daysPerWeek
  if (extra === 0) return `Fits your ${daysPerWeek} ${daysPerWeek === 1 ? 'day' : 'days'} a week.`
  if (extra < 0) return `Leaves ${-extra} of your ${daysPerWeek} days free.`
  return `Asks for ${extra} more ${extra === 1 ? 'day' : 'days'} a week than you planned.`
}

/**
 * The built-in programs ordered by how well they fit, best first.
 *
 * - Days decide most: the same number is ideal, fewer is fine, and a program
 *   that needs more days than the owner has is pushed down hard, because it
 *   cannot be followed.
 * - Then experience: the program's level against the owner's (a beginner when
 *   not said).
 * - Then goals: how well the program's goal serves each goal picked, the main
 *   goal counting most.
 *
 * Ties keep the catalogue order. The first is marked `recommended`.
 */
export function rankPrograms(templates: readonly ProgramTemplate[], answers: ProgramAnswers): ProgramMatch[] {
  return templates
    .map((template, order) => ({ template, order, score: scoreProgram(template, answers) }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ template, score }, i) => ({ template, score, recommended: i === 0, fit: fitLine(template, answers.daysPerWeek) }))
}

/**
 * The starting point a draft arrives at before the owner has chosen one: the
 * program already running if there is one, nothing when history is about to
 * be imported (it brings its own routines), otherwise the best-fitting program.
 */
export function defaultStart(draft: Draft, templates: readonly ProgramTemplate[], hasProgram: boolean): StartChoice {
  if (draft.start) return draft.start
  if (hasProgram) return { kind: 'keep' }
  if (draft.importHistory) return { kind: 'empty' }
  const best = rankPrograms(templates, {
    daysPerWeek: draft.daysPerWeek,
    goals: draft.goals,
    ...(draft.experience ? { experience: draft.experience } : {}),
  })[0]
  return best ? { kind: 'template', templateId: best.template.id } : { kind: 'empty' }
}
