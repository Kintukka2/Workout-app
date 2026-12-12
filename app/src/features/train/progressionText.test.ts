import { describe, expect, it } from 'vitest'
import type { SetTemplate } from '@/data/types'
import type { SuggestedSet } from '@/domain/progression'
import { makeSetTemplate } from '@/test/factories'
import { describeRule, isStepUp, suggestedWeightKg, suggestionText, type RuleContext } from './progressionText'

const fmt = {
  weight: (kg: number) => `${kg} kg`,
  duration: (sec: number) => `${sec}s`,
  distance: (m: number) => `${m} m`,
}

const sets = (min: number | undefined, max: number | undefined, count = 3): SetTemplate[] =>
  Array.from({ length: count }, () => makeSetTemplate({ repsMin: min, repsMax: max }))

const context = (overrides: Partial<RuleContext> = {}): RuleContext => ({
  tracking: 'weight_reps',
  sets: sets(6, 8),
  stepKg: 2.5,
  formatWeight: fmt.weight,
  ...overrides,
})

describe('describeRule', () => {
  it('explains double progression with the range and the step', () => {
    expect(describeRule({ kind: 'double' }, context())).toBe(
      'Add a rep at a time. When every set reaches 8, add 2.5 kg and start again from 6.',
    )
    // The rule's own step wins over the equipment's.
    expect(describeRule({ kind: 'double', incrementKg: 1.25 }, context())).toContain('add 1.25 kg')
    // A fixed rep target has nowhere to start again from.
    expect(describeRule({ kind: 'double' }, context({ sets: sets(5, 5) }))).toBe('Add a rep at a time. When every set reaches 5, add 2.5 kg.')
  })

  it('explains linear progression with its deload', () => {
    expect(describeRule({ kind: 'linear' }, context({ sets: sets(5, 5) }))).toBe(
      'Add 2.5 kg after every session where each set reaches 5. 3 misses in a row: deload 10%.',
    )
    expect(describeRule({ kind: 'linear', incrementKg: 5, failuresBeforeDeload: 2, deloadPct: 0.15 }, context({ sets: sets(5, 5) }))).toBe(
      'Add 5 kg after every session where each set reaches 5. 2 misses in a row: deload 15%.',
    )
  })

  it('explains the RPE rule', () => {
    expect(describeRule({ kind: 'rpe', targetRpe: 8 }, context())).toBe(
      'Sets the weight so your working sets land at RPE 8, moving at most 10% a session.',
    )
  })

  it('explains the bodyweight rule by what happens at the top', () => {
    const bodyweight = context({ tracking: 'weighted_bodyweight', sets: sets(6, 10) })
    expect(describeRule({ kind: 'bodyweight' }, bodyweight)).toBe('Add a rep at a time until every set reaches 10, then hold there.')
    expect(describeRule({ kind: 'bodyweight', atTop: 'add_load', loadStepKg: 5 }, bodyweight)).toBe(
      'Add a rep at a time. When every set reaches 10, add 5 kg and start again from 6.',
    )
    expect(describeRule({ kind: 'bodyweight', atTop: 'add_set', maxSets: 6 }, bodyweight)).toBe(
      'Add a rep at a time. When every set reaches 10, add a set, up to 6.',
    )
  })

  it('follows the engine where the way an exercise is tracked overrides the rule', () => {
    // Unloaded exercises progress in reps whatever the rule, and cannot add load.
    const unloaded = context({ tracking: 'bodyweight_reps', sets: sets(8, 15) })
    expect(describeRule({ kind: 'double' }, unloaded)).toBe('Add a rep at a time until every set reaches 15, then hold there.')
    expect(describeRule({ kind: 'bodyweight', atTop: 'add_load' }, unloaded)).toBe('Add a rep at a time until every set reaches 15, then hold there.')
    // Timed exercises progress in seconds.
    expect(describeRule({ kind: 'linear' }, context({ tracking: 'duration', sets: [makeSetTemplate({ durationSec: 45 })] }))).toMatch(/^Timed work/)
    expect(describeRule({ kind: 'double' }, context({ tracking: 'weight_distance' }))).toMatch(/^Carries repeat/)
    // Assisted work gets harder by removing assistance, and never uses the RPE rule.
    const assisted = context({ tracking: 'assisted_bodyweight' })
    expect(describeRule({ kind: 'double' }, assisted)).toContain('take 2.5 kg of assistance off')
    expect(describeRule({ kind: 'rpe', targetRpe: 8 }, assisted)).toContain('take 2.5 kg of assistance off')
  })

  it('says so when there is nothing to progress', () => {
    expect(describeRule({ kind: 'none' }, context())).toMatch(/^Off\./)
    expect(describeRule({ kind: 'double' }, context({ sets: [] }))).toBe('Add a working set to get a suggestion.')
    expect(describeRule({ kind: 'double' }, context({ sets: [makeSetTemplate({ type: 'warmup' })] }))).toBe('Add a working set to get a suggestion.')
    expect(describeRule({ kind: 'double' }, context({ sets: sets(undefined, undefined) }))).toMatch(/^Set a rep range/)
    // The RPE rule works from effort alone.
    expect(describeRule({ kind: 'rpe', targetRpe: 7.5 }, context({ sets: sets(undefined, undefined) }))).toContain('RPE 7.5')
  })
})

