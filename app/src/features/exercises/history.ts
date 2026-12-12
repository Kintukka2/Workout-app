/**
 * Numbers for the exercise screen, derived from an exercise's history: how a
 * logged set reads on one line, the series its charts draw, and its rep-max
 * table. Pure; values stay in SI and the screen formats them.
 */
import type { ExerciseHistoryEntry, TrackingType, WorkoutSet } from '@/data/types'
import { E1RM_MAX_REPS, repMaxTable, type E1rmFormula } from '@/domain/e1rm'

export interface SetFormatters {
  /** `80 kg`. */
  weight: (kg: number) => string
  /** `45s`, `1m 30s`. */
  duration: (sec: number) => string
  /** `400 m`, `2.4 km`. */
  distance: (m: number) => string
}

const isWorking = (set: Pick<WorkoutSet, 'type'>): boolean => set.type !== 'warmup'

/** What was done in one set: `80 kg × 8`, `+10 kg × 6`, `12 reps`, `45s`, `2.4 km in 12m`. */
export function setText(set: WorkoutSet, tracking: TrackingType, fmt: SetFormatters): string {
  const reps = set.reps ?? 0
  const weight = set.weightKg ?? 0
  switch (tracking) {
    case 'duration':
      return fmt.duration(set.durationSec ?? 0)
    case 'distance_duration': {
      const parts = [
        set.distanceM !== undefined && set.distanceM > 0 ? fmt.distance(set.distanceM) : undefined,
        set.durationSec !== undefined && set.durationSec > 0 ? fmt.duration(set.durationSec) : undefined,
      ].filter((part): part is string => part !== undefined)
      return parts.join(' in ') || '–'
    }
    case 'weight_distance':
      return `${fmt.weight(weight)} × ${fmt.distance(set.distanceM ?? 0)}`
    case 'bodyweight_reps':
    case 'reps_only':
      return `${reps} ${reps === 1 ? 'rep' : 'reps'}`
    case 'weighted_bodyweight':
      return weight > 0 ? `+${fmt.weight(weight)} × ${reps}` : `${reps} ${reps === 1 ? 'rep' : 'reps'}`
    case 'assisted_bodyweight':
      return weight > 0 ? `−${fmt.weight(weight)} × ${reps}` : `${reps} ${reps === 1 ? 'rep' : 'reps'}`
    case 'weight_reps':
      return `${fmt.weight(weight)} × ${reps}`
  }
}

// --- charts --------------------------------------------------------------------

/** What a series measures, which decides how its values are converted and labelled. */
export type SeriesUnit = 'weight' | 'reps' | 'duration' | 'distance'

export interface ChartSeries {
  id: string
  /** Mono title of the chart: `Estimated 1RM`. */
  title: string
  unit: SeriesUnit
  /** One point per workout, oldest first; workouts where the measure is 0 are left out. */
  points: { ts: number; value: number }[]
}

type Measure = (entry: ExerciseHistoryEntry) => number

const working = (entry: ExerciseHistoryEntry): WorkoutSet[] => entry.sets.filter(isWorking)
const maxOf = (values: readonly number[]): number => (values.length > 0 ? Math.max(...values) : 0)
const sumOf = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0)

const MEASURES: Record<string, { title: string; unit: SeriesUnit; measure: Measure }> = {
  e1rm: { title: 'Estimated 1RM', unit: 'weight', measure: (entry) => entry.bestE1rmKg },
  topWeight: { title: 'Top set', unit: 'weight', measure: (entry) => entry.topWeightKg },
  volume: { title: 'Volume', unit: 'weight', measure: (entry) => entry.volumeKg },
  bestReps: { title: 'Best set', unit: 'reps', measure: (entry) => maxOf(working(entry).map((set) => set.reps ?? 0)) },
  totalReps: { title: 'Total reps', unit: 'reps', measure: (entry) => entry.reps },
  longest: { title: 'Longest set', unit: 'duration', measure: (entry) => maxOf(working(entry).map((set) => set.durationSec ?? 0)) },
  totalTime: { title: 'Total time', unit: 'duration', measure: (entry) => sumOf(working(entry).map((set) => set.durationSec ?? 0)) },
  distance: { title: 'Distance', unit: 'distance', measure: (entry) => sumOf(working(entry).map((set) => set.distanceM ?? 0)) },
}

/** Which measures an exercise charts, the first being the headline. */
const CHARTS: Record<TrackingType, string[]> = {
  weight_reps: ['e1rm', 'topWeight', 'volume'],
  weighted_bodyweight: ['bestReps', 'topWeight', 'totalReps'],
  assisted_bodyweight: ['bestReps', 'totalReps'],
  bodyweight_reps: ['bestReps', 'totalReps'],
  reps_only: ['bestReps', 'totalReps'],
  duration: ['longest', 'totalTime'],
  distance_duration: ['distance', 'totalTime'],
  weight_distance: ['topWeight', 'distance'],
}

