/**
 * Editing a routine: the draft the editor holds and the small, pure changes
 * that are made to it. Nothing here touches storage.
 */
import { buildRoutineExercise, buildSetTemplate, defaultSetTargets } from '@/data/builders'
import type { Exercise, ExerciseMeta, ProgressionRule, Routine, RoutineExercise, SetTemplate } from '@/data/types'
import { estimateRoutineDuration, planRoutineDurationSec, type RoutineDurationPrefs } from '@/domain/routineDuration'

export interface RoutineDraft {
  name: string
  folderId: string | null
  note: string
  exercises: RoutineExercise[]
}

export function draftOf(routine: Pick<Routine, 'name' | 'folderId' | 'note' | 'exercises'>): RoutineDraft {
  return { name: routine.name, folderId: routine.folderId ?? null, note: routine.note ?? '', exercises: routine.exercises }
}

export function emptyDraft(folderId: string | null = null): RoutineDraft {
  return { name: '', folderId, note: '', exercises: [] }
}

/** True when two drafts would save the same routine. */
export function sameDraft(a: RoutineDraft, b: RoutineDraft): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/**
 * How long the routine in the editor is likely to take, in seconds.
 *
 * A new routine goes by its plan. One that has been done goes by what its
 * workouts took, scaled by how much the edit has lengthened or shortened the
 * plan: unchanged, it reads exactly as on the routine's own screen, and a set
 * more moves it by that set's share.
 *
 * @param saved the exercises of the routine as stored; `undefined` for a new routine
 * @param pastDurationsSec how long its recent workouts took, newest first (`routineSessionDurations()`)
 */
export function draftDurationSec(
  draft: readonly RoutineExercise[],
  saved: readonly RoutineExercise[] | undefined,
  prefs: RoutineDurationPrefs,
  pastDurationsSec: readonly number[] = [],
): number {
  const plan = planRoutineDurationSec(draft, prefs)
  if (!saved) return plan
  const usual = estimateRoutineDuration(saved, prefs, pastDurationsSec)
  const savedPlan = planRoutineDurationSec(saved, prefs)
  if (usual.basis !== 'history' || !(savedPlan > 0)) return plan
  return Math.round(usual.seconds * (plan / savedPlan))
}

const isWarmup = (set: Pick<SetTemplate, 'type'>): boolean => set.type === 'warmup'

/**
 * A new routine entry for an exercise picked from the library: default sets
 * for the kind of exercise, plus the user's own defaults for it (usual rest,
 * weight step) where they have set any.
 *
 * @param defaultRule the settings' default progression rule, which the weight step is added to
 */
export function entryFor(
  exercise: Exercise,
  meta: Pick<ExerciseMeta, 'restSec' | 'incrementKg'> | undefined,
  defaultRule: ProgressionRule,
): RoutineExercise {
  const entry = buildRoutineExercise(exercise, meta?.restSec !== undefined ? { restSec: meta.restSec } : {})
  if (meta?.incrementKg !== undefined && (defaultRule.kind === 'double' || defaultRule.kind === 'linear')) {
    entry.progression = { ...defaultRule, incrementKg: meta.incrementKg }
  }
  return entry
}

/** The targets of a set, without its identity: what "the same set" means. */
function targetsOf(set: SetTemplate): Omit<SetTemplate, 'id'> {
  const { id: _id, ...targets } = set
  return targets
}

/** True when every working set asks for the same thing. */
export function workingSetsUniform(sets: readonly SetTemplate[]): boolean {
  const working = sets.filter((set) => !isWarmup(set))
  const first = working[0]
  if (!first) return true
  const reference = JSON.stringify(targetsOf(first))
  return working.every((set) => JSON.stringify(targetsOf(set)) === reference)
}

/**
 * Change how many working sets an entry has. New sets copy the last working
 * set (or the defaults for the exercise when there is none); sets are removed
 * from the end. Warm-ups stay first.
 */
