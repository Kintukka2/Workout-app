/**
 * Training volume: set volume, workout totals, hard sets per muscle, weekly
 * aggregates and balance between muscle groups.
 *
 * Conventions
 * - A set counts when it is done and is not a warm-up ("working set").
 * - Volume (tonnage) is external load x reps. Bodyweight sets add nothing
 *   unless load was added; `effectiveLoadKg()` gives the body-inclusive load
 *   when that is wanted.
 * - Per muscle, a working set counts 1 for each primary muscle of the exercise
 *   and 0.5 for each secondary muscle.
 */
import {
  MUSCLE_GROUP_IDS,
  MUSCLE_IDS,
  MUSCLES,
  type Day,
  type Exercise,
  type MuscleGroupId,
  type MuscleId,
  type TrackingType,
  type Workout,
  type WorkoutExercise,
  type WorkoutSet,
  type WorkoutTotals,
} from '@/data/types'
import { addDays, startOfWeek, today } from './dates'
import { bestE1RM } from './e1rm'

export const PRIMARY_SET_WEIGHT = 1
export const SECONDARY_SET_WEIGHT = 0.5

/** Exercises by id: a Map, or any function that resolves an id. */
export type ExerciseIndex = ReadonlyMap<string, Exercise> | ((id: string) => Exercise | undefined)

export function lookupExercise(index: ExerciseIndex | undefined, id: string): Exercise | undefined {
  if (!index) return undefined
  return typeof index === 'function' ? index(id) : index.get(id)
}

type SetLike = Pick<WorkoutSet, 'type' | 'done' | 'weightKg' | 'reps'>

/** Done and not a warm-up: the sets that count for volume, records and analytics. */
export function isWorkingSet(set: Pick<WorkoutSet, 'type' | 'done'>): boolean {
  return set.done && set.type !== 'warmup'
}

const LOADED: ReadonlySet<TrackingType> = new Set(['weight_reps', 'weighted_bodyweight'])

/** External load x reps of one set, kg. 0 for warm-ups, unfinished sets and unloaded tracking types. */
export function setVolumeKg(set: SetLike, tracking: TrackingType = 'weight_reps'): number {
  if (!isWorkingSet(set) || !LOADED.has(tracking)) return 0
  return (set.weightKg ?? 0) * (set.reps ?? 0)
}

/**
 * Load actually moved in a set, kg, counting body weight where the exercise
 * uses it. Unknown body weight counts as 0.
 */
export function effectiveLoadKg(
  set: Pick<WorkoutSet, 'weightKg'>,
  tracking: TrackingType,
  bodyweightKg = 0,
): number {
  const weight = set.weightKg ?? 0
  switch (tracking) {
    case 'weight_reps':
    case 'weight_distance':
      return weight
    case 'bodyweight_reps':
      return bodyweightKg
    case 'weighted_bodyweight':
      return bodyweightKg + weight
    case 'assisted_bodyweight':
      return Math.max(0, bodyweightKg - weight)
    default:
      return 0
  }
}

export interface ExerciseVolume {
  /** Working sets. */
  sets: number
  reps: number
  volumeKg: number
  /** Heaviest working-set weight, kg. */
  topWeightKg: number
  /** Best estimated 1RM among working sets of 1-12 reps, kg. 0 when not applicable. */
  bestE1rmKg: number
}

/** Totals for one exercise's sets. */
export function exerciseVolume(
  sets: readonly WorkoutSet[],
  tracking: TrackingType = 'weight_reps',
): ExerciseVolume {
  const working = sets.filter(isWorkingSet)
  let reps = 0
  let volumeKg = 0
  let topWeightKg = 0
  for (const set of working) {
    reps += set.reps ?? 0
    volumeKg += setVolumeKg(set, tracking)
    if ((set.weightKg ?? 0) > topWeightKg && LOADED.has(tracking)) topWeightKg = set.weightKg ?? 0
  }
  const bestE1rmKg = tracking === 'weight_reps' ? (bestE1RM(working)?.e1rmKg ?? 0) : 0
  return { sets: working.length, reps, volumeKg, topWeightKg, bestE1rmKg }
}

/**
 * The denormalised totals stored on a workout. Pass the exercise index so
 * that unloaded tracking types (assisted, duration, ...) add no volume;
 * without it every exercise is treated as weight x reps.
 */
