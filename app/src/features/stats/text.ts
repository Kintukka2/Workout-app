/**
 * Wording and number formatting shared by the stats screens: how a set, a
 * record, a period and a chart bucket are written out.
 *
 * Number rules, the same on every stats screen:
 * - A value that was typed (a load, a rep count) prints as it was typed.
 * - A value that was worked out prints with one fixed precision, so a column
 *   of them lines up: sets credited to a muscle and estimated 1RMs carry one
 *   decimal, volumes none.
 * - A volume is never shortened in text (`11,700 kg`, not `11.7K kg`); only
 *   chart axes are compact.
 * - Time is hours and minutes, never decimal hours (`describeDuration()`).
 */
import type { RecordType, TrackingType, UnitPrefs, WeightUnit, WorkoutSet } from '@/data/types'
import { describeDuration, diffDays } from '@/domain/dates'
import type { StandardLift, StrengthLevel } from '@/domain/standards'
import type { Change, ExerciseMeasure, MuscleVolume, StatsBucket, StatsWindow } from '@/domain/trainingStats'
import { STATS_PERIOD_LABELS } from '@/domain/trainingStats'
import type { VolumeStatus } from '@/domain/volume'
import { convertWeight, formatDate, formatDayRange, formatDistance, formatDuration, formatNumber, formatWeight } from '@/ui/format'
import type { StatDelta } from '@/ui/Stat'
import type { Tone } from '@/ui/tone'

/** `100 kg × 5`, `+10 kg × 8`, `12 reps`, `1 min 15 s`: one set, in the user's units. */
export function formatSet(
  set: Pick<WorkoutSet, 'weightKg' | 'reps' | 'durationSec' | 'distanceM'>,
  tracking: TrackingType,
  units: Pick<UnitPrefs, 'weight' | 'distance'>,
): string {
  const reps = set.reps ?? 0
  const weight = set.weightKg ?? 0
  const repsText = `${formatNumber(reps)} ${reps === 1 ? 'rep' : 'reps'}`
  switch (tracking) {
    case 'weight_reps':
      return weight > 0 ? `${formatWeight(weight, units.weight)} × ${formatNumber(reps)}` : repsText
    case 'weighted_bodyweight':
      return weight > 0 ? `+${formatWeight(weight, units.weight)} × ${formatNumber(reps)}` : repsText
    case 'assisted_bodyweight':
      return weight > 0 ? `${repsText} · ${formatWeight(weight, units.weight)} assist` : repsText
    case 'bodyweight_reps':
    case 'reps_only':
      return repsText
    case 'duration':
      return describeDuration(set.durationSec ?? 0, 's')
    case 'distance_duration':
      return `${formatDistance(set.distanceM ?? 0, units.distance)} · ${formatDuration(set.durationSec ?? 0, 'clock')}`
    case 'weight_distance':
      return `${formatWeight(weight, units.weight)} × ${formatNumber(set.distanceM ?? 0)} m`
  }
}

/** Short names for record kinds, for badges and filters. */
export const RECORD_SHORT: Record<RecordType, string> = {
  e1rm: 'Est. 1RM',
  weight: 'Weight',
  volume: 'Set volume',
  reps: 'Reps',
  session_volume: 'Workout volume',
  duration: 'Time',
  distance: 'Distance',
}

/** An estimated one-rep max: always one decimal, so a column of them lines up. `104.5 kg`, `98.0 kg`. */
export function formatE1rm(kg: number, unit: WeightUnit): string {
  return formatWeight(kg, unit, { decimals: 1 })
}

/** Sets credited to a muscle (a helper counts half) or averaged per week: always one decimal. */
export function formatSets(sets: number): string {
  return formatNumber(sets, { decimals: 1 })
}

