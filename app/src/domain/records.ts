/**
 * Personal-record detection.
 *
 * Records tracked per exercise
 * - `weight`          heaviest weight lifted for at least one rep
 * - `e1rm`            best estimated 1RM (sets of 1-12 reps, formula only, RPE ignored)
 * - `volume`          best single-set volume (weight x reps)
 * - `reps`            most reps at a weight
 * - `session_volume`  most volume for the exercise in one workout
 * - `duration`, `distance` for time- and distance-tracked exercises
 *
 * Rules
 * - Only finished sets count. Warm-ups never count. Drop sets count toward
 *   session volume but cannot hold a set record.
 * - The first time an exercise is performed sets the baseline and is not
 *   flagged as a record (pass `countFirst` to change that).
 * - Within one workout only the best set of each kind is flagged.
 * - A `reps` record needs an earlier set at the same weight, and must beat
 *   every earlier set at that weight or heavier: 8 reps at 97.5 kg is not a
 *   record if 100 kg has already been lifted for 8.
 *
 * Everything here is pure. `recordsRepo` stores the result.
 */
import type {
  Day,
  PersonalRecord,
  RecordType,
  SetRecordType,
  TrackingType,
  Ts,
  WorkoutSet,
} from '@/data/types'
import { toDay } from './dates'
import { E1RM_MAX_REPS, estimate1RM, type E1rmFormula } from './e1rm'
import { round } from './units'
import { setVolumeKg } from './volume'

/** Where and when a record was set. */
export interface RecordMark {
  /** kg, reps, seconds or metres depending on the record. */
  value: number
  weightKg?: number
  reps?: number
  workoutId: string
  setId?: string
  ts: Ts
}

/** The current bests of one exercise. */
export interface ExerciseBests {
  weight?: RecordMark
  e1rm?: RecordMark
  volume?: RecordMark
  sessionVolume?: RecordMark
  duration?: RecordMark
  distance?: RecordMark
  /** Most reps at each weight, keyed by `weightKey(kg)`. Bodyweight work uses the key `'0'`. */
  repsAtWeight: Record<string, RecordMark>
}

export function emptyBests(): ExerciseBests {
  return { repsAtWeight: {} }
}

/** Stable key for a weight: kg rounded to two decimals, so 102.058 lb-derived values group correctly. */
export function weightKey(weightKg: number | undefined): string {
  return String(round(weightKg ?? 0, 2))
}

/** One exercise in one workout. If the exercise appears twice in the workout, pass all its sets together. */
export interface RecordSession {
  workoutId: string
  ts: Ts
  tracking: TrackingType
  sets: readonly WorkoutSet[]
}

export interface RecordEvent {
  type: RecordType
  /** The new record value. */
  value: number
  /** The value it replaced. Absent when there was none. */
  previous?: number
  setId?: string
  weightKg?: number
  reps?: number
}

export interface SessionRecords {
  /** Record flags by set id. Sets without a record are absent. */
  setRecords: Map<string, SetRecordType[]>
  sessionVolumeRecord: boolean
  /** One entry per record broken, for the summary screen. */
  events: RecordEvent[]
  /** The bests after this session. The input is not mutated. */
  bests: ExerciseBests
}

export interface RecordOptions {
  /** Formula for the e1RM record. Default `epley`. */
  formula?: E1rmFormula
  /** Flag records on the very first session of an exercise. Default false. */
  countFirst?: boolean
}

const EPS = 1e-9

interface Kinds {
  weight: boolean
  e1rm: boolean
  volume: boolean
  reps: boolean
  /** Compare reps against heavier weights too. False where "heavier" does not mean harder. */
  repsDominance: boolean
  duration: boolean
  distance: boolean
  sessionVolume: boolean
}

function kindsFor(tracking: TrackingType): Kinds {
  const none: Kinds = {
    weight: false,
    e1rm: false,
    volume: false,
    reps: false,
    repsDominance: false,
    duration: false,
    distance: false,
    sessionVolume: false,
  }
  switch (tracking) {
    case 'weight_reps':
      return { ...none, weight: true, e1rm: true, volume: true, reps: true, repsDominance: true, sessionVolume: true }
    case 'weighted_bodyweight':
      return { ...none, weight: true, reps: true, repsDominance: true, sessionVolume: true }
    case 'assisted_bodyweight':
      return { ...none, reps: true }
    case 'bodyweight_reps':
    case 'reps_only':
      return { ...none, reps: true }
    case 'duration':
      return { ...none, duration: true }
    case 'distance_duration':
      return { ...none, distance: true, duration: true }
    case 'weight_distance':
      return { ...none, weight: true, distance: true }
  }
}

