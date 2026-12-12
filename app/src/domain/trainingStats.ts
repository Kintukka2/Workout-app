/**
 * Training analytics: the numbers behind the Stats tab and the workout
 * history. Everything here is derived from finished workouts (and, for the
 * strength profile, the records cache) with the functions of `volume`,
 * `e1rm`, `records` and `standards`, so a figure shown on two screens is the
 * same figure.
 *
 * Conventions
 * - A stats period is a rolling window that ends today. It is cut into equal
 *   buckets (days, weeks, four-week blocks, ...) that also end today, so the
 *   bars of a chart add up to the period's headline number and the newest bar
 *   is never a half-finished calendar week.
 * - Totals come from the denormalised `Workout.totals`, the same source
 *   `tonnageKg()`, `weeklyVolume()` and `dailyLoad()` read.
 * - Sets per muscle follow `volume.ts`: a working set counts 1 for a primary
 *   muscle and 0.5 for a secondary one.
 */
import {
  MUSCLE_IDS,
  type Day,
  type DayRange,
  type Exercise,
  type ExerciseHistoryEntry,
  type MuscleId,
  type PersonalRecord,
  type RecordType,
  type SetRecordType,
  type Sex,
  type TrackingType,
  type Ts,
  type Workout,
  type WorkoutSet,
} from '@/data/types'
import { addDays, diffDays, monthKey } from './dates'
import { E1RM_MAX_REPS, estimate1RM, repMaxTable, type E1rmFormula } from './e1rm'
import {
  overallStrength,
  rateStrength,
  standardLiftFor,
  STANDARD_LIFTS,
  type StandardLift,
  type StrengthLevel,
  type StrengthRating,
} from './standards'
import { round } from './units'
import {
  exerciseVolume,
  isWorkingSet,
  lookupExercise,
  muscleSets,
  PRIMARY_SET_WEIGHT,
  SECONDARY_SET_WEIGHT,
  setVolumeKg,
  volumeStatus,
  type ExerciseIndex,
  type VolumeStatus,
} from './volume'

// ── Periods ────────────────────────────────────────────────────────────────

export const STATS_PERIODS = ['7d', '4w', '12w', '1y', 'all'] as const
export type StatsPeriod = (typeof STATS_PERIODS)[number]

export const STATS_PERIOD_LABELS: Record<StatsPeriod, { code: string; name: string }> = {
  '7d': { code: '7D', name: '7 days' },
  '4w': { code: '4W', name: '4 weeks' },
  '12w': { code: '12W', name: '12 weeks' },
  '1y': { code: '1Y', name: '1 year' },
  all: { code: 'All', name: 'All time' },
}

/** Length of the fixed periods in days. A year is 52 weeks, so it divides into whole weeks and four-week blocks. */
const PERIOD_DAYS: Record<Exclude<StatsPeriod, 'all'>, number> = { '7d': 7, '4w': 28, '12w': 84, '1y': 364 }

/** Days per bar for the fixed periods. */
const PERIOD_BUCKET_DAYS: Record<Exclude<StatsPeriod, 'all'>, number> = { '7d': 1, '4w': 7, '12w': 7, '1y': 28 }

/** One bar of a period chart: an inclusive run of days. */
export interface StatsBucket {
  from: Day
  to: Day
}

export interface StatsWindow {
  period: StatsPeriod
  /** The days the period covers, inclusive. Ends today. */
  range: Required<DayRange>
  /** Number of days in `range`. */
  days: number
  /**
   * Weeks to divide by for a weekly average. The length of the period, cut
   * short when training started inside it, and never less than one: two
   * weeks of history seen through the 12-week period average over two weeks,
   * not twelve.
   */
  weeks: number
  /** The window of the same length immediately before. Absent for `all`. */
  previous?: Required<DayRange>
  /** Days per bucket: 1, 7, 28, 91 or 364. */
  bucketDays: number
  /** Equal buckets, oldest first, the last one ending today. They cover the whole range. */
  buckets: StatsBucket[]
}

/**
 * The window a stats period covers, as of `today`.
 *
 * @param firstDay day of the earliest workout. Sets where `all` starts and
 *   shortens the averaging span of the other periods for a short history.
 */