/** A record's value in the user's units: `112.5 kg`, `12 reps`, `1 min 15 s`, `5.2 km`. */
export function formatRecordValue(
  type: RecordType,
  value: number,
  units: Pick<UnitPrefs, 'weight' | 'distance'>,
): string {
  switch (type) {
    case 'weight':
      return formatWeight(value, units.weight)
    case 'e1rm':
      return formatE1rm(value, units.weight)
    case 'volume':
    case 'session_volume':
      return formatVolume(value, units.weight)
    case 'reps':
      return `${formatNumber(value)} ${value === 1 ? 'rep' : 'reps'}`
    case 'duration':
      return describeDuration(value, 's')
    case 'distance':
      return formatDistance(value, units.distance)
  }
}

/** What a record was set with, when that adds something: `100 kg × 6` for an estimated 1RM, `at 100 kg` for reps. */
export function formatRecordDetail(
  record: { type: RecordType; weightKg?: number; reps?: number },
  unit: WeightUnit,
): string | undefined {
  const { type, weightKg, reps } = record
  if (type === 'reps') return weightKg !== undefined && weightKg > 0 ? `at ${formatWeight(weightKg, unit)}` : undefined
  if ((type === 'e1rm' || type === 'volume') && weightKg !== undefined && reps !== undefined) {
    return `${formatWeight(weightKg, unit)} × ${formatNumber(reps)}`
  }
  if (type === 'weight' && reps !== undefined) return `× ${formatNumber(reps)}`
  return undefined
}

/** A training volume as a number in the user's unit (for `Num`). */
export function volumeIn(kg: number, unit: WeightUnit): number {
  return Math.round(convertWeight(kg, unit))
}

/**
 * `153,185 kg`: a volume in full, whatever its size, so a column of volumes
 * compares by its digits. Only past ten million does it turn to `12.3M kg`.
 */
export function formatVolume(kg: number, unit: WeightUnit): string {
  const value = convertWeight(kg, unit)
  return `${value >= 1e7 ? `${formatNumber(value / 1e6, { decimals: 1 })}M` : formatNumber(value)} ${unit}`
}

/** `7D`, `4W`, `ALL`: the code that follows a block's eyebrow. */
export function periodCode(window: StatsWindow): string {
  return STATS_PERIOD_LABELS[window.period].code
}

/** `the previous 4 weeks`: what a delta is measured against. */
export function previousLabel(window: StatsWindow): string {
  return `vs previous ${STATS_PERIOD_LABELS[window.period].name}`
}

/** Label under a chart bar: a weekday for daily bars, otherwise the day the bucket starts. */
export function bucketLabel(bucket: StatsBucket, window: StatsWindow): string {
  if (window.bucketDays === 1) return window.buckets.length <= 7 ? formatDate(bucket.to, 'weekday').slice(0, 3) : formatDate(bucket.to, 'short')
  if (window.bucketDays >= 364) return formatDate(bucket.to, 'medium').slice(-4)
  return formatDate(bucket.from, window.bucketDays >= 91 ? 'monthShort' : 'short')
}

/** Long name of a bucket, for the readout: `Sat 12 Dec` or `6–12 Dec`. */
export function bucketTitle(bucket: StatsBucket): string {
  return diffDays(bucket.from, bucket.to) === 0 ? formatDate(bucket.to, 'weekday') : formatDayRange(bucket.from, bucket.to)
}

/** What one bar stands for: `day`, `week`, `4 weeks`, ... */
export function bucketUnit(window: StatsWindow): string {
  switch (window.bucketDays) {
    case 1:
      return 'day'
    case 7:
      return 'week'
    case 28:
      return '4 weeks'
    case 91:
      return '13 weeks'
    default:
      return 'year'
  }
}

export const VOLUME_STATUS_TEXT: Record<VolumeStatus, { label: string; tone: Tone; sentence: string }> = {
  none: { label: 'Not trained', tone: 'neutral', sentence: 'No sets in this period.' },
  low: { label: 'Under', tone: 'amber', sentence: 'Under the target band.' },
  in_range: { label: 'In band', tone: 'mint', sentence: 'Inside the target band.' },
  high: { label: 'Over', tone: 'coral', sentence: 'Over the target band.' },
}

