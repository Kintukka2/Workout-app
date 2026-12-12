/**
 * Wording and number formatting shared by the stats screens: how a set, a
 * record, a period and a chart bucket are written out.
 */
import type { RecordType, TrackingType, UnitPrefs, WeightUnit, WorkoutSet } from '@/data/types'
import { diffDays } from '@/domain/dates'
import type { Change, ExerciseMeasure, MuscleVolume, StatsBucket, StatsWindow } from '@/domain/trainingStats'
import { STATS_PERIOD_LABELS } from '@/domain/trainingStats'
import type { VolumeStatus } from '@/domain/volume'
import {
  convertWeight,
  formatCompact,
  formatDate,
  formatDayRange,
  formatDistance,
  formatDuration,
  formatNumber,
  formatWeight,
} from '@/ui/format'
import type { StatDelta } from '@/ui/Stat'
import type { Tone } from '@/ui/tone'

/** `100 kg × 5`, `+10 kg × 8`, `12 reps`, `1m 15s`: one set, in the user's units. */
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
      return formatDuration(set.durationSec ?? 0, 'full')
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
  session_volume: 'Session volume',
  duration: 'Time',
  distance: 'Distance',
}

/** A record's value in the user's units: `112.5 kg`, `12 reps`, `1m 15s`, `5.2 km`. */
export function formatRecordValue(
  type: RecordType,
  value: number,
  units: Pick<UnitPrefs, 'weight' | 'distance'>,
): string {
  switch (type) {
    case 'weight':
      return formatWeight(value, units.weight)
    case 'e1rm':
      return formatWeight(value, units.weight, { maxDecimals: 1 })
    case 'volume':
    case 'session_volume':
      return formatWeight(value, units.weight, { maxDecimals: 0 })
    case 'reps':
      return `${formatNumber(value)} ${value === 1 ? 'rep' : 'reps'}`
    case 'duration':
      return formatDuration(value, 'full')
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

/** A training volume as a number in the user's unit (for `Stat` and `Num`). */
export function volumeIn(kg: number, unit: WeightUnit): number {
  return Math.round(convertWeight(kg, unit))
}

/** `153,185 kg`, or `1.2M kg` once it no longer fits. */
export function formatVolume(kg: number, unit: WeightUnit, compact = false): string {
  const value = convertWeight(kg, unit)
  return `${compact || value >= 1e7 ? formatCompact(value) : formatNumber(value)} ${unit}`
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
  e1rm: { title: 'Estimated 1RM', chart: 'Estimated one-rep max per session', kind: 'weight' },
  topWeight: { title: 'Top set weight', chart: 'Heaviest working set per session', kind: 'weight' },
  volume: { title: 'Volume per session', chart: 'Volume per session', kind: 'weight' },
  bestReps: { title: 'Best set', chart: 'Most reps in one set, per session', kind: 'reps' },
  totalReps: { title: 'Reps per session', chart: 'Total reps per session', kind: 'reps' },
  longestHold: { title: 'Longest hold', chart: 'Longest hold per session', kind: 'time' },
  totalTime: { title: 'Time per session', chart: 'Total time per session', kind: 'time' },
  distance: { title: 'Distance per session', chart: 'Distance per session', kind: 'distance' },
}

/**
 * A change against the previous period as a `Stat` delta: a percentage for
 * amounts, a plain difference for counts. Nothing when there is no previous
 * period to compare with.
 */
export function deltaOf(change: Change | undefined, as: 'percent' | 'count', label?: string): StatDelta | undefined {
  if (!change) return undefined
  if (as === 'count') return { value: change.delta, ...(label ? { label } : {}) }
  if (change.percent === undefined) return undefined
  return { value: change.percent, unit: '%', decimals: Math.abs(change.percent) < 10 ? 1 : 0, ...(label ? { label } : {}) }
}

/** Top of the scale for weekly sets: the band with room above it, widened for anything beyond. */
export function bandScaleMax(muscles: readonly MuscleVolume[]): number {
  const top = muscles.reduce((max, m) => Math.max(max, m.weeklySets), 0)
  return Math.max(24, Math.ceil((top * 1.08) / 4) * 4)
}

/** A duration without its empty parts: `45s`, `1m 20s`, `2m`, `1h 30m`. Chart axes and bar caps. */
export function formatSpan(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const parts = [h > 0 ? `${h}h` : '', m > 0 ? `${m}m` : '', s > 0 && h === 0 ? `${s}s` : ''].filter(Boolean)
  return parts.length > 0 ? parts.join(' ') : '0s'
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

/** A recovery time in round terms: `under an hour`, `14h`, `2d`. The model is not finer than that. */
export function formatHoursAhead(hours: number): string {
  if (hours < 1) return 'under an hour'
  if (hours < 48) return `${Math.round(hours)}h`
  return `${Math.round(hours / 24)}d`
}
