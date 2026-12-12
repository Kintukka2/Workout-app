// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { ProgressionRule, SetTemplate, SetType } from '@/data/types'
import {
  DEFAULT_PROGRESSION,
  defaultIncrementKg,
  resolveIncrementKg,
  suggestNextSession,
  type PastSession,
  type PastSet,
} from './progression'
import { kgToLb } from './units'

let n = 0
function template(overrides: Partial<SetTemplate> = {}): SetTemplate {
  n += 1
  return { id: `t${n}`, type: 'normal', repsMin: 6, repsMax: 8, ...overrides }
}
const three = (overrides: Partial<SetTemplate> = {}): SetTemplate[] => [
  template(overrides),
  template(overrides),
  template(overrides),
]

/** `session([80, 8], [80, 8], [80, 7])`; a third number is the RPE. */
function session(...sets: ([number, number, number?] | PastSet)[]): PastSession {
  return {
    ts: 0,
    sets: sets.map((s) =>
      Array.isArray(s) ? { type: 'normal' as SetType, weightKg: s[0], reps: s[1], rpe: s[2], done: true } : s,
    ),
  }
}

const weights = (s: { sets: { weightKg?: number }[] }): (number | undefined)[] => s.sets.map((x) => x.weightKg)
const reps = (s: { sets: { reps?: number }[] }): (number | undefined)[] => s.sets.map((x) => x.reps)
const double: ProgressionRule = { kind: 'double' }

describe('increments', () => {
  it('has sensible defaults per equipment', () => {
    expect(defaultIncrementKg('barbell')).toBe(2.5)
    expect(defaultIncrementKg('dumbbell')).toBe(2)
    expect(defaultIncrementKg('machine')).toBe(5)
    expect(defaultIncrementKg('band')).toBe(2.5)
    expect(kgToLb(defaultIncrementKg('barbell', 'lb'))).toBeCloseTo(5, 9)
    expect(kgToLb(defaultIncrementKg('machine', 'lb'))).toBeCloseTo(10, 9)
  })

  it('prefers the user\'s own step', () => {
    expect(resolveIncrementKg('barbell', { barbell: 1 })).toBe(1)
    expect(resolveIncrementKg('barbell', { dumbbell: 1 })).toBe(2.5)
    expect(resolveIncrementKg('barbell', undefined)).toBe(2.5)
    expect(resolveIncrementKg('barbell', { barbell: 0 })).toBe(2.5)
  })

  it('defaults to double progression', () => {
    expect(DEFAULT_PROGRESSION).toEqual({ kind: 'double' })
  })
})

describe('with no history', () => {
  it('starts from the template', () => {
    const result = suggestNextSession({ templates: three({ targetWeightKg: 60 }), rule: double, history: [] })
    expect(result.action).toBe('start')
    expect(result.rule).toBe('double')
    expect(weights(result)).toEqual([60, 60, 60])
    expect(reps(result)).toEqual([6, 6, 6])
    expect(result.sets[0]).toMatchObject({ type: 'normal', repsMin: 6, repsMax: 8 })
    expect(result.reasons[0]).toBe('No history for this exercise yet.')
    expect(result.reasons[1]).toContain('60 kg')
    expect(result.wouldChange).toHaveLength(1)
  })

  it('asks the user to pick a weight when the template has none', () => {
    const result = suggestNextSession({ templates: three(), rule: double, history: [] })
    expect(weights(result)).toEqual([undefined, undefined, undefined])
    expect(result.reasons[1]).toContain('6-8 reps')
  })

  it('ignores sessions that had only warm-ups or unfinished sets', () => {
    const history: PastSession[] = [
      { ts: 0, sets: [{ type: 'warmup', weightKg: 40, reps: 10 }, { type: 'normal', weightKg: 80, reps: 8, done: false }] },
    ]
    expect(suggestNextSession({ templates: three(), rule: double, history }).action).toBe('start')
  })
})

