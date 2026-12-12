/**
 * Words for the progression engine: what a rule does in one sentence, and how
 * a suggestion reads on one line. Pure. The engine itself is
 * `@/domain/progression`; nothing here changes what it decides.
 */
import type { ProgressionRule, SetTemplate, TrackingType } from '@/data/types'
import type { ProgressionAction, SuggestedSet } from '@/domain/progression'

export const ACTION_LABELS: Record<ProgressionAction, string> = {
  start: 'First session',
  add_weight: 'Add weight',
  add_reps: 'Add reps',
  add_set: 'Add a set',
  add_time: 'Add time',
  repeat: 'Repeat',
  reduce: 'Reduce',
  deload: 'Lighter',
}

/** True for the actions that ask for more than last time. */
export function isStepUp(action: ProgressionAction): boolean {
  return action === 'add_weight' || action === 'add_reps' || action === 'add_set' || action === 'add_time'
}

const isWorking = (set: Pick<SetTemplate, 'type'>): boolean => set.type === 'normal' || set.type === 'failure'

export interface RuleContext {
  tracking: TrackingType
  /** The exercise's planned sets: the rep range comes from the first working set. */
  sets: readonly SetTemplate[]
  /** Weight step the engine would use when the rule does not set its own, kg. */
  stepKg: number
  /** `2.5 kg`. */
  formatWeight: (kg: number) => string
}

const percent = (fraction: number): string => `${Math.round(fraction * 100)}%`

/**
 * What the engine will do with this rule on this exercise, in one sentence.
 * It follows the engine's own precedence: the way an exercise is tracked
 * overrides the rule where it has to (holds progress in seconds, unloaded
 * work in reps).
 */
export function describeRule(rule: ProgressionRule, context: RuleContext): string {
  const { tracking, sets, stepKg, formatWeight } = context
  const working = sets.filter(isWorking)
  const first = working[0]
  const min = first?.repsMin ?? first?.repsMax
  const max = first?.repsMax ?? first?.repsMin
  const hasRange = working.some((set) => set.repsMin !== undefined || set.repsMax !== undefined)
  const assisted = tracking === 'assisted_bodyweight'

  if (rule.kind === 'none') return 'Off. Every session uses the targets exactly as written.'
  if (working.length === 0) return 'Add a working set to get a suggestion.'
  if (tracking === 'duration' || tracking === 'distance_duration') {
    return 'Timed work: once every set reaches its planned time, about 5% is added.'
  }
  if (tracking === 'weight_distance') return 'Carries repeat the load and distance of the last session.'
  if (!hasRange && rule.kind !== 'rpe') return 'Set a rep range to get progression. Until then the last session repeats.'

  const top = max !== undefined ? `${max}` : 'the top of the range'
  const bottom = min !== undefined ? `${min}` : 'the bottom of the range'
  const restart = min !== undefined && max !== undefined && min !== max ? ` and start again from ${bottom}` : ''

  if (tracking === 'bodyweight_reps' || tracking === 'reps_only' || rule.kind === 'bodyweight') {
    const bodyweight = rule.kind === 'bodyweight' ? rule : { kind: 'bodyweight' as const }
    const unloaded = tracking === 'bodyweight_reps' || tracking === 'reps_only'
    const atTop = bodyweight.atTop === 'add_load' && unloaded ? 'hold' : (bodyweight.atTop ?? 'hold')
    if (atTop === 'add_load') {
      return `Add a rep at a time. When every set reaches ${top}, add ${formatWeight(bodyweight.loadStepKg ?? 2.5)}${restart}.`
    }
    if (atTop === 'add_set') {
      return `Add a rep at a time. When every set reaches ${top}, add a set, up to ${bodyweight.maxSets ?? 5}.`
    }
    return `Add a rep at a time until every set reaches ${top}, then hold there.`
  }

  if (rule.kind === 'linear') {
    const step = formatWeight(rule.incrementKg !== undefined && rule.incrementKg > 0 ? rule.incrementKg : stepKg)
    const change = assisted ? `Take ${step} of assistance off` : `Add ${step}`
    return `${change} after every session where each set reaches ${bottom}. ${rule.failuresBeforeDeload ?? 3} misses in a row: deload ${percent(rule.deloadPct ?? 0.1)}.`
  }

  if (rule.kind === 'rpe' && !assisted) {
    return `Sets the weight so your working sets land at RPE ${rule.targetRpe}, moving at most ${percent(rule.maxStepPct ?? 0.1)} a session.`
  }

  const double = rule.kind === 'double' ? rule : { kind: 'double' as const }
  const step = formatWeight(double.incrementKg !== undefined && double.incrementKg > 0 ? double.incrementKg : stepKg)
  const change = assisted ? `take ${step} of assistance off` : `add ${step}`
  return `Add a rep at a time. When every set reaches ${top}, ${change}${restart}.`
}

export interface SuggestionFormatters {
  weight: (kg: number) => string
  duration: (sec: number) => string
  distance: (m: number) => string
}

const allEqual = <T>(values: readonly T[]): boolean => values.every((value) => value === values[0])

/**
 * The working sets of a suggestion on one line.
 * `4 × 6 · 82.5 kg`, `8, 8, 7 · 80 kg`, `80 kg × 8, 75 kg × 8`, `3 × 12`, `3 × 50s`.
 */
export function suggestionText(sets: readonly SuggestedSet[], tracking: TrackingType, fmt: SuggestionFormatters): string {
  const working = sets.filter((set) => set.type !== 'warmup')
  if (working.length === 0) return 'No working sets'

  const count = (values: readonly string[]): string =>
    allEqual(values) ? `${values.length} × ${values[0]}` : values.join(', ')

  if (tracking === 'duration') {
    return count(working.map((set) => (set.durationSec !== undefined ? fmt.duration(set.durationSec) : '–')))
  }
  if (tracking === 'distance_duration') {
    return count(
      working.map((set) =>
        [
          set.distanceM !== undefined ? fmt.distance(set.distanceM) : undefined,
          set.durationSec !== undefined ? fmt.duration(set.durationSec) : undefined,
        ]
          .filter((part) => part !== undefined)
          .join(' in ') || '–',
      ),
    )
  }
  if (tracking === 'weight_distance') {
    const distances = count(working.map((set) => (set.distanceM !== undefined ? fmt.distance(set.distanceM) : '–')))
    const weight = working[0]?.weightKg
    return weight !== undefined && weight > 0 && allEqual(working.map((set) => set.weightKg))
      ? `${distances} · ${fmt.weight(weight)}`
      : distances
  }

  const reps = working.map((set) => (set.reps !== undefined ? String(set.reps) : '–'))
  const weights = working.map((set) => (set.weightKg !== undefined && set.weightKg > 0 ? set.weightKg : undefined))
  const loaded = weights.some((weight) => weight !== undefined)
  if (!loaded) return count(reps)
  if (allEqual(weights)) return `${count(reps)} · ${fmt.weight(weights[0] as number)}`
  return weights.map((weight, index) => `${weight !== undefined ? fmt.weight(weight) : '–'} × ${reps[index]}`).join(', ')
}

/** The load of the first working set of a suggestion, when it has one. */
export function suggestedWeightKg(sets: readonly SuggestedSet[]): number | undefined {
  const weight = sets.find((set) => set.type !== 'warmup')?.weightKg
  return weight !== undefined && weight > 0 ? weight : undefined
}
