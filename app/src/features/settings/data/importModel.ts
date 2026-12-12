/**
 * The pure parts of the import flow: what a parsed file contains, how each
 * exercise name in it is used, and how the user's mapping decisions are fed
 * back into the import plan. Nothing here touches the database.
 */
import type { ImportPlan, ImportSource, ParsedImport, ResolvedExerciseName } from '@/data/io'
import type { Exercise, Routine } from '@/data/types'

// ── What kind of file ───────────────────────────────────────────────────────

export type ImportFileKind = ImportSource | 'backup'

export const IMPORT_SOURCE_LABELS: Record<ImportFileKind, string> = {
  strong: 'Strong',
  hevy: 'Hevy',
  backup: 'SOMA backup',
}

/** True when the text is JSON by the look of it (a backup), rather than CSV. */
export function looksLikeJson(text: string): boolean {
  return /^[\s﻿]*[{[]/.test(text)
}

/**
 * Whether a Strong export says which unit its weights are in. The classic
 * layout has a bare `Weight` column and does not; the others carry a
 * `Weight Unit` column or a unit in the header (`Weight (kg)`).
 */
export function strongStatesWeightUnit(text: string): boolean {
  const header = text.replace(/^﻿/, '').split(/\r?\n/, 1)[0] ?? ''
  return /weight unit/i.test(header) || /weight\s*\((kgs?|lbs?|pounds?|kilograms?)\)/i.test(header)
}

// ── What the file contains ──────────────────────────────────────────────────

export interface ImportSummary {
  sessions: number
  /** Sets across all sessions, warm-ups included. */
  sets: number
  /** Distinct exercise names. */
  exercises: number
  /** Start of the earliest and the latest session. Absent for an empty file. */
  firstAt?: number
  lastAt?: number
  /** The heaviest set in the file, as a sanity check on the weight unit. */
  heaviest?: { name: string; weightKg: number; reps?: number }
}

export function summarizeImport(parsed: ParsedImport): ImportSummary {
  const names = new Set<string>()
  let sets = 0
  let firstAt: number | undefined
  let lastAt: number | undefined
  let heaviest: ImportSummary['heaviest']
  for (const workout of parsed.workouts) {
    if (firstAt === undefined || workout.startedAt < firstAt) firstAt = workout.startedAt
    if (lastAt === undefined || workout.startedAt > lastAt) lastAt = workout.startedAt
    for (const exercise of workout.exercises) {
      names.add(exercise.name)
      sets += exercise.sets.length
      for (const set of exercise.sets) {
        if (set.weightKg !== undefined && (!heaviest || set.weightKg > heaviest.weightKg)) {
          heaviest = { name: exercise.name, weightKg: set.weightKg }
          if (set.reps !== undefined) heaviest.reps = set.reps
        }
      }
    }
  }
  const summary: ImportSummary = { sessions: parsed.workouts.length, sets, exercises: names.size }
  if (firstAt !== undefined) summary.firstAt = firstAt
  if (lastAt !== undefined) summary.lastAt = lastAt
  if (heaviest) summary.heaviest = heaviest
  return summary
}

export interface NameUsage {
  /** The exercise name as the file has it. */
  name: string
  sets: number
  /** Sessions the name appears in. */
  sessions: number
  /** Start of the latest session it appears in. */
  lastAt: number
}

/** How much each exercise name in the file is used, by name. */
export function nameUsage(parsed: ParsedImport): Map<string, NameUsage> {
  const usage = new Map<string, NameUsage>()
  for (const workout of parsed.workouts) {
    const seen = new Set<string>()
    for (const exercise of workout.exercises) {
      let entry = usage.get(exercise.name)
      if (!entry) {
        entry = { name: exercise.name, sets: 0, sessions: 0, lastAt: workout.startedAt }
        usage.set(exercise.name, entry)
      }
      entry.sets += exercise.sets.length
      if (!seen.has(exercise.name)) {
        seen.add(exercise.name)
        entry.sessions += 1
      }
      if (workout.startedAt > entry.lastAt) entry.lastAt = workout.startedAt
    }
  }
  return usage
}

// ── Mapping decisions ───────────────────────────────────────────────────────

/** What the user decided for one exercise name: a library exercise, or a custom one of its own. */
export type NameDecision = { kind: 'library'; exerciseId: string } | { kind: 'custom' }

export type NameDecisions = ReadonlyMap<string, NameDecision>

/**
 * The `match` function for `buildImportPlan()`: the user's decision for a
 * name where there is one, otherwise the automatic match.
 *
 * A `custom` decision returns `undefined`, which makes the plan create a
 * custom exercise even where the library had a match. A decision for an
 * exercise that no longer exists falls back to the automatic match.
 */
export function decisionMatcher(
  decisions: NameDecisions,
  auto: (name: string) => Exercise | undefined,
  byId: (id: string) => Exercise | undefined,
): (name: string) => Exercise | undefined {
  return (name) => {
    const decision = decisions.get(name)
    if (!decision) return auto(name)
    if (decision.kind === 'custom') return undefined
    return byId(decision.exerciseId) ?? auto(name)
  }
}

export interface NameRow extends ResolvedExerciseName {
  sets: number
  sessions: number
  lastAt: number
  /** The user chose this resolution rather than accepting the automatic one. */
  decided: boolean
}

/**
 * The plan's exercise names with their usage, split into the ones that will
 * become custom exercises and the ones matched to the library. Each list is
 * ordered by use, most used first, so the names that matter most come first.
 */
export function nameRows(plan: ImportPlan, usage: ReadonlyMap<string, NameUsage>, decisions: NameDecisions): { custom: NameRow[]; matched: NameRow[] } {
  const rows: NameRow[] = plan.exerciseNames.map((resolved) => {
    const used = usage.get(resolved.name)
    return {
      ...resolved,
      sets: used?.sets ?? 0,
      sessions: used?.sessions ?? 0,
      lastAt: used?.lastAt ?? 0,
      decided: decisions.has(resolved.name),
    }
  })
  const byUse = (a: NameRow, b: NameRow): number => b.sets - a.sets || a.name.localeCompare(b.name)
  return {
    custom: rows.filter((row) => row.created).sort(byUse),
    matched: rows.filter((row) => !row.created).sort(byUse),
  }
}

// ── Duplicates ──────────────────────────────────────────────────────────────

/** The identity `commitImportPlan()` uses to skip a workout that is already stored. */
export function workoutKey(workout: { startedAt: number; name: string }): string {
  return `${workout.startedAt}|${workout.name}`
}

/** Splits the plan's workouts into the ones that would be written and the ones already stored. */
export function splitDuplicates<T extends { startedAt: number; name: string }>(
  workouts: readonly T[],
  existingKeys: ReadonlySet<string>,
): { fresh: T[]; duplicates: T[] } {
  const fresh: T[] = []
  const duplicates: T[] = []
  for (const workout of workouts) (existingKeys.has(workoutKey(workout)) ? duplicates : fresh).push(workout)
  return { fresh, duplicates }
}

// ── Routines offered after an import ────────────────────────────────────────

/**
 * The routines worth offering once the workouts are in: the plan's inferred
 * routines (one per workout name, from its most recent session), minus any
 * whose name is taken and any that refer to a custom exercise the import did
 * not create (its only sessions were duplicates).
 */
export function offerableRoutines(
  plan: Pick<ImportPlan, 'routines' | 'customExercises'>,
  options: { createdExerciseIds: ReadonlySet<string>; existingRoutineNames: readonly string[] },
): Routine[] {
  const taken = new Set(options.existingRoutineNames.map((name) => name.trim().toLowerCase()))
  const planned = new Set(plan.customExercises.map((exercise) => exercise.id))
  return plan.routines.filter((routine) => {
    if (taken.has(routine.name.trim().toLowerCase())) return false
    return routine.exercises.every((entry) => !planned.has(entry.exerciseId) || options.createdExerciseIds.has(entry.exerciseId))
  })
}

// ── Remembered mappings ─────────────────────────────────────────────────────

/**
 * Names the user has mapped to a library exercise in an earlier import, by
 * normalised name. Kept so that a newer export of the same log can be added
 * later without deciding every name again, and without its new sessions
 * landing on a different exercise than the old ones.
 */
export type RememberedNames = Readonly<Record<string, string>>

const nameKey = (name: string): string => name.trim().toLowerCase()

/** The decisions to start a preview with: every remembered mapping whose exercise still exists. */
export function rememberedDecisions(names: Iterable<string>, remembered: RememberedNames, exists: (exerciseId: string) => boolean): Map<string, NameDecision> {
  const decisions = new Map<string, NameDecision>()
  for (const name of names) {
    const exerciseId = remembered[nameKey(name)]
    if (exerciseId !== undefined && exists(exerciseId)) decisions.set(name, { kind: 'library', exerciseId })
  }
  return decisions
}

/**
 * The remembered mappings after an import: every name of the file that was
 * mapped to a library exercise is remembered, and every name of the file
 * that was not (left automatic, or made custom) is forgotten. Names the file
 * does not contain are left alone.
 */
export function updateRemembered(remembered: RememberedNames, names: Iterable<string>, decisions: NameDecisions): Record<string, string> {
  const next: Record<string, string> = { ...remembered }
  for (const name of names) {
    const decision = decisions.get(name)
    if (decision?.kind === 'library') next[nameKey(name)] = decision.exerciseId
    else delete next[nameKey(name)]
  }
  return next
}