export function summarizeWorkout(
  exercises: readonly WorkoutExercise[],
  index?: ExerciseIndex,
): WorkoutTotals {
  const totals: WorkoutTotals = { exercises: 0, sets: 0, reps: 0, volumeKg: 0, prs: 0 }
  for (const entry of exercises) {
    const tracking = lookupExercise(index, entry.exerciseId)?.tracking ?? 'weight_reps'
    const volume = exerciseVolume(entry.sets, tracking)
    if (entry.sets.some((s) => s.done)) totals.exercises += 1
    totals.sets += volume.sets
    totals.reps += volume.reps
    totals.volumeKg += volume.volumeKg
    totals.prs += entry.sessionVolumePR ? 1 : 0
    for (const set of entry.sets) totals.prs += set.prs?.length ?? 0
  }
  return totals
}

/** Total tonnage of a list of workouts, kg (from their stored totals). */
export function tonnageKg(workouts: readonly Pick<Workout, 'totals'>[]): number {
  return workouts.reduce((sum, w) => sum + w.totals.volumeKg, 0)
}

export type MuscleSets = Record<MuscleId, number>
export type GroupSets = Record<MuscleGroupId, number>

export function emptyMuscleSets(): MuscleSets {
  return Object.fromEntries(MUSCLE_IDS.map((id) => [id, 0])) as MuscleSets
}

export function emptyGroupSets(): GroupSets {
  return Object.fromEntries(MUSCLE_GROUP_IDS.map((id) => [id, 0])) as GroupSets
}

/** Adds one exercise's working sets to a per-muscle tally (primary 1, secondary 0.5). */
export function addMuscleSets(
  target: MuscleSets,
  exercise: Pick<Exercise, 'primary' | 'secondary'>,
  workingSets: number,
): void {
  if (workingSets <= 0) return
  const primary = new Set(exercise.primary)
  for (const muscle of primary) target[muscle] += workingSets * PRIMARY_SET_WEIGHT
  for (const muscle of new Set(exercise.secondary)) {
    if (!primary.has(muscle)) target[muscle] += workingSets * SECONDARY_SET_WEIGHT
  }
}

/**
 * Working sets per muscle over a list of workouts. Exercises missing from the
 * index are skipped.
 */
export function muscleSets(
  workouts: readonly Pick<Workout, 'exercises'>[],
  index: ExerciseIndex,
): MuscleSets {
  const out = emptyMuscleSets()
  for (const workout of workouts) {
    for (const entry of workout.exercises) {
      const exercise = lookupExercise(index, entry.exerciseId)
      if (!exercise) continue
      addMuscleSets(out, exercise, entry.sets.filter(isWorkingSet).length)
    }
  }
  return out
}

/** Collapses per-muscle sets into the six muscle groups. */
export function groupSets(sets: MuscleSets): GroupSets {
  const out = emptyGroupSets()
  for (const id of MUSCLE_IDS) out[MUSCLES[id].group] += sets[id]
  return out
}

export interface GroupBalance {
  group: MuscleGroupId
  sets: number
  /** Share of all sets, 0-1. 0 when nothing was trained. */
  share: number
}

/** Sets and share of the total per muscle group, in `MUSCLE_GROUP_IDS` order. */
export function groupBalance(sets: MuscleSets): GroupBalance[] {
  const groups = groupSets(sets)
  const total = MUSCLE_GROUP_IDS.reduce((sum, id) => sum + groups[id], 0)
  return MUSCLE_GROUP_IDS.map((group) => ({
    group,
    sets: groups[group],
    share: total > 0 ? groups[group] / total : 0,
  }))
}

export type MovementSplit = 'push' | 'pull' | 'legs' | 'core'

/** Which movement bucket each muscle belongs to. */
export const MUSCLE_SPLIT: Record<MuscleId, MovementSplit> = {
  chest: 'push',
  front_delts: 'push',
  side_delts: 'push',
  triceps: 'push',
  rear_delts: 'pull',
  biceps: 'pull',
  forearms: 'pull',
  traps: 'pull',
  lats: 'pull',
  upper_back: 'pull',
  neck: 'pull',
  lower_back: 'core',
  abs: 'core',
  obliques: 'core',
  glutes: 'legs',
  quads: 'legs',
  hamstrings: 'legs',
  adductors: 'legs',
  abductors: 'legs',
  calves: 'legs',
}

export interface SplitBalance {
  push: number
  pull: number
  legs: number
  core: number
  /** Push sets divided by pull sets; `undefined` when no pulling was done. Around 1 is balanced. */
  pushPullRatio?: number
}