describe('double progression', () => {
  it('adds weight when every set reached the top of the range', () => {
    const result = suggestNextSession({
      templates: three(),
      rule: double,
      history: [session([80, 8], [80, 8], [80, 8])],
    })
    expect(result.action).toBe('add_weight')
    expect(weights(result)).toEqual([82.5, 82.5, 82.5])
    expect(reps(result)).toEqual([6, 6, 6])
    expect(result.reasons[0]).toBe('Last time you got 80 kg for 8, 8, 8: the top of your 6-8 reps range on every set.')
    expect(result.reasons[1]).toBe('So this session is adding 2.5 kg and starting again from 6 reps.')
    expect(result.wouldChange[0]).toBe('If any set had stopped short of 8 reps, the weight would have stayed at 80 kg.')
  })

  it('also adds weight when the top was exceeded', () => {
    const result = suggestNextSession({ templates: three(), rule: double, history: [session([80, 10], [80, 9], [80, 8])] })
    expect(result.action).toBe('add_weight')
  })

  it('holds the weight and adds a rep where the range is not full', () => {
    const result = suggestNextSession({
      templates: three(),
      rule: double,
      history: [session([80, 8], [80, 7], [80, 6])],
    })
    expect(result.action).toBe('add_reps')
    expect(weights(result)).toEqual([80, 80, 80])
    // Sets already at the top stay there; the others aim one higher.
    expect(reps(result)).toEqual([8, 8, 7])
    expect(result.reasons[0]).toBe('Last time you got 80 kg for 8, 7, 6.')
    expect(result.wouldChange[0]).toContain('Reach 8 reps on every set')
    expect(result.wouldChange[1]).toContain('2 sessions in a row')
  })

  it('aims for the bottom of the range after a set fell below it', () => {
    const result = suggestNextSession({ templates: three(), rule: double, history: [session([80, 7], [80, 5], [80, 4])] })
    expect(result.action).toBe('add_reps')
    expect(reps(result)).toEqual([8, 6, 6])
  })

  it('does not add weight when fewer sets were done than planned', () => {
    const result = suggestNextSession({ templates: three(), rule: double, history: [session([80, 8], [80, 8])] })
    expect(result.action).toBe('add_reps')
    expect(weights(result)).toEqual([80, 80, 80])
    expect(reps(result)).toEqual([8, 8, 6])
    expect(result.reasons[1]).toContain('2 of 3 planned sets')
  })

  it('reduces the weight after repeated misses on the first set', () => {
    const history = [session([100, 5], [100, 4], [100, 4]), session([100, 5], [100, 5], [100, 4])]
    const result = suggestNextSession({ templates: three(), rule: double, history })
    expect(result.action).toBe('reduce')
    // 5% of 100 kg, rounded to the 2.5 kg step.
    expect(weights(result)).toEqual([95, 95, 95])
    expect(reps(result)).toEqual([6, 6, 6])
    expect(result.reasons[0]).toContain('under 6 reps at 100 kg for 2 sessions in a row')
    expect(result.reasons[1]).toContain('95 kg')
  })

  it('warns after one miss but does not reduce yet', () => {
    const history = [session([100, 5], [100, 4], [100, 4]), session([97.5, 8], [97.5, 8], [97.5, 8])]
    const result = suggestNextSession({ templates: three(), rule: double, history })
    expect(result.action).toBe('add_reps')
    expect(weights(result)).toEqual([100, 100, 100])
    expect(result.wouldChange[1]).toContain('One more session under 6 reps')
  })

  it('honours the rule\'s own increment, miss count and reduction', () => {
    const rule: ProgressionRule = { kind: 'double', incrementKg: 5, missesBeforeReduce: 1, reducePct: 0.1 }
    const up = suggestNextSession({ templates: three(), rule, history: [session([80, 8], [80, 8], [80, 8])] })
    expect(weights(up)).toEqual([85, 85, 85])
    const down = suggestNextSession({ templates: three(), rule, history: [session([100, 4], [100, 4], [100, 4])] })
    expect(down.action).toBe('reduce')
    expect(weights(down)).toEqual([90, 90, 90])
  })

  it('reduces by at least one step on light weights', () => {
    const history = [session([10, 4], [10, 4]), session([10, 5], [10, 4])]
    const result = suggestNextSession({ templates: [template(), template()], rule: double, history, incrementKg: 2 })
    expect(weights(result)).toEqual([8, 8])
  })

  it('progresses each set from its own weight', () => {
    const result = suggestNextSession({
      templates: three(),
      rule: double,
      history: [session([100, 8], [95, 8], [90, 8])],
    })
    expect(weights(result)).toEqual([102.5, 97.5, 92.5])
    expect(result.reasons[0]).toContain('100 kg x 8, 95 kg x 8, 90 kg x 8')
  })

  it('uses the newest session only', () => {
    const history = [session([80, 7], [80, 7], [80, 6]), session([80, 8], [80, 8], [80, 8])]
    expect(suggestNextSession({ templates: three(), rule: double, history }).action).toBe('add_reps')
  })

  it('treats a fixed rep target as a one-rep-wide range', () => {
    const templates = three({ repsMin: 5, repsMax: 5 })
    const hit = suggestNextSession({ templates, rule: double, history: [session([100, 5], [100, 5], [100, 5])] })
    expect(hit.action).toBe('add_weight')
    expect(hit.reasons[0]).toContain('your 5 reps range')
    const miss = suggestNextSession({ templates, rule: double, history: [session([100, 5], [100, 5], [100, 4])] })
    expect(miss.action).toBe('add_reps')
    expect(reps(miss)).toEqual([5, 5, 5])
  })

  it('uses a pound-sized step and the caller\'s formatter', () => {
    const lb = (kg: number): string => `${Math.round(kgToLb(kg) * 10) / 10} lb`
    const result = suggestNextSession({
      templates: three(),
      rule: double,
      history: [session([102.05828325, 8], [102.05828325, 8], [102.05828325, 8])],
      incrementKg: defaultIncrementKg('barbell', 'lb'),
      formatWeight: lb,
    })
    expect(kgToLb(result.sets[0]!.weightKg!)).toBeCloseTo(230, 2)
    expect(result.reasons[0]).toContain('225 lb for 8, 8, 8')
    expect(result.reasons[1]).toContain('adding 5 lb')
  })

  it('repeats the last session when the template has no rep range', () => {
    const templates = three({ repsMin: undefined, repsMax: undefined })
    const result = suggestNextSession({ templates, rule: double, history: [session([80, 8], [80, 8], [80, 8])] })
    expect(result.action).toBe('repeat')
    expect(weights(result)).toEqual([80, 80, 80])
    expect(reps(result)).toEqual([8, 8, 8])
    expect(result.reasons[0]).toContain('No rep range')
  })

  it('removes assistance instead of adding weight on assisted exercises', () => {
    const result = suggestNextSession({
      templates: three(),
      rule: double,
      history: [session([30, 8], [30, 8], [30, 8])],
      tracking: 'assisted_bodyweight',
      incrementKg: 5,
    })
    expect(result.action).toBe('add_weight')
    expect(weights(result)).toEqual([25, 25, 25])
    expect(result.reasons[1]).toContain('taking 5 kg of assistance off')
    // Assistance never goes negative.
    const nearlyThere = suggestNextSession({
      templates: three(),
      rule: double,
      history: [session([2.5, 8], [2.5, 8], [2.5, 8])],
      tracking: 'assisted_bodyweight',
      incrementKg: 5,
    })
    expect(weights(nearlyThere)).toEqual([0, 0, 0])
  })
})