export function statsWindow(period: StatsPeriod, today: Day, firstDay?: Day): StatsWindow {
  let from: Day
  let days: number
  let bucketDays: number
  let bucketCount: number

  if (period === 'all') {
    from = firstDay !== undefined && firstDay < today ? firstDay : today
    days = diffDays(from, today) + 1
    bucketDays = days <= 14 ? 1 : days <= 16 * 7 ? 7 : days <= 64 * 7 ? 28 : days <= 4 * 364 ? 91 : 364
    // A chart of one or two bars says nothing: show at least a week of days.
    bucketCount = Math.max(bucketDays === 1 ? 7 : 1, Math.ceil(days / bucketDays))
  } else {
    days = PERIOD_DAYS[period]
    from = addDays(today, -(days - 1))
    bucketDays = PERIOD_BUCKET_DAYS[period]
    bucketCount = days / bucketDays
  }

  const buckets: StatsBucket[] = []
  for (let i = bucketCount - 1; i >= 0; i--) {
    const to = addDays(today, -bucketDays * i)
    buckets.push({ from: addDays(to, -(bucketDays - 1)), to })
  }

  const trainedFrom = firstDay !== undefined && firstDay > from && firstDay <= today ? firstDay : from
  const window: StatsWindow = {
    period,
    range: { from, to: today },
    days,
    weeks: Math.max(1, (diffDays(trainedFrom, today) + 1) / 7),
    bucketDays,
    buckets,
  }
  if (period !== 'all') window.previous = { from: addDays(from, -days), to: addDays(from, -1) }
  return window
}

/** Workouts whose day falls inside an inclusive range. Order is kept. */
export function workoutsInRange<T extends Pick<Workout, 'day'>>(workouts: readonly T[], range: DayRange): T[] {
  return workouts.filter(
    (w) => (range.from === undefined || w.day >= range.from) && (range.to === undefined || w.day <= range.to),
  )
}

// ── Totals ─────────────────────────────────────────────────────────────────

/** Headline numbers for a set of workouts. */
export interface TrainingTotals {
  workouts: number
  /** Distinct days trained. */
  days: number
  durationSec: number
  /** External load x reps over working sets, kg. */
  volumeKg: number
  /** Working sets. */
  sets: number
  reps: number
  /** Records broken (set records plus session-volume records). */
  prs: number
}

export function emptyTrainingTotals(): TrainingTotals {
  return { workouts: 0, days: 0, durationSec: 0, volumeKg: 0, sets: 0, reps: 0, prs: 0 }
}

type TotalledWorkout = Pick<Workout, 'day' | 'durationSec' | 'totals'>

/** Sums the stored totals of a list of workouts. */
export function trainingTotals(workouts: readonly TotalledWorkout[]): TrainingTotals {
  const out = emptyTrainingTotals()
  const days = new Set<Day>()
  for (const workout of workouts) {
    out.workouts += 1
    out.durationSec += workout.durationSec
    out.volumeKg += workout.totals.volumeKg
    out.sets += workout.totals.sets
    out.reps += workout.totals.reps
    out.prs += workout.totals.prs
    days.add(workout.day)
  }
  out.days = days.size
  return out
}

/** Totals per bucket, in bucket order. Workouts outside every bucket are ignored. */
export function bucketTotals(workouts: readonly TotalledWorkout[], buckets: readonly StatsBucket[]): TrainingTotals[] {
  const groups: TotalledWorkout[][] = buckets.map(() => [])
  for (const workout of workouts) {
    const index = buckets.findIndex((b) => workout.day >= b.from && workout.day <= b.to)
    if (index >= 0) (groups[index] as TotalledWorkout[]).push(workout)
  }
  return groups.map(trainingTotals)
}

export interface Change {
  /** Current minus previous. */
  delta: number
  /** The change as a percentage of the previous value. Absent when there is nothing to compare with. */
  percent?: number
}

/** How a number moved against the period before. */
export function changeFrom(current: number, previous: number): Change {
  const out: Change = { delta: current - previous }
  if (previous > 0) out.percent = ((current - previous) / previous) * 100
  return out
}

// ── Muscles ────────────────────────────────────────────────────────────────

export interface MuscleVolume {
  muscle: MuscleId
  /** Working sets credited to the muscle over the workouts given. */
  sets: number
  /** Sets per week, to one decimal: the figure the status is judged on. */
  weeklySets: number
  /** Where `weeklySets` sits against `WEEKLY_SET_TARGET`. */
  status: VolumeStatus
}