describe('suggestionText', () => {
  const set = (overrides: Partial<SuggestedSet>): SuggestedSet => ({ type: 'normal', ...overrides })

  it('folds equal sets into a count and names the load once', () => {
    const working = [set({ weightKg: 82.5, reps: 6 }), set({ weightKg: 82.5, reps: 6 }), set({ weightKg: 82.5, reps: 6 })]
    expect(suggestionText(working, 'weight_reps', fmt)).toBe('3 × 6 · 82.5 kg')
  })

  it('lists the reps when they differ, and each set when the loads differ', () => {
    expect(suggestionText([set({ weightKg: 80, reps: 8 }), set({ weightKg: 80, reps: 7 })], 'weight_reps', fmt)).toBe('8, 7 · 80 kg')
    expect(suggestionText([set({ weightKg: 80, reps: 8 }), set({ weightKg: 75, reps: 8 })], 'weight_reps', fmt)).toBe('80 kg × 8, 75 kg × 8')
  })

  it('leaves warm-ups out and copes with sets that have no load yet', () => {
    const sets_ = [set({ type: 'warmup', weightKg: 40, reps: 10 }), set({ reps: 8 }), set({ reps: 8 })]
    expect(suggestionText(sets_, 'weight_reps', fmt)).toBe('2 × 8')
    expect(suggestionText([set({ type: 'warmup', reps: 5 })], 'weight_reps', fmt)).toBe('No working sets')
  })

  it('reads timed and distance work in their own units', () => {
    expect(suggestionText([set({ durationSec: 50 }), set({ durationSec: 50 })], 'duration', fmt)).toBe('2 × 50s')
    expect(suggestionText([set({ durationSec: 50 }), set({ durationSec: 45 })], 'duration', fmt)).toBe('50s, 45s')
    expect(suggestionText([set({ distanceM: 2000, durationSec: 600 })], 'distance_duration', fmt)).toBe('1 × 2000 m in 600s')
    expect(suggestionText([set({ weightKg: 60, distanceM: 20 }), set({ weightKg: 60, distanceM: 20 })], 'weight_distance', fmt)).toBe('2 × 20 m · 60 kg')
  })
})

describe('helpers', () => {
  it('knows which actions ask for more', () => {
    expect(isStepUp('add_weight')).toBe(true)
    expect(isStepUp('add_reps')).toBe(true)
    expect(isStepUp('repeat')).toBe(false)
    expect(isStepUp('deload')).toBe(false)
    expect(isStepUp('start')).toBe(false)
  })

  it('finds the load of the first working set', () => {
    expect(suggestedWeightKg([{ type: 'warmup', weightKg: 40 }, { type: 'normal', weightKg: 80 }])).toBe(80)
    expect(suggestedWeightKg([{ type: 'normal', reps: 10 }])).toBeUndefined()
    expect(suggestedWeightKg([])).toBeUndefined()
  })
})