describe('linear progression', () => {
  const linear: ProgressionRule = { kind: 'linear' }
  const templates = three({ repsMin: 5, repsMax: 5 })

  it('adds weight after a successful session', () => {
    const result = suggestNextSession({ templates, rule: linear, history: [session([100, 5], [100, 5], [100, 5])] })
    expect(result.action).toBe('add_weight')
    expect(result.rule).toBe('linear')
    expect(weights(result)).toEqual([102.5, 102.5, 102.5])
    expect(reps(result)).toEqual([5, 5, 5])
    expect(result.reasons[0]).toContain('You completed every set last time (100 kg for 5, 5, 5)')
  })

  it('repeats the weight after a miss', () => {
    const result = suggestNextSession({ templates, rule: linear, history: [session([100, 5], [100, 5], [100, 3])] })
    expect(result.action).toBe('repeat')
    expect(weights(result)).toEqual([100, 100, 100])
    expect(result.wouldChange[1]).toContain('2 more missed sessions')
  })

  it('counts a skipped set as a miss', () => {
    const result = suggestNextSession({ templates, rule: linear, history: [session([100, 5], [100, 5])] })
    expect(result.action).toBe('repeat')
  })

  it('deloads after three failed sessions at the same weight', () => {
    const fail = (): PastSession => session([100, 5], [100, 4], [100, 3])
    const result = suggestNextSession({ templates, rule: linear, history: [fail(), fail(), fail()] })
    expect(result.action).toBe('deload')
    expect(weights(result)).toEqual([90, 90, 90])
    expect(result.reasons[0]).toContain('3 sessions in a row')
    expect(result.reasons[1]).toContain('90 kg')
  })

  it('does not count failures at a different weight', () => {
    const history = [session([100, 5], [100, 4], [100, 3]), session([100, 4], [100, 4], [100, 3]), session([97.5, 4], [97.5, 4], [97.5, 3])]
    const result = suggestNextSession({ templates, rule: linear, history })
    expect(result.action).toBe('repeat')
    expect(result.wouldChange[1]).toContain('One more missed session')
  })

  it('honours custom increment, failure count and deload size', () => {
    const rule: ProgressionRule = { kind: 'linear', incrementKg: 5, failuresBeforeDeload: 1, deloadPct: 0.2 }
    const up = suggestNextSession({ templates, rule, history: [session([100, 5], [100, 5], [100, 5])] })
    expect(weights(up)).toEqual([105, 105, 105])
    const down = suggestNextSession({ templates, rule, history: [session([100, 5], [100, 5], [100, 2])] })
    expect(down.action).toBe('deload')
    expect(weights(down)).toEqual([80, 80, 80])
  })

  it('always lowers the weight on a deload, even when the percentage rounds to nothing', () => {
    const rule: ProgressionRule = { kind: 'linear', failuresBeforeDeload: 1, deloadPct: 0.01 }
    const result = suggestNextSession({ templates, rule, history: [session([20, 5], [20, 5], [20, 2])] })
    expect(weights(result)).toEqual([17.5, 17.5, 17.5])
  })
})