/**
 * Sets per muscle with the weekly average and its standing against the target
 * band, in `MUSCLE_IDS` order.
 *
 * @param weeks the span the workouts cover, in weeks (`StatsWindow.weeks`)
 */
export function muscleVolumes(
  workouts: readonly Pick<Workout, 'exercises'>[],
  index: ExerciseIndex,
  weeks: number,
): MuscleVolume[] {
  const sets = muscleSets(workouts, index)
  const span = weeks > 0 ? weeks : 1
  return MUSCLE_IDS.map((muscle) => {
    const weeklySets = round(sets[muscle] / span, 1)
    return { muscle, sets: sets[muscle], weeklySets, status: volumeStatus(weeklySets) }
  })
}

/** How many set-equivalents one working set of an exercise gives a muscle: 1, 0.5 or 0. */
export function muscleShare(exercise: Pick<Exercise, 'primary' | 'secondary'>, muscle: MuscleId): number {
  if (exercise.primary.includes(muscle)) return PRIMARY_SET_WEIGHT
  if (exercise.secondary.includes(muscle)) return SECONDARY_SET_WEIGHT
  return 0
}

export interface MuscleContributor {
  exerciseId: string
  role: 'primary' | 'secondary'
  /** Working sets performed. */
  workingSets: number
  /** Sets credited to the muscle: all of them for a primary muscle, half for a secondary one. */
  sets: number
  /** Workouts the exercise appeared in with at least one working set. */
  sessions: number
}

/** The exercises that gave a muscle its sets, largest contribution first. Their `sets` add up to `muscleSets()[muscle]`. */
export function muscleContributors(
  workouts: readonly Pick<Workout, 'exercises'>[],
  index: ExerciseIndex,
  muscle: MuscleId,
): MuscleContributor[] {
  const rows = new Map<string, MuscleContributor>()
  for (const workout of workouts) {
    const seen = new Set<string>()
    for (const entry of workout.exercises) {
      const exercise = lookupExercise(index, entry.exerciseId)
      if (!exercise) continue
      const share = muscleShare(exercise, muscle)
      const working = entry.sets.filter(isWorkingSet).length
      if (share === 0 || working === 0) continue
      const row = rows.get(entry.exerciseId) ?? {
        exerciseId: entry.exerciseId,
        role: share === PRIMARY_SET_WEIGHT ? ('primary' as const) : ('secondary' as const),
        workingSets: 0,
        sets: 0,
        sessions: 0,
      }
      row.workingSets += working
      row.sets += working * share
      if (!seen.has(entry.exerciseId)) row.sessions += 1
      seen.add(entry.exerciseId)
      rows.set(entry.exerciseId, row)
    }
  }
  return [...rows.values()].sort((a, b) => b.sets - a.sets || b.workingSets - a.workingSets || a.exerciseId.localeCompare(b.exerciseId))
}

/** Sets credited to one muscle per bucket, in bucket order. */
export function muscleTrend(
  workouts: readonly Pick<Workout, 'day' | 'exercises'>[],
  index: ExerciseIndex,
  muscle: MuscleId,
  buckets: readonly StatsBucket[],
): number[] {
  const out = buckets.map(() => 0)
  for (const workout of workouts) {
    const bucket = buckets.findIndex((b) => workout.day >= b.from && workout.day <= b.to)
    if (bucket < 0) continue
    for (const entry of workout.exercises) {
      const exercise = lookupExercise(index, entry.exerciseId)
      if (!exercise) continue
      out[bucket] = (out[bucket] as number) + entry.sets.filter(isWorkingSet).length * muscleShare(exercise, muscle)
    }
  }
  return out
}

// ── Exercises ──────────────────────────────────────────────────────────────

export interface ExerciseTotals {
  exerciseId: string
  /** Workouts with at least one working set of the exercise. */
  sessions: number
  /** Working sets. */
  sets: number
  reps: number
  volumeKg: number
  /** Start of the latest workout that included it. */
  lastTs: Ts
}

/**
 * Totals per exercise over a list of workouts, most sets first. The sets and
 * volume add up to the workouts' own totals.
 */
