/**
 * Wording and number formatting for the history screens: how a set and a
 * volume are written out in the user's units.
 */
import type { TrackingType, UnitPrefs, WeightUnit, WorkoutSet } from '@/data/types'
import { convertWeight, formatCompact, formatDistance, formatDuration, formatNumber, formatWeight } from '@/ui/format'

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

/** `6,480 kg`, or `54.5K kg` when `compact` and large. */
export function formatVolume(kg: number, unit: WeightUnit, compact = false): string {
  const value = convertWeight(kg, unit)
  return `${compact || value >= 1e7 ? formatCompact(value) : formatNumber(value)} ${unit}`
}