describe('RPE target', () => {
  const rpe: ProgressionRule = { kind: 'rpe', targetRpe: 8 }
  const templates = three({ repsMin: 5, repsMax: 5 })

  it('raises the weight when the last sets were easier than the target', () => {
    const result = suggestNextSession({ templates, rule: rpe, history: [session([100, 5, 7], [100, 5, 7], [100, 5, 7.5])] })
    // 100 x 5 at RPE 7 is about 127 kg; 5 reps at RPE 8 is 81.1% of that, about 103 kg.
    expect(result.action).toBe('add_weight')
    expect(weights(result)).toEqual([102.5, 102.5, 102.5])
    expect(result.sets.every((s) => s.rpe === 8 && s.reps === 5)).toBe(true)
    expect(result.reasons[0]).toContain('100 kg x 5 at RPE 7')
    expect(result.reasons[1]).toContain('5 reps at RPE 8 is about 81% of that: 102.5 kg.')
  })

  it('lowers the weight when the last sets were harder than the target', () => {
    const result = suggestNextSession({ templates, rule: rpe, history: [session([100, 5, 9.5], [100, 5, 10], [100, 4, 10])] })
    expect(result.action).toBe('reduce')
    expect(result.sets[0]!.weightKg).toBeLessThan(100)
  })

  it('holds when the effort matched the target', () => {
    const result = suggestNextSession({ templates, rule: rpe, history: [session([100, 5, 8], [100, 5, 8], [100, 5, 8])] })
    expect(result.action).toBe('repeat')
    expect(weights(result)).toEqual([100, 100, 100])
  })

  it('caps the change from the last weight', () => {
    const result = suggestNextSession({ templates, rule: rpe, history: [session([100, 12, 6], [100, 12, 6], [100, 12, 6])] })
    expect(weights(result)).toEqual([110, 110, 110])
    expect(result.reasons.at(-1)).toContain('capped at 10%')
    const tight = suggestNextSession({
      templates,
      rule: { kind: 'rpe', targetRpe: 8, maxStepPct: 0.025 },
      history: [session([100, 12, 6], [100, 12, 6], [100, 12, 6])],
    })
    expect(weights(tight)).toEqual([102.5, 102.5, 102.5])
  })

  it('aims for the middle of a rep range', () => {
    const result = suggestNextSession({ templates: three({ repsMin: 6, repsMax: 10 }), rule: rpe, history: [session([80, 8, 8])] })
    expect(result.sets.every((s) => s.reps === 8)).toBe(true)
    expect(weights(result)).toEqual([80, 80, 80])
  })

  it('falls back to double progression when no RPE was logged', () => {
    const result = suggestNextSession({ templates, rule: rpe, history: [session([100, 5], [100, 5], [100, 5])] })
    expect(result.rule).toBe('rpe')
    expect(result.action).toBe('add_weight')
    expect(result.reasons[0]).toContain('No RPE was logged')
    expect(result.sets.every((s) => s.rpe === 8)).toBe(true)
  })

  it('carries the target RPE on a first session', () => {
    const result = suggestNextSession({ templates, rule: rpe, history: [] })
    expect(result.action).toBe('start')
    expect(result.sets.every((s) => s.rpe === 8)).toBe(true)
  })
})