/**
 * The series an exercise's charts draw, headline first. Deload workouts are
 * left out, as they would read as dips.
 *
 * @param history newest first, as `useExerciseHistory` returns it
 * @param from only workouts at or after this instant
 */
export function chartSeries(history: readonly ExerciseHistoryEntry[], tracking: TrackingType, from?: number): ChartSeries[] {
  const sessions = history
    .filter((entry) => !entry.deload && (from === undefined || entry.startedAt >= from))
    .sort((a, b) => a.startedAt - b.startedAt)
  return CHARTS[tracking].map((id) => {
    const spec = MEASURES[id] as { title: string; unit: SeriesUnit; measure: Measure }
    return {
      id,
      title: spec.title,
      unit: spec.unit,
      points: sessions.map((entry) => ({ ts: entry.startedAt, value: spec.measure(entry) })).filter((point) => point.value > 0),
    }
  })
}

/** The ranges an exercise is charted over: the same four, in whole weeks, as on its page in Stats. */
export type ChartRange = '12w' | '6m' | '1y' | 'all'

export const CHART_RANGES: { value: ChartRange; label: string; ariaLabel: string }[] = [
  { value: '12w', label: '12W', ariaLabel: '12 weeks' },
  { value: '6m', label: '6M', ariaLabel: '6 months' },
  { value: '1y', label: '1Y', ariaLabel: '1 year' },
  { value: 'all', label: 'All', ariaLabel: 'All time' },
]

const RANGE_DAYS: Record<Exclude<ChartRange, 'all'>, number> = { '12w': 84, '6m': 182, '1y': 364 }

/** A stored range, read safely: an unknown value (the `3m` this screen used to offer) falls back. */
export function toChartRange(value: unknown, fallback: ChartRange = '6m'): ChartRange {
  if (value === '3m') return '12w'
  return CHART_RANGES.some((range) => range.value === value) ? (value as ChartRange) : fallback
}

/**
 * The instant a chart range starts at, or `undefined` for all time. A range
 * counts whole days and ends with today: `12w` is today and the 83 days
 * before it, from their first midnight.
 */
export function rangeStart(range: ChartRange, now: number): number | undefined {
  if (range === 'all') return undefined
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (RANGE_DAYS[range] - 1))
  return start.getTime()
}

// --- rep maxes -----------------------------------------------------------------

export interface RepMaxRow {
  reps: number
  /** Heaviest weight actually lifted for at least this many reps, with the set it came from. */
  best?: { weightKg: number; reps: number; ts: number }
  /** Weight the best estimated 1RM predicts for this many reps. */
  estimatedKg?: number
}

/**
 * The rep-max table: for 1 to 12 reps, the best that was actually done and
 * what the best estimated 1RM predicts.
 *
 * @param history every session of the exercise, any order
 * @param bestE1rmKg the exercise's best estimated 1RM, when it has one
 */
export function repMaxRows(
  history: readonly ExerciseHistoryEntry[],
  bestE1rmKg: number | undefined,
  formula: E1rmFormula = 'epley',
): RepMaxRow[] {
  const best = new Map<number, { weightKg: number; reps: number; ts: number }>()
  for (const entry of history) {
    for (const set of entry.sets) {
      const weightKg = set.weightKg ?? 0
      const reps = set.reps ?? 0
      // Warm-ups and drop sets cannot hold a record.
      if ((set.type !== 'normal' && set.type !== 'failure') || !(weightKg > 0) || !(reps > 0)) continue
      for (let n = 1; n <= Math.min(reps, E1RM_MAX_REPS); n++) {
        const current = best.get(n)
        // Heavier wins; at the same weight more reps is the better showing; a tie goes to the first time it was done.
        const better =
          !current ||
          weightKg > current.weightKg ||
          (weightKg === current.weightKg && (reps > current.reps || (reps === current.reps && entry.startedAt < current.ts)))
        if (better) best.set(n, { weightKg, reps, ts: entry.startedAt })
      }
    }
  }
  const estimates = bestE1rmKg !== undefined && bestE1rmKg > 0 ? repMaxTable(bestE1rmKg, { formula }) : []
  const rows: RepMaxRow[] = []
  for (let reps = 1; reps <= E1RM_MAX_REPS; reps++) {
    const row: RepMaxRow = { reps }
    const done = best.get(reps)
    if (done) row.best = done
    const estimate = estimates[reps - 1]
    if (estimate) row.estimatedKg = estimate.weightKg
    rows.push(row)
  }
  return rows
}