/** Sets that may hold a set record: finished, and neither warm-up nor drop set. */
function isRecordSet(set: WorkoutSet): boolean {
  return set.done && (set.type === 'normal' || set.type === 'failure')
}

function cloneBests(bests: ExerciseBests): ExerciseBests {
  return { ...bests, repsAtWeight: { ...bests.repsAtWeight } }
}

/** Most reps recorded at `weightKg` or heavier, ignoring the exact weight when `strictlyAbove`. */
function bestRepsAtOrAbove(bests: ExerciseBests, weightKg: number, strictlyAbove: boolean): number {
  let best = 0
  for (const [key, mark] of Object.entries(bests.repsAtWeight)) {
    const w = Number(key)
    if (strictlyAbove ? w > weightKg + EPS : w >= weightKg - EPS) best = Math.max(best, mark.value)
  }
  return best
}

/**
 * Compares one exercise's sets in a workout with its bests so far.
 * Returns which sets hold records, the events to celebrate, and the new bests.
 */
export function detectSessionRecords(
  prior: ExerciseBests,
  session: RecordSession,
  options: RecordOptions = {},
): SessionRecords {
  const { formula = 'epley', countFirst = false } = options
  const kinds = kindsFor(session.tracking)
  const bests = cloneBests(prior)
  const setRecords = new Map<string, SetRecordType[]>()
  const events: RecordEvent[] = []
  const candidates = session.sets.filter(isRecordSet)

  const flag = (setId: string, type: SetRecordType): void => {
    const list = setRecords.get(setId)
    if (list) list.push(type)
    else setRecords.set(setId, [type])
  }

  const mark = (set: WorkoutSet, value: number): RecordMark => ({
    value,
    weightKg: set.weightKg,
    reps: set.reps,
    workoutId: session.workoutId,
    setId: set.id,
    ts: set.completedAt ?? session.ts,
  })

  /** Handles the single-best record kinds. `score` returns 0 for sets that do not qualify. */
  const single = (
    type: Exclude<SetRecordType, 'reps'>,
    score: (set: WorkoutSet) => number,
  ): void => {
    let bestSet: WorkoutSet | undefined
    let bestValue = 0
    for (const set of candidates) {
      const value = score(set)
      if (value > bestValue + EPS) {
        bestValue = value
        bestSet = set
      }
    }
    if (!bestSet) return
    const previous = bests[type]
    if (previous && bestValue <= previous.value + EPS) return
    bests[type] = mark(bestSet, bestValue)
    if (previous || countFirst) {
      flag(bestSet.id, type)
      events.push({
        type,
        value: bestValue,
        previous: previous?.value,
        setId: bestSet.id,
        weightKg: bestSet.weightKg,
        reps: bestSet.reps,
      })
    }
  }

  if (kinds.weight) {
    // A weight only counts if it was actually moved: at least one rep, or any carry.
    const moved = (s: WorkoutSet): boolean =>
      session.tracking === 'weight_distance' ? (s.distanceM ?? 0) > 0 : (s.reps ?? 0) > 0
    single('weight', (s) => (moved(s) ? (s.weightKg ?? 0) : 0))
  }
  if (kinds.e1rm) {
    single('e1rm', (s) =>
      (s.reps ?? 0) <= E1RM_MAX_REPS ? estimate1RM(s.weightKg ?? 0, s.reps ?? 0, { formula }) : 0,
    )
  }
  if (kinds.volume) single('volume', (s) => (s.weightKg ?? 0) * (s.reps ?? 0))
  if (kinds.duration) single('duration', (s) => s.durationSec ?? 0)
  if (kinds.distance) single('distance', (s) => s.distanceM ?? 0)

  if (kinds.reps) {
    // Best set of the session at each weight.
    const byWeight = new Map<string, WorkoutSet>()
    for (const set of candidates) {
      if (!((set.reps ?? 0) > 0)) continue
      const key = weightKey(set.weightKg)
      const current = byWeight.get(key)
      if (!current || (set.reps ?? 0) > (current.reps ?? 0)) byWeight.set(key, set)
    }
    for (const [key, set] of byWeight) {
      const reps = set.reps ?? 0
      const weightKg = Number(key)
      const previous = prior.repsAtWeight[key]
      if (previous && reps <= previous.value) continue
      bests.repsAtWeight[key] = mark(set, reps)
      if (!previous) continue
      if (kinds.repsDominance) {
        // Not a record if as many reps were already done with more weight,
        // before this workout or earlier in it.
        if (reps <= bestRepsAtOrAbove(prior, weightKg, true)) continue
        const beatenInSession = candidates.some(
          (other) => (other.weightKg ?? 0) > weightKg + EPS && (other.reps ?? 0) >= reps,
        )
        if (beatenInSession) continue
      }
      flag(set.id, 'reps')
      events.push({
        type: 'reps',
        value: reps,
        previous: previous.value,
        setId: set.id,
        weightKg: set.weightKg,
        reps,
      })
    }
  }

  let sessionVolumeRecord = false
  if (kinds.sessionVolume) {
    const total = session.sets.reduce((sum, set) => sum + setVolumeKg(set, session.tracking), 0)
    const previous = bests.sessionVolume
    if (total > 0 && (!previous || total > previous.value + EPS)) {
      bests.sessionVolume = { value: total, workoutId: session.workoutId, ts: session.ts }
      if (previous || countFirst) {
        sessionVolumeRecord = true
        events.push({ type: 'session_volume', value: total, previous: previous?.value })
      }
    }
  }

  return { setRecords, sessionVolumeRecord, events, bests }
}