describe('bodyweight progression', () => {
  const templates = three({ repsMin: 8, repsMax: 12 })
  const bw = (...r: number[]): PastSession => session(...r.map((x) => ({ type: 'normal' as SetType, reps: x, done: true })))

  it('adds reps below the top of the range', () => {
    const result = suggestNextSession({
      templates,
      rule: { kind: 'bodyweight' },
      history: [bw(12, 10, 8)],
      tracking: 'bodyweight_reps',
    })
    expect(result.action).toBe('add_reps')
    expect(reps(result)).toEqual([12, 11, 9])
    expect(weights(result)).toEqual([undefined, undefined, undefined])
    expect(result.reasons[0]).toBe('Last time you got 12, 10, 8 reps.')
  })

  it('holds at the top by default', () => {
    const result = suggestNextSession({
      templates,
      rule: { kind: 'bodyweight' },
      history: [bw(12, 12, 12)],
      tracking: 'bodyweight_reps',
    })
    expect(result.action).toBe('repeat')
    expect(reps(result)).toEqual([12, 12, 12])
  })

  it('adds a set at the top when asked, up to the limit', () => {
    const rule: ProgressionRule = { kind: 'bodyweight', atTop: 'add_set', maxSets: 4 }
    const result = suggestNextSession({ templates, rule, history: [bw(12, 12, 12)], tracking: 'bodyweight_reps' })
    expect(result.action).toBe('add_set')
    expect(reps(result)).toEqual([12, 12, 12, 8])
    const four = [...templates, template({ repsMin: 8, repsMax: 12 })]
    const capped = suggestNextSession({ templates: four, rule, history: [bw(12, 12, 12, 12)], tracking: 'bodyweight_reps' })
    expect(capped.action).toBe('repeat')
    expect(capped.sets).toHaveLength(4)
    expect(capped.reasons[1]).toContain('limit of 4 sets')
  })

  it('adds load at the top on exercises that can take it', () => {
    const rule: ProgressionRule = { kind: 'bodyweight', atTop: 'add_load', loadStepKg: 5 }
    const first = suggestNextSession({ templates, rule, history: [bw(12, 12, 12)], tracking: 'weighted_bodyweight' })
    expect(first.action).toBe('add_weight')
    expect(weights(first)).toEqual([5, 5, 5])
    expect(reps(first)).toEqual([8, 8, 8])
    const next = suggestNextSession({
      templates,
      rule,
      history: [session([5, 12], [5, 12], [5, 12])],
      tracking: 'weighted_bodyweight',
    })
    expect(weights(next)).toEqual([10, 10, 10])
  })

  it('never suggests load on exercises that cannot take it', () => {
    const rule: ProgressionRule = { kind: 'bodyweight', atTop: 'add_load' }
    const result = suggestNextSession({ templates, rule, history: [bw(12, 12, 12)], tracking: 'bodyweight_reps' })
    expect(result.action).toBe('repeat')
    expect(weights(result)).toEqual([undefined, undefined, undefined])
  })

  it('applies to unloaded exercises whatever rule is set', () => {
    const result = suggestNextSession({ templates, rule: { kind: 'linear' }, history: [bw(10, 9, 8)], tracking: 'reps_only' })
    expect(result.rule).toBe('bodyweight')
    expect(result.action).toBe('add_reps')
    expect(reps(result)).toEqual([11, 10, 9])
  })
})