export function exerciseTotals(
  workouts: readonly Pick<Workout, 'exercises' | 'startedAt'>[],
  index?: ExerciseIndex,
): ExerciseTotals[] {
  const rows = new Map<string, ExerciseTotals>()
  for (const workout of workouts) {
    const seen = new Set<string>()
    for (const entry of workout.exercises) {
      const tracking = lookupExercise(index, entry.exerciseId)?.tracking ?? 'weight_reps'
      const volume = exerciseVolume(entry.sets, tracking)
      if (volume.sets === 0) continue
      const row = rows.get(entry.exerciseId) ?? {
        exerciseId: entry.exerciseId,
        sessions: 0,
        sets: 0,
        reps: 0,
        volumeKg: 0,
        lastTs: 0,
      }
      row.sets += volume.sets
      row.reps += volume.reps
      row.volumeKg += volume.volumeKg
      row.lastTs = Math.max(row.lastTs, workout.startedAt)
      if (!seen.has(entry.exerciseId)) row.sessions += 1
      seen.add(entry.exerciseId)
      rows.set(entry.exerciseId, row)
    }
  }
  return [...rows.values()].sort(
    (a, b) => b.sets - a.sets || b.sessions - a.sessions || b.volumeKg - a.volumeKg || a.exerciseId.localeCompare(b.exerciseId),
  )
}

/**
 * The set that best represents a session of an exercise, among its working
 * sets: the highest estimated 1RM for a loaded lift, the most added weight
 * for weighted bodyweight work, the most reps for bodyweight work, the
 * longest hold, the longest distance. `undefined` when there is no working
 * set.
 */
export function bestSet(
  sets: readonly WorkoutSet[],
  tracking: TrackingType = 'weight_reps',
  formula: E1rmFormula = 'epley',
): WorkoutSet | undefined {
  const score = (set: WorkoutSet): [number, number] => {
    const weight = set.weightKg ?? 0
    const reps = set.reps ?? 0
    switch (tracking) {
      case 'weight_reps':
        // By estimated 1RM. Sets it does not cover (more than 12 reps, or no load) rank below, heaviest then most reps.
        return [reps > 0 && reps <= E1RM_MAX_REPS ? estimate1RM(weight, reps, { formula }) : 0, weight * 1000 + reps]
      case 'weighted_bodyweight':
        return [weight, reps]
      case 'assisted_bodyweight':
        // Less assistance is harder.
        return [reps > 0 ? -weight : -Infinity, reps]
      case 'bodyweight_reps':
      case 'reps_only':
        return [reps, 0]
      case 'duration':
        return [set.durationSec ?? 0, 0]
      case 'distance_duration':
        return [set.distanceM ?? 0, -(set.durationSec ?? 0)]
      case 'weight_distance':
        return [weight, set.distanceM ?? 0]
    }
  }
  let best: WorkoutSet | undefined
  let bestScore: [number, number] = [-Infinity, -Infinity]
  for (const set of sets) {
    if (!isWorkingSet(set)) continue
    const current = score(set)
    if (!best || current[0] > bestScore[0] || (current[0] === bestScore[0] && current[1] > bestScore[1])) {
      best = set
      bestScore = current
    }
  }
  return best
}

// ── Records ────────────────────────────────────────────────────────────────

/** One record broken in a workout, read back from the flags stored on its sets. */
export interface RecordFlagEvent {
  workoutId: string
  workoutName: string
  /** When the set was completed, or the start of the workout. */
  ts: Ts
  day: Day
  exerciseId: string
  type: RecordType
  /** kg for `weight`, `e1rm`, `volume` and `session_volume`; a count for `reps`; seconds; metres. */
  value: number
  /** The set that holds the record. Absent for `session_volume`. */
  setId?: string
  weightKg?: number
  reps?: number
}

export interface RecordEventOptions {
  /** Formula for the value of `e1rm` records. Default `epley`. */
  formula?: E1rmFormula
  /** Resolves tracking types, so session volume leaves out unloaded exercises. */
  index?: ExerciseIndex
}

type FlaggedWorkout = Pick<Workout, 'id' | 'name' | 'startedAt' | 'day' | 'exercises'>

/**
 * The records a workout broke, in exercise and set order. There is exactly one
 * event per stored flag, so the number of events equals `workout.totals.prs`.
 */