/**
 * Replays an exercise's whole history, oldest session first, and returns the
 * final bests plus the per-session result (same order as the input). Used to
 * rebuild the cache and re-stamp record flags after imports and edits.
 */
export function replayRecords(
  sessions: readonly RecordSession[],
  options: RecordOptions = {},
): { bests: ExerciseBests; sessions: SessionRecords[] } {
  let bests = emptyBests()
  const out: SessionRecords[] = []
  for (const session of sessions) {
    const result = detectSessionRecords(bests, session, options)
    bests = result.bests
    out.push(result)
  }
  return { bests, sessions: out }
}

/**
 * Record kinds a set would hold if the workout ended now. For live feedback in
 * the logger: pass the exercise's bests from before the workout and all of its
 * sets logged so far.
 */
export function liveSetRecords(
  prior: ExerciseBests,
  tracking: TrackingType,
  setsSoFar: readonly WorkoutSet[],
  setId: string,
  options: RecordOptions = {},
): SetRecordType[] {
  const result = detectSessionRecords(prior, { workoutId: 'live', ts: Date.now(), tracking, sets: setsSoFar }, options)
  return result.setRecords.get(setId) ?? []
}

/** Stable row id for a cached record. */
export function recordId(exerciseId: string, type: RecordType, weightKg?: number): string {
  return type === 'reps' ? `${exerciseId}|reps|${weightKey(weightKg)}` : `${exerciseId}|${type}`
}

function toRow(exerciseId: string, type: RecordType, mark: RecordMark, day: Day): PersonalRecord {
  const row: PersonalRecord = {
    id: recordId(exerciseId, type, mark.weightKg),
    exerciseId,
    type,
    value: mark.value,
    workoutId: mark.workoutId,
    ts: mark.ts,
    day,
  }
  if (mark.weightKg !== undefined) row.weightKg = mark.weightKg
  if (mark.reps !== undefined) row.reps = mark.reps
  if (mark.setId !== undefined) row.setId = mark.setId
  return row
}

/** Flattens an exercise's bests into the rows stored in the records table. */
export function bestsToRecords(exerciseId: string, bests: ExerciseBests): PersonalRecord[] {
  const rows: PersonalRecord[] = []
  const add = (type: RecordType, mark: RecordMark | undefined): void => {
    if (mark) rows.push(toRow(exerciseId, type, mark, toDay(mark.ts)))
  }
  add('weight', bests.weight)
  add('e1rm', bests.e1rm)
  add('volume', bests.volume)
  add('session_volume', bests.sessionVolume)
  add('duration', bests.duration)
  add('distance', bests.distance)
  for (const [key, mark] of Object.entries(bests.repsAtWeight)) {
    rows.push(toRow(exerciseId, 'reps', { ...mark, weightKg: Number(key) }, toDay(mark.ts)))
  }
  return rows
}

/** Rebuilds an exercise's bests from stored rows (the inverse of `bestsToRecords`). */
export function recordsToBests(rows: readonly PersonalRecord[]): ExerciseBests {
  const bests = emptyBests()
  for (const row of rows) {
    const mark: RecordMark = { value: row.value, workoutId: row.workoutId, ts: row.ts }
    if (row.weightKg !== undefined) mark.weightKg = row.weightKg
    if (row.reps !== undefined) mark.reps = row.reps
    if (row.setId !== undefined) mark.setId = row.setId
    switch (row.type) {
      case 'weight':
        bests.weight = mark
        break
      case 'e1rm':
        bests.e1rm = mark
        break
      case 'volume':
        bests.volume = mark
        break
      case 'session_volume':
        bests.sessionVolume = mark
        break
      case 'duration':
        bests.duration = mark
        break
      case 'distance':
        bests.distance = mark
        break
      case 'reps':
        bests.repsAtWeight[weightKey(row.weightKg)] = mark
        break
    }
  }
  return bests
}