/** Sets per movement bucket plus the push : pull ratio. */
export function splitBalance(sets: MuscleSets): SplitBalance {
  const out: SplitBalance = { push: 0, pull: 0, legs: 0, core: 0 }
  for (const id of MUSCLE_IDS) out[MUSCLE_SPLIT[id]] += sets[id]
  if (out.pull > 0) out.pushPullRatio = out.push / out.pull
  return out
}

/**
 * Weekly hard sets per muscle that most lifters grow on. A rule of thumb for
 * reference bands on charts, not a prescription.
 */
export const WEEKLY_SET_TARGET = { min: 10, max: 20 } as const

export type VolumeStatus = 'none' | 'low' | 'in_range' | 'high'

/** Where a muscle's weekly set count sits against `WEEKLY_SET_TARGET`. */
export function volumeStatus(weeklySets: number): VolumeStatus {
  if (weeklySets <= 0) return 'none'
  if (weeklySets < WEEKLY_SET_TARGET.min) return 'low'
  if (weeklySets > WEEKLY_SET_TARGET.max) return 'high'
  return 'in_range'
}

export interface WeekVolume {
  /** First day of the week. */
  weekStart: Day
  workouts: number
  /** Working sets. */
  sets: number
  reps: number
  tonnageKg: number
  durationSec: number
  muscleSets: MuscleSets
  groupSets: GroupSets
}

export interface WeeklyVolumeOptions {
  /** 0 Sunday, 1 Monday (default). */
  weekStartsOn?: 0 | 1
  /** Number of weeks to return, ending with the week of `end`. Default: from the first workout's week. */
  weeks?: number
  /** Last day to include. Default today. */
  end?: Day
}

/**
 * One row per week, oldest first, with no gaps: weeks without training are
 * present with zeros.
 */
export function weeklyVolume(
  workouts: readonly Pick<Workout, 'day' | 'exercises' | 'totals' | 'durationSec'>[],
  index: ExerciseIndex,
  options: WeeklyVolumeOptions = {},
): WeekVolume[] {
  const { weekStartsOn = 1, end = today() } = options
  const lastWeek = startOfWeek(end, weekStartsOn)
  let firstWeek: Day
  if (options.weeks !== undefined) {
    firstWeek = addDays(lastWeek, -7 * (Math.max(1, options.weeks) - 1))
  } else {
    const earliest = workouts.reduce<Day | undefined>(
      (min, w) => (min === undefined || w.day < min ? w.day : min),
      undefined,
    )
    firstWeek = earliest ? startOfWeek(earliest, weekStartsOn) : lastWeek
    if (firstWeek > lastWeek) firstWeek = lastWeek
  }

  const rows = new Map<Day, WeekVolume>()
  for (let week = firstWeek; week <= lastWeek; week = addDays(week, 7)) {
    rows.set(week, {
      weekStart: week,
      workouts: 0,
      sets: 0,
      reps: 0,
      tonnageKg: 0,
      durationSec: 0,
      muscleSets: emptyMuscleSets(),
      groupSets: emptyGroupSets(),
    })
  }

  for (const workout of workouts) {
    const row = rows.get(startOfWeek(workout.day, weekStartsOn))
    if (!row) continue
    row.workouts += 1
    row.sets += workout.totals.sets
    row.reps += workout.totals.reps
    row.tonnageKg += workout.totals.volumeKg
    row.durationSec += workout.durationSec
    for (const entry of workout.exercises) {
      const exercise = lookupExercise(index, entry.exerciseId)
      if (!exercise) continue
      addMuscleSets(row.muscleSets, exercise, entry.sets.filter(isWorkingSet).length)
    }
  }

  const out = [...rows.values()]
  for (const row of out) row.groupSets = groupSets(row.muscleSets)
  return out
}

/** Average weekly sets per muscle over the given weeks. */
export function averageWeeklyMuscleSets(weeks: readonly WeekVolume[]): MuscleSets {
  const out = emptyMuscleSets()
  if (weeks.length === 0) return out
  for (const week of weeks) for (const id of MUSCLE_IDS) out[id] += week.muscleSets[id]
  for (const id of MUSCLE_IDS) out[id] /= weeks.length
  return out
}

/**
 * Training load per day, measured in working sets. This is the load unit the
 * readiness score and deload detection use: it is comparable across exercises
 * in a way that tonnage is not.
 */
export function dailyLoad(workouts: readonly Pick<Workout, 'day' | 'totals'>[]): Map<Day, number> {
  const out = new Map<Day, number>()
  for (const workout of workouts) out.set(workout.day, (out.get(workout.day) ?? 0) + workout.totals.sets)
  return out
}
