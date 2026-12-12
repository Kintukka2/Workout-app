/**
 * Wording and number formatting for the history screens: how a set, a volume
 * and a length of time are written out in the user's units.
 *
 * The same rules as on the stats screens: a value that was typed prints as
 * typed, a volume is never shortened in text, and time is hours and minutes.
 */
import type { TrackingType, UnitPrefs, WeightUnit, WorkoutSet } from '@/data/types'
import { describeDuration } from '@/domain/dates'
import { convertWeight, formatDistance, formatDuration, formatNumber, formatWeight } from '@/ui/format'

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

/**
 * `6,480 kg`: a volume in full, whatever its size, so volumes compare by
 * their digits. Only past ten million does it turn to `12.3M kg`.
 */
export function formatVolume(kg: number, unit: WeightUnit): string {
  const value = convertWeight(kg, unit)
  return `${value >= 1e7 ? `${formatNumber(value / 1e6, { decimals: 1 })}M` : formatNumber(value)} ${unit}`
}

/** Sets credited to a muscle, where a helper counts half: always one decimal, so a column of them lines up. */
export function formatSets(sets: number): string {
  return formatNumber(sets, { decimals: 1 })
}