describe('timed and distance exercises', () => {
  const hold = (...sec: number[]): PastSession =>
    session(...sec.map((s) => ({ type: 'normal' as SetType, durationSec: s, done: true })))
  const templates = [
    template({ repsMin: undefined, repsMax: undefined, durationSec: 60 }),
    template({ repsMin: undefined, repsMax: undefined, durationSec: 60 }),
  ]

  it('adds time once the planned time is reached', () => {
    const result = suggestNextSession({ templates, rule: double, history: [hold(60, 45)], tracking: 'duration' })
    expect(result.action).toBe('add_time')
    expect(result.sets.map((s) => s.durationSec)).toEqual([65, 60])
    expect(result.reasons[0]).toBe('Last time you held 60s, 45s.')
  })

  it('aims for the planned time when it was missed', () => {
    const result = suggestNextSession({ templates, rule: double, history: [hold(40, 30)], tracking: 'duration' })
    expect(result.action).toBe('repeat')
    expect(result.sets.map((s) => s.durationSec)).toEqual([60, 60])
  })

  it('grows long holds by about five percent', () => {
    const long = [template({ repsMin: undefined, repsMax: undefined, durationSec: 300 })]
    const result = suggestNextSession({ templates: long, rule: double, history: [hold(300)], tracking: 'duration' })
    expect(result.sets[0]?.durationSec).toBe(315)
  })

  it('starts timed work from the template', () => {
    const result = suggestNextSession({ templates, rule: double, history: [], tracking: 'duration' })
    expect(result.action).toBe('start')
    expect(result.sets.map((s) => s.durationSec)).toEqual([60, 60])
  })

  it('repeats carries', () => {
    const carry: PastSession = { ts: 0, sets: [{ type: 'normal', weightKg: 40, distanceM: 30, done: true }] }
    const result = suggestNextSession({
      templates: [template({ repsMin: undefined, repsMax: undefined })],
      rule: double,
      history: [carry],
      tracking: 'weight_distance',
    })
    expect(result.action).toBe('repeat')
    expect(result.sets[0]).toMatchObject({ weightKg: 40, distanceM: 30 })
  })
})