export function workoutRecordEvents(workout: FlaggedWorkout, options: RecordEventOptions = {}): RecordFlagEvent[] {
  const { formula = 'epley', index } = options
  const events: RecordFlagEvent[] = []
  const base = { workoutId: workout.id, workoutName: workout.name, day: workout.day }
  for (const entry of workout.exercises) {
    const tracking = lookupExercise(index, entry.exerciseId)?.tracking ?? 'weight_reps'
    for (const set of entry.sets) {
      for (const type of set.prs ?? []) {
        const event: RecordFlagEvent = {
          ...base,
          ts: set.completedAt ?? workout.startedAt,
          exerciseId: entry.exerciseId,
          type,
          value: setRecordValue(set, type, formula),
          setId: set.id,
        }
        if (set.weightKg !== undefined) event.weightKg = set.weightKg
        if (set.reps !== undefined) event.reps = set.reps
        events.push(event)
      }
    }
    if (entry.sessionVolumePR) {
      // The flag sits on the first entry of an exercise and covers all of its entries.
      const value = workout.exercises
        .filter((other) => other.exerciseId === entry.exerciseId)
        .reduce((sum, other) => sum + other.sets.reduce((s, set) => s + setVolumeKg(set, tracking), 0), 0)
      events.push({ ...base, ts: workout.startedAt, exerciseId: entry.exerciseId, type: 'session_volume', value })
    }
  }
  return events
}

