/**
 * Numbers behind the finish summary: the records a workout set, the muscles
 * it worked, how it compares with the session before, and a one-line recap
 * of each exercise. Pure functions over a stored `Workout`.
 */
import type {
  E1rmFormulaId,
  Exercise,
  MuscleId,
  RecordType,
  SetRecordType,
  TrackingType,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '@/data/types'
import { MUSCLE_IDS } from '@/data/types'
import { estimate1RM } from '@/domain/e1rm'
import { exerciseVolume, isWorkingSet, muscleSets, setVolumeKg } from '@/domain/volume'

type Library = ReadonlyMap<string, Exercise>

// --- records ---------------------------------------------------------------------

export interface RecordLine {
  exerciseId: string
  type: RecordType
  /** In the record's own unit: kg, a count, seconds or metres. */
  value: number
  /** The best it replaced, when known. */
  previous?: number
  weightKg?: number
  reps?: number
}

/** What `finish()` reports for a record: the same line, with the value it beat. */
export type RecordEventLike = RecordLine & { setId?: string }

const RECORD_ORDER: RecordType[] = ['weight', 'e1rm', 'reps', 'volume', 'session_volume', 'duration', 'distance']

function setRecordValue(set: WorkoutSet, type: SetRecordType, formula: E1rmFormulaId): number {
  switch (type) {
    case 'weight':
      return set.weightKg ?? 0
    case 'e1rm':
      return estimate1RM(set.weightKg ?? 0, set.reps ?? 0, { formula })
    case 'volume':
      return (set.weightKg ?? 0) * (set.reps ?? 0)
    case 'reps':
      return set.reps ?? 0
    case 'duration':
      return set.durationSec ?? 0
    case 'distance':
      return set.distanceM ?? 0
  }
}

/**
 * The records a stored workout holds, read from the flags the repository
 * stamped on its sets, most telling first within each exercise. `events`
 * (what `finish()` returned) adds the value each record replaced.
 */
export function workoutRecords(
  workout: Pick<Workout, 'exercises'>,
  library: Library,
  options: { formula?: E1rmFormulaId; events?: readonly RecordEventLike[] } = {},
): RecordLine[] {
  const formula = options.formula ?? 'epley'
  const lines: RecordLine[] = []
  for (const entry of workout.exercises) {
    const tracking = library.get(entry.exerciseId)?.tracking ?? 'weight_reps'
    const own: RecordLine[] = []
    for (const set of entry.sets) {
      for (const type of set.prs ?? []) {
        const line: RecordLine = { exerciseId: entry.exerciseId, type, value: setRecordValue(set, type, formula) }
        if (set.weightKg !== undefined) line.weightKg = set.weightKg
        if (set.reps !== undefined) line.reps = set.reps
        own.push(line)
      }
    }
    if (entry.sessionVolumePR) {
      own.push({ exerciseId: entry.exerciseId, type: 'session_volume', value: exerciseVolume(entry.sets, tracking).volumeKg })
    }
    own.sort((a, b) => RECORD_ORDER.indexOf(a.type) - RECORD_ORDER.indexOf(b.type))
    lines.push(...own)
  }
  if (options.events) {
    for (const line of lines) {
      const event = options.events.find((e) => e.exerciseId === line.exerciseId && e.type === line.type)
      if (event?.previous !== undefined) line.previous = event.previous
    }
  }
  return lines
}

// --- muscles ---------------------------------------------------------------------

export interface MuscleWork {
  /** Share of the hardest-worked muscle, 0 to 1, for the body map. */
  intensity: Partial<Record<MuscleId, number>>
  /** Working sets per muscle (a secondary muscle counts half), most worked first, zeros left out. */
  ranked: { muscle: MuscleId; sets: number }[]
}

export function muscleWork(workout: Pick<Workout, 'exercises'>, library: Library): MuscleWork {
  const sets = muscleSets([workout], library)
  const max = Math.max(0, ...MUSCLE_IDS.map((id) => sets[id]))
  const intensity: Partial<Record<MuscleId, number>> = {}
  const ranked: { muscle: MuscleId; sets: number }[] = []
  for (const id of MUSCLE_IDS) {
    if (!(sets[id] > 0)) continue
    intensity[id] = max > 0 ? sets[id] / max : 0
    ranked.push({ muscle: id, sets: sets[id] })
  }
  ranked.sort((a, b) => b.sets - a.sets)
  return { intensity, ranked }
}

// --- length ----------------------------------------------------------------------

export interface WorkoutLength {
  value: number
  unit: 'sec' | 'min'
}

/**
 * A workout's length as the summary writes it, wherever it writes it: whole
 * minutes, or seconds for a workout of under a minute and a half, where
 * minutes say nothing.
 */
export function workoutLength(durationSec: number): WorkoutLength {
  const seconds = Math.max(0, durationSec)
  return seconds < 90 ? { value: Math.round(seconds), unit: 'sec' } : { value: Math.round(seconds / 60), unit: 'min' }
}

/**
 * How much longer (positive) or shorter a workout was than an earlier one,
 * written like the lengths themselves. Two lengths in the same unit differ by
 * the difference of the numbers shown, so `62 min` against `61 min` is one
 * minute whatever the seconds were. A workout of seconds against one of
 * minutes has no such pair of numbers: the gap is written as a length of its own.
 */
export function workoutLengthChange(durationSec: number, beforeSec: number): WorkoutLength {
  const now = workoutLength(durationSec)
  const before = workoutLength(beforeSec)
  if (now.unit === before.unit) return { value: now.value - before.value, unit: now.unit }
  const gap = workoutLength(Math.abs(durationSec - beforeSec))
  return { value: durationSec < beforeSec ? -gap.value : gap.value, unit: gap.unit }
}

// --- comparison ------------------------------------------------------------------

export interface Change {
  /** This session's value. */
  now: number
  /** The earlier session's value. */
  before: number
  delta: number
  /** Change as a percentage of the earlier value; `undefined` when that was 0. */
  pct: number | undefined
}

export interface SessionComparison {
  /** The session compared against. */
  previous: Pick<Workout, 'id' | 'name' | 'startedAt' | 'day'>
  durationSec: Change
  volumeKg: Change
  sets: Change
  reps: Change
}

function change(now: number, before: number): Change {
  return { now, before, delta: now - before, pct: before > 0 ? ((now - before) / before) * 100 : undefined }
}

/**
 * The session to compare with: the latest earlier one of the same routine.
 * `candidates` is any list of that routine's workouts.
 */
export function previousSession(workout: Pick<Workout, 'id' | 'startedAt'>, candidates: readonly Workout[]): Workout | undefined {
  let best: Workout | undefined
  for (const candidate of candidates) {
    if (candidate.id === workout.id || candidate.startedAt >= workout.startedAt) continue
    if (!best || candidate.startedAt > best.startedAt) best = candidate
  }
  return best
}

export function compareSessions(workout: Workout, previous: Workout): SessionComparison {
  return {
    previous: { id: previous.id, name: previous.name, startedAt: previous.startedAt, day: previous.day },
    durationSec: change(workout.durationSec, previous.durationSec),
    volumeKg: change(workout.totals.volumeKg, previous.totals.volumeKg),
    sets: change(workout.totals.sets, previous.totals.sets),
    reps: change(workout.totals.reps, previous.totals.reps),
  }
}

// --- recap -----------------------------------------------------------------------

export interface ExerciseRecap {
  /** Entry id. */
  id: string
  exerciseId: string
  tracking: TrackingType
  /** Completed sets in order, warm-ups included. */
  sets: WorkoutSet[]
  /** Completed sets that are not warm-ups. */
  workingSets: number
  reps: number
  volumeKg: number
  /** The set that says most about the session: the heaviest, the longest, the furthest. */
  best: WorkoutSet | undefined
  /** Number of records the exercise set, the session-volume record included. */
  records: number
}

function score(set: WorkoutSet, tracking: TrackingType): number {
  switch (tracking) {
    case 'weight_reps':
    case 'weighted_bodyweight':
      // Heaviest first; more reps breaks a tie.
      return (set.weightKg ?? 0) * 1000 + (set.reps ?? 0)
    case 'assisted_bodyweight':
      // Less assistance is harder.
      return -(set.weightKg ?? 0) * 1000 + (set.reps ?? 0)
    case 'bodyweight_reps':
    case 'reps_only':
      return set.reps ?? 0
    case 'duration':
      return set.durationSec ?? 0
    case 'distance_duration':
      return (set.distanceM ?? 0) * 100_000 + (set.durationSec ?? 0)
    case 'weight_distance':
      return (set.weightKg ?? 0) * 1000 + (set.distanceM ?? 0)
  }
}

export function exerciseRecap(entry: WorkoutExercise, tracking: TrackingType): ExerciseRecap {
  const done = entry.sets.filter((set) => set.done)
  const working = done.filter(isWorkingSet)
  let best: WorkoutSet | undefined
  for (const set of working) if (!best || score(set, tracking) > score(best, tracking)) best = set
  let records = entry.sessionVolumePR ? 1 : 0
  let reps = 0
  let volumeKg = 0
  for (const set of done) records += set.prs?.length ?? 0
  for (const set of working) {
    reps += set.reps ?? 0
    volumeKg += setVolumeKg(set, tracking)
  }
  return { id: entry.id, exerciseId: entry.exerciseId, tracking, sets: done, workingSets: working.length, reps, volumeKg, best, records }
}

export function workoutRecap(workout: Pick<Workout, 'exercises'>, library: Library): ExerciseRecap[] {
  return workout.exercises
    .map((entry) => exerciseRecap(entry, library.get(entry.exerciseId)?.tracking ?? 'weight_reps'))
    .filter((recap) => recap.sets.length > 0)
}

// --- effort ----------------------------------------------------------------------

/** A word for a session effort of 1 to 10. */
export function effortLabel(effort: number): string {
  if (effort <= 2) return 'Very easy'
  if (effort <= 4) return 'Easy'
  if (effort <= 6) return 'Moderate'
  if (effort <= 8) return 'Hard'
  if (effort < 10) return 'Very hard'
  return 'All out'
}