describe('rule off and edge cases', () => {
  it('returns the template untouched when progression is off', () => {
    const templates = three({ targetWeightKg: 70 })
    const result = suggestNextSession({ templates, rule: { kind: 'none' }, history: [session([80, 8], [80, 8], [80, 8])] })
    expect(result.rule).toBe('none')
    expect(result.action).toBe('repeat')
    expect(weights(result)).toEqual([70, 70, 70])
    expect(result.reasons[0]).toContain('Progression is off')
    expect(suggestNextSession({ templates, rule: { kind: 'none' }, history: [] }).action).toBe('start')
  })

  it('handles a template with no working sets', () => {
    const result = suggestNextSession({ templates: [template({ type: 'warmup' })], rule: double, history: [] })
    expect(result.sets).toHaveLength(1)
    expect(result.sets[0]?.type).toBe('warmup')
    expect(result.reasons[0]).toContain('no working sets')
  })

  it('handles an empty template', () => {
    const result = suggestNextSession({ templates: [], rule: double, history: [] })
    expect(result.sets).toEqual([])
    expect(result.action).toBe('start')
  })
})

describe('warm-ups, drop sets and order', () => {
  it('scales warm-ups without a weight to the working weight', () => {
    const templates = [
      template({ type: 'warmup', repsMin: undefined, repsMax: undefined }),
      template({ type: 'warmup', repsMin: undefined, repsMax: undefined }),
      ...three(),
    ]
    const result = suggestNextSession({
      templates,
      rule: double,
      history: [session([100, 8], [100, 8], [100, 8])],
      barKg: 20,
    })
    expect(result.sets.map((s) => s.type)).toEqual(['warmup', 'warmup', 'normal', 'normal', 'normal'])
    // Two-step ramp to 102.5 kg: 50% and 75%.
    expect(weights(result)).toEqual([52.5, 77.5, 102.5, 102.5, 102.5])
    expect(reps(result).slice(0, 2)).toEqual([5, 3])
  })

  it('keeps a warm-up weight written in the template', () => {
    const templates = [template({ type: 'warmup', targetWeightKg: 40, repsMin: 10, repsMax: 10 }), ...three()]
    const result = suggestNextSession({ templates, rule: double, history: [session([100, 8], [100, 8], [100, 8])] })
    expect(result.sets[0]).toMatchObject({ type: 'warmup', weightKg: 40, reps: 10 })
  })

  it('falls back to last time\'s warm-up when the working weight is unknown', () => {
    const templates = [template({ type: 'warmup', repsMin: undefined, repsMax: undefined }), template()]
    const history: PastSession[] = [
      { ts: 0, sets: [{ type: 'warmup', weightKg: 40, reps: 10, done: true }, { type: 'normal', reps: 8, done: true }] },
    ]
    const result = suggestNextSession({ templates, rule: double, history })
    expect(result.sets[0]).toMatchObject({ type: 'warmup', weightKg: 40, reps: 10 })
  })

  it('repeats drop sets from last time in their template position', () => {
    const templates = [template(), template({ type: 'drop', repsMin: undefined, repsMax: undefined })]
    const history: PastSession[] = [
      {
        ts: 0,
        sets: [
          { type: 'normal', weightKg: 60, reps: 8, done: true },
          { type: 'drop', weightKg: 45, reps: 10, done: true },
        ],
      },
    ]
    const result = suggestNextSession({ templates, rule: double, history })
    expect(result.sets.map((s) => s.type)).toEqual(['normal', 'drop'])
    expect(result.sets[0]).toMatchObject({ weightKg: 62.5, reps: 6 })
    expect(result.sets[1]).toMatchObject({ weightKg: 45, reps: 10 })
  })

  it('does not count drop sets or warm-ups as working sets', () => {
    const history: PastSession[] = [
      {
        ts: 0,
        sets: [
          { type: 'warmup', weightKg: 40, reps: 12, done: true },
          { type: 'normal', weightKg: 80, reps: 8, done: true },
          { type: 'drop', weightKg: 60, reps: 12, done: true },
        ],
      },
    ]
    const result = suggestNextSession({ templates: [template()], rule: double, history })
    expect(result.action).toBe('add_weight')
    expect(weights(result)).toEqual([82.5])
  })
})