function setRecordValue(set: WorkoutSet, type: SetRecordType, formula: E1rmFormula): number {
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

/** Every record broken across a list of workouts, newest first. */
export function recordEvents(workouts: readonly FlaggedWorkout[], options: RecordEventOptions = {}): RecordFlagEvent[] {
  const events = workouts.flatMap((workout) => workoutRecordEvents(workout, options))
  return events.sort((a, b) => b.ts - a.ts)
}

/** Which record leads when one set breaks several: the one a lifter would name first. */
const RECORD_PRIORITY: readonly RecordType[] = ['e1rm', 'weight', 'duration', 'distance', 'volume', 'reps', 'session_volume']

/** The records one exercise broke in one workout. */
export interface RecordGroup {
  workoutId: string
  workoutName: string
  exerciseId: string
  day: Day
  /** Time of the latest record in the group. */
  ts: Ts
  /** The record to lead with: estimated 1RM before weight, before volume, before reps. */
  lead: RecordFlagEvent
  /** Every record of the group, the lead first. */
  events: RecordFlagEvent[]
}

/**
 * Gathers record events per exercise and workout, so that one strong set
 * that broke three records reads as one entry. Groups keep the order in
 * which their first event arrives.
 */
export function groupRecordEvents(events: readonly RecordFlagEvent[]): RecordGroup[] {
  const groups = new Map<string, RecordGroup>()
  for (const event of events) {
    const key = `${event.workoutId}|${event.exerciseId}`
    const group = groups.get(key)
    if (group) {
      group.events.push(event)
      group.ts = Math.max(group.ts, event.ts)
    } else {
      groups.set(key, {
        workoutId: event.workoutId,
        workoutName: event.workoutName,
        exerciseId: event.exerciseId,
        day: event.day,
        ts: event.ts,
        lead: event,
        events: [event],
      })
    }
  }
  const rank = (event: RecordFlagEvent): number => RECORD_PRIORITY.indexOf(event.type)
  const out = [...groups.values()]
  for (const group of out) {
    // Within a kind (several rep records at different weights) the heavier set leads.
    group.events.sort((a, b) => rank(a) - rank(b) || (b.weightKg ?? 0) - (a.weightKg ?? 0) || b.value - a.value)
    group.lead = group.events[0] as RecordFlagEvent
  }
  return out
}

// ── Strength profile ───────────────────────────────────────────────────────

export interface LiftStrength {
  lift: StandardLift
  rating: StrengthRating
  /** The exercise whose estimated 1RM was rated. */
  exerciseId: string
  /** The record the rating is based on. */
  record: PersonalRecord
}

export interface StrengthProfile {
  /** Rated lifts, in `STANDARD_LIFTS` order. Lifts never performed are absent. */
  lifts: LiftStrength[]
  /** Mean score and its level. Absent when no lift could be rated. */
  overall?: { score: number; level: StrengthLevel }
}

/**
 * Rates the best estimated 1RM of every lift that has a strength standard.
 * Pass the cached records (`useRecords()`); only `e1rm` rows of exercises
 * that `standardLiftFor()` recognises are used. An estimate, like the
 * standards themselves.
 */
export function strengthProfile(input: {
  records: readonly PersonalRecord[]
  index: ExerciseIndex
  sex: Sex
  bodyweightKg: number
}): StrengthProfile {
  const best = new Map<StandardLift, PersonalRecord>()
  for (const record of input.records) {
    if (record.type !== 'e1rm') continue
    const exercise = lookupExercise(input.index, record.exerciseId)
    const lift = exercise ? standardLiftFor(exercise) : undefined
    if (!lift) continue
    const current = best.get(lift)
    if (!current || record.value > current.value) best.set(lift, record)
  }
  const lifts: LiftStrength[] = []
  for (const lift of STANDARD_LIFTS) {
    const record = best.get(lift)
    if (!record) continue
    lifts.push({
      lift,
      exerciseId: record.exerciseId,
      record,
      rating: rateStrength({ lift, sex: input.sex, bodyweightKg: input.bodyweightKg, oneRmKg: record.value }),
    })
  }
  const overall = overallStrength(lifts.map((l) => l.rating))
  return overall ? { lifts, overall } : { lifts }
}

// ── One exercise ───────────────────────────────────────────────────────────

/** What can be charted for an exercise, depending on how it is tracked. */
export type ExerciseMeasure =
  | 'e1rm'
  | 'topWeight'
  | 'volume'
  | 'bestReps'
  | 'totalReps'
  | 'longestHold'
  | 'totalTime'
  | 'distance'

/** The measures that make sense for a tracking type. The first is the headline. */
export function exerciseMeasures(tracking: TrackingType): ExerciseMeasure[] {
  switch (tracking) {
    case 'weight_reps':
      return ['e1rm', 'topWeight', 'volume']
    case 'weighted_bodyweight':
      return ['bestReps', 'topWeight', 'totalReps']
    case 'assisted_bodyweight':
    case 'bodyweight_reps':
    case 'reps_only':
      return ['bestReps', 'totalReps']
    case 'duration':
      return ['longestHold', 'totalTime']
    case 'distance_duration':
      return ['distance', 'totalTime']
    case 'weight_distance':
      return ['topWeight', 'distance']
  }
}

/** One session's value of a measure: kg, reps, seconds or metres. 0 when the session has none. */
export function measureValue(entry: Pick<ExerciseHistoryEntry, 'sets' | 'bestE1rmKg' | 'volumeKg' | 'reps'>, measure: ExerciseMeasure): number {
  const working = entry.sets.filter(isWorkingSet)
  const max = (pick: (set: WorkoutSet) => number): number => working.reduce((m, set) => Math.max(m, pick(set)), 0)
  const sum = (pick: (set: WorkoutSet) => number): number => working.reduce((s, set) => s + pick(set), 0)
  switch (measure) {
    case 'e1rm':
      return entry.bestE1rmKg
    case 'topWeight':
      return max((set) => set.weightKg ?? 0)
    case 'volume':
      return entry.volumeKg
    case 'bestReps':
      return max((set) => set.reps ?? 0)
    case 'totalReps':
      return entry.reps
    case 'longestHold':
      return max((set) => set.durationSec ?? 0)
    case 'totalTime':
      return sum((set) => set.durationSec ?? 0)
    case 'distance':
      return sum((set) => set.distanceM ?? 0)
  }
}

export interface MeasurePoint {
  ts: Ts
  day: Day
  workoutId: string
  value: number
}

/**
 * A measure across sessions as a chart series, oldest first. Sessions where
 * the measure is 0 are left out. Deload sessions are left out too, since they
 * read as a dip, unless `includeDeloads` is set.
 */
export function measureSeries(
  history: readonly ExerciseHistoryEntry[],
  measure: ExerciseMeasure,
  options: { includeDeloads?: boolean } = {},
): MeasurePoint[] {
  return history
    .filter((entry) => options.includeDeloads || !entry.deload)
    .map((entry) => ({ ts: entry.startedAt, day: entry.day, workoutId: entry.workoutId, value: measureValue(entry, measure) }))
    .filter((point) => point.value > 0)
    .sort((a, b) => a.ts - b.ts)
}

export interface RepMaxEntry {
  reps: number
  /** Heaviest weight actually lifted for at least this many reps, kg. */
  achievedKg?: number
  /** The set that achieved it. */
  achievedReps?: number
  achievedTs?: Ts
  achievedWorkoutId?: string
  /** Weight the best estimated 1RM predicts for this many reps, kg. Absent without an estimate. */
  predictedKg?: number
}

/**
 * Rep maxes from 1 to `maxReps`: what was actually lifted beside what the
 * best estimated 1RM predicts. `achievedKg` agrees with `achievedRepMaxes()`.
 */
export function repMaxes(
  history: readonly ExerciseHistoryEntry[],
  options: { formula?: E1rmFormula; maxReps?: number } = {},
): RepMaxEntry[] {
  const { formula = 'epley', maxReps = E1RM_MAX_REPS } = options
  const rows: RepMaxEntry[] = Array.from({ length: maxReps }, (_, i) => ({ reps: i + 1 }))
  let bestE1rm = 0
  // Oldest first, so the earliest set to reach a weight keeps the credit.
  const ordered = [...history].sort((a, b) => a.startedAt - b.startedAt)
  for (const entry of ordered) {
    for (const set of entry.sets) {
      if (!isWorkingSet(set)) continue
      const weightKg = set.weightKg ?? 0
      const reps = set.reps ?? 0
      if (!(weightKg > 0) || !(reps > 0)) continue
      if (reps <= E1RM_MAX_REPS) bestE1rm = Math.max(bestE1rm, estimate1RM(weightKg, reps, { formula }))
      for (let n = 1; n <= Math.min(reps, maxReps); n++) {
        const row = rows[n - 1] as RepMaxEntry
        if (weightKg > (row.achievedKg ?? 0)) {
          row.achievedKg = weightKg
          row.achievedReps = reps
          row.achievedTs = set.completedAt ?? entry.startedAt
          row.achievedWorkoutId = entry.workoutId
        }
      }
    }
  }
  if (bestE1rm > 0) {
    const predicted = repMaxTable(bestE1rm, { formula, maxReps })
    for (const row of rows) row.predictedKg = predicted[row.reps - 1]?.weightKg
  }
  return rows
}

export interface SessionBest {
  entry: ExerciseHistoryEntry
  /** The session's best working set. Absent when it had warm-ups only. */
  best?: WorkoutSet
  /** Record kinds broken in the session, each once. */
  records: SetRecordType[]
}

/** Each session of an exercise with its best set and the records it broke, in the order given. */
export function sessionBests(
  history: readonly ExerciseHistoryEntry[],
  tracking: TrackingType = 'weight_reps',
  formula: E1rmFormula = 'epley',
): SessionBest[] {
  return history.map((entry) => {
    const records: SetRecordType[] = []
    for (const set of entry.sets) for (const type of set.prs ?? []) if (!records.includes(type)) records.push(type)
    const best = bestSet(entry.sets, tracking, formula)
    return best ? { entry, best, records } : { entry, records }
  })
}

// ── History ────────────────────────────────────────────────────────────────

export interface MonthGroup<T> {
  /** `YYYY-MM`. */
  month: string
  workouts: T[]
  totals: TrainingTotals
}

/** Groups workouts by calendar month, keeping the order they arrive in (pass them newest first). */
export function groupByMonth<T extends TotalledWorkout>(workouts: readonly T[]): MonthGroup<T>[] {
  const groups: MonthGroup<T>[] = []
  let current: MonthGroup<T> | undefined
  for (const workout of workouts) {
    const month = monthKey(workout.day)
    if (!current || current.month !== month) {
      current = { month, workouts: [], totals: emptyTrainingTotals() }
      groups.push(current)
    }
    current.workouts.push(workout)
  }
  for (const group of groups) group.totals = trainingTotals(group.workouts)
  return groups
}

/**
 * Workouts found by a search for a routine or an exercise: every word of the
 * query must appear in the workout's name, or all of them in the name of one
 * of its exercises. Words are not matched across the two, so "lower b" finds
 * Lower B and not every lower-body day with a barbell in it. An empty query
 * matches everything.
 */
export function searchWorkouts<T extends Pick<Workout, 'name' | 'exerciseIds'>>(
  workouts: readonly T[],
  query: string,
  exerciseName: (exerciseId: string) => string | undefined,
): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return [...workouts]
  const hit = (text: string | undefined): boolean => {
    if (!text) return false
    const lower = text.toLowerCase()
    return words.every((word) => lower.includes(word))
  }
  return workouts.filter((workout) => hit(workout.name) || workout.exerciseIds.some((id) => hit(exerciseName(id))))
}