export function withWorkingSetCount(
  sets: readonly SetTemplate[],
  count: number,
  exercise: Pick<Exercise, 'tracking' | 'mechanics'> | undefined,
): SetTemplate[] {
  const warmups = sets.filter(isWarmup)
  const working = sets.filter((set) => !isWarmup(set))
  const target = Math.max(0, Math.round(count))
  if (target <= working.length) return [...warmups, ...working.slice(0, target)]
  const last = working[working.length - 1]
  const template = last ? targetsOf(last) : { type: 'normal' as const, ...(exercise ? defaultSetTargets(exercise) : {}) }
  const added = Array.from({ length: target - working.length }, () => buildSetTemplate(template))
  return [...warmups, ...working, ...added]
}

/** Change how many warm-up sets an entry starts with. New ones have no targets: the engine ramps them up to the working weight. */
export function withWarmupCount(sets: readonly SetTemplate[], count: number): SetTemplate[] {
  const warmups = sets.filter(isWarmup)
  const working = sets.filter((set) => !isWarmup(set))
  const target = Math.max(0, Math.round(count))
  if (target <= warmups.length) return [...warmups.slice(0, target), ...working]
  const added = Array.from({ length: target - warmups.length }, () => buildSetTemplate({ type: 'warmup' }))
  return [...warmups, ...added, ...working]
}

/** A set with a patch applied; keys patched to `undefined` are removed, so "no target" is stored as absence. */
export function patchSet(set: SetTemplate, patch: Partial<Omit<SetTemplate, 'id'>>): SetTemplate {
  const next: SetTemplate = { ...set, ...patch }
  for (const key of Object.keys(patch) as (keyof typeof patch)[]) {
    if (patch[key] === undefined) delete next[key]
  }
  return next
}

/**
 * Apply a patch to one set, or to every working set when `all` is set (the
 * patched set must then be a working set itself). Warm-ups are only ever
 * changed one at a time. Sets keep their position unless the type changes
 * between warm-up and working, in which case warm-ups are gathered first.
 */
export function withSetPatched(
  sets: readonly SetTemplate[],
  setId: string,
  patch: Partial<Omit<SetTemplate, 'id'>>,
  all = false,
): SetTemplate[] {
  const target = sets.find((set) => set.id === setId)
  if (!target) return [...sets]
  const spread = all && !isWarmup(target) && patch.type === undefined
  const next = sets.map((set) => (set.id === setId || (spread && !isWarmup(set)) ? patchSet(set, patch) : set))
  if (patch.type === undefined) return next
  return [...next.filter(isWarmup), ...next.filter((set) => !isWarmup(set))]
}

export function withoutSet(sets: readonly SetTemplate[], setId: string): SetTemplate[] {
  return sets.filter((set) => set.id !== setId)
}

/** Replace one entry of the draft's exercises. */
export function withEntry(
  exercises: readonly RoutineExercise[],
  entryId: string,
  update: (entry: RoutineExercise) => RoutineExercise,
): RoutineExercise[] {
  return exercises.map((entry) => (entry.id === entryId ? update(entry) : entry))
}

/** An entry with a field set, or removed when the value is `undefined` or an empty string. */
export function withField<K extends 'restSec' | 'note' | 'progression'>(
  entry: RoutineExercise,
  key: K,
  value: RoutineExercise[K] | undefined,
): RoutineExercise {
  const next = { ...entry }
  if (value === undefined || value === '') delete next[key]
  else next[key] = value
  return next
}

/** The label of a set in the table: `W` for a warm-up, `D`, `F`, or the working set's number. */
export function setLabels(sets: readonly SetTemplate[]): string[] {
  let number = 0
  return sets.map((set) => {
    if (set.type === 'warmup') return 'W'
    if (set.type === 'drop') return 'D'
    number += 1
    return set.type === 'failure' ? 'F' : String(number)
  })
}