describe('deload sessions in the history', () => {
  const light = (...sets: [number, number][]): PastSession => ({ ...session(...sets), deload: true })

  it('continues from the last normal session, not from the lighter one', () => {
    const history = [light([72.5, 6], [72.5, 6]), session([80, 8], [80, 8], [80, 8])]
    const result = suggestNextSession({ templates: three(), rule: double, history })
    expect(result.action).toBe('add_weight')
    expect(weights(result)).toEqual([82.5, 82.5, 82.5])
    expect(result.reasons[0]).toBe('The last session was a lighter one, so this picks up from the session before it.')
    expect(result.reasons[1]).toContain('80 kg for 8, 8, 8')
  })

  it('does not count a lighter session as a miss or a failure', () => {
    const miss = (): PastSession => session([100, 5], [100, 4], [100, 4])
    const result = suggestNextSession({ templates: three(), rule: double, history: [light([90, 6], [90, 6]), miss(), miss()] })
    // Two misses in a row still stand, with the deload between then and now ignored.
    expect(result.action).toBe('reduce')
    const linear = suggestNextSession({
      templates: three({ repsMin: 5, repsMax: 5 }),
      rule: { kind: 'linear' },
      history: [light([90, 5], [90, 5]), session([100, 5], [100, 5], [100, 5])],
    })
    expect(linear.action).toBe('add_weight')
    expect(weights(linear)).toEqual([102.5, 102.5, 102.5])
  })

  it('says nothing special when the last session was a normal one', () => {
    const history = [session([80, 8], [80, 8], [80, 8]), light([72.5, 6], [72.5, 6])]
    const result = suggestNextSession({ templates: three(), rule: double, history })
    expect(result.reasons[0]).toContain('Last time you got 80 kg')
  })

  it('falls back to lighter sessions when there is nothing else', () => {
    const result = suggestNextSession({ templates: three(), rule: double, history: [light([70, 6], [70, 6], [70, 6])] })
    expect(result.action).toBe('add_reps')
    expect(weights(result)).toEqual([70, 70, 70])
    expect(result.reasons[0]).toContain('Last time you got 70 kg')
  })

  it('takes warm-ups from the last normal session too', () => {
    const templates = [template({ type: 'warmup', repsMin: undefined, repsMax: undefined }), template()]
    const history: PastSession[] = [
      { ts: 0, deload: true, sets: [{ type: 'warmup', weightKg: 30, reps: 5, done: true }, { type: 'normal', reps: 6, done: true }] },
      { ts: 0, sets: [{ type: 'warmup', weightKg: 40, reps: 10, done: true }, { type: 'normal', reps: 8, done: true }] },
    ]
    const result = suggestNextSession({ templates, rule: double, history })
    expect(result.sets[0]).toMatchObject({ type: 'warmup', weightKg: 40, reps: 10 })
  })
})

describe('program week modifiers', () => {
  it('scales weights on a lighter week and calls it a deload', () => {
    const result = suggestNextSession({
      templates: three(),
      rule: double,
      history: [session([100, 7], [100, 7], [100, 7])],
      intensity: 0.9,
    })
    expect(result.action).toBe('deload')
    expect(weights(result)).toEqual([90, 90, 90])
    expect(result.reasons[0]).toBe('Lighter week: weights are at 90% of the usual suggestion.')
  })

  it('removes and adds working sets', () => {
    const base = { templates: three(), rule: double, history: [session([100, 7], [100, 7], [100, 7])] }
    const fewer = suggestNextSession({ ...base, setDelta: -1 })
    expect(fewer.sets).toHaveLength(2)
    expect(fewer.reasons.at(-1)).toBe('This week drops 1 working set.')
    const one = suggestNextSession({ ...base, setDelta: -5 })
    expect(one.sets).toHaveLength(1)
    const more = suggestNextSession({ ...base, setDelta: 2 })
    expect(more.sets).toHaveLength(5)
    expect(more.sets[4]).toEqual(more.sets[2])
    expect(more.reasons.at(-1)).toBe('This week adds 2 working sets.')
  })
})