export const MEASURE_TEXT: Record<ExerciseMeasure, { title: string; chart: string; kind: 'weight' | 'reps' | 'time' | 'distance' }> = {
  e1rm: { title: 'Estimated 1RM', chart: 'Estimated one-rep max per workout', kind: 'weight' },
  topWeight: { title: 'Top set weight', chart: 'Heaviest working set per workout', kind: 'weight' },
  volume: { title: 'Volume per workout', chart: 'Volume per workout', kind: 'weight' },
  bestReps: { title: 'Best set', chart: 'Most reps in one set, per workout', kind: 'reps' },
  totalReps: { title: 'Reps per workout', chart: 'Total reps per workout', kind: 'reps' },
  longestHold: { title: 'Longest hold', chart: 'Longest hold per workout', kind: 'time' },
  totalTime: { title: 'Time per workout', chart: 'Total time per workout', kind: 'time' },
  distance: { title: 'Distance per workout', chart: 'Distance per workout', kind: 'distance' },
}

/**
 * A change against the previous period as a `Stat` delta: a percentage for
 * amounts, a plain difference for counts. Nothing when there is no previous
 * period to compare with.
 *
 * Always neutral: more volume or fewer workouts than the period before is a
 * fact, not a verdict. There is no goal here for the direction to be good or
 * bad against, so the arrow says which way and the colour says nothing.
 *
 * Percentages are whole numbers, every one of them, so the changes on a card
 * share a precision; a change under half a percent reads as none.
 */
export function deltaOf(change: Change | undefined, as: 'percent' | 'count', label?: string): StatDelta | undefined {
  if (!change) return undefined
  if (as === 'count') return { value: change.delta, good: 'neutral', ...(label ? { label } : {}) }
  if (change.percent === undefined) return undefined
  // `|| 0`: rounding a small negative gives minus zero, which is no change.
  return { value: Math.round(change.percent) || 0, unit: '%', decimals: 0, good: 'neutral', ...(label ? { label } : {}) }
}

/** Top of the scale for weekly sets: the band with room above it, widened for anything beyond. */
export function bandScaleMax(muscles: readonly MuscleVolume[]): number {
  const top = muscles.reduce((max, m) => Math.max(max, m.weeklySets), 0)
  return Math.max(24, Math.ceil((top * 1.08) / 4) * 4)
}

/**
 * The muscles to name on the dashboard: those furthest under the target
 * band, lowest first. Muscles with no sets at all are left out (the small
 * ones nobody trains directly would fill the list for good); they are counted
 * beside it instead. When nothing is under the band, the lowest rows are
 * shown as they stand.
 */
export function furthestUnderBand(muscles: readonly MuscleVolume[], limit = 5): { rows: MuscleVolume[]; under: boolean } {
  const trained = muscles.filter((m) => m.sets > 0).sort((a, b) => a.weeklySets - b.weeklySets)
  const under = trained.filter((m) => m.status === 'low')
  return under.length > 0 ? { rows: under.slice(0, limit), under: true } : { rows: trained.slice(0, limit), under: false }
}

/**
 * Bar labels with breathing room. `BarChart` thins its labels until they no
 * longer touch, which still leaves them shoulder to shoulder on a long
 * series; trailing spaces (not drawn) make each label claim a little more
 * width, so fewer are kept.
 */
export function airyLabel(label: string, bars: number): string {
  return bars > 12 ? `${label}   ` : label
}

/** A recovery time in round terms: `under an hour`, `14 h`, `2 days`. The model is not finer than that. */
export function formatHoursAhead(hours: number): string {
  if (hours < 1) return 'under an hour'
  if (hours < 48) return `${Math.round(hours)} h`
  return `${Math.round(hours / 24)} days`
}

/** The five lifts with a standard, in the words a column heading has room for. */
export const LIFT_SHORT: Record<StandardLift, string> = {
  squat: 'Squat',
  bench: 'Bench',
  deadlift: 'Deadlift',
  ohp: 'Overhead',
  row: 'Row',
}

/** Strength levels in three or four letters, for a line under a meter. */
export const LEVEL_SHORT: Record<StrengthLevel, string> = {
  untrained: 'Untr',
  beginner: 'Beg',
  novice: 'Nov',
  intermediate: 'Int',
  advanced: 'Adv',
  elite: 'Elite',
}
