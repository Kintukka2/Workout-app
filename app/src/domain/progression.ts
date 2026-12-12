/**
 * The progression engine: given a routine exercise's planned sets, its rule and
 * what was actually lifted in past sessions, suggest the sets for the next
 * session and explain the suggestion in plain English.
 *
 * Rules (see `ProgressionRule` in `@/data/types`)
 * - `double`     add reps inside the range; at the top on every set, add weight
 * - `linear`     add weight every session the target reps are met
 * - `rpe`        choose the weight that should land the target reps at a target RPE
 * - `bodyweight` add reps (or seconds); at the top add load or a set
 * - `none`       repeat the template
 *
 * The tracking type of the exercise overrides the rule where it has to:
 * timed exercises progress in seconds, unloaded ones in reps, and assisted
 * exercises progress by removing assistance.
 *
 * Pure: no storage, no clock. `activeWorkout.startFromRoutine()` calls it.
 */
import type {
  BodyweightProgressionRule,
  DoubleProgressionRule,
  EquipmentId,
  LinearProgressionRule,
  ProgressionKind,
  ProgressionRule,
  RpeProgressionRule,
  SetTemplate,
  SetType,
  TrackingType,
  Ts,
  WeightUnit,
} from '@/data/types'
import { estimate1RM, weightForReps } from './e1rm'
import { clamp, lbToKg, round, roundToStep } from './units'
import { generateWarmupSets } from './warmup'

/** A set as it was performed. `WorkoutSet` fits. A set with `done: false` is ignored. */
export interface PastSet {
  type: SetType
  weightKg?: number
  reps?: number
  rpe?: number
  durationSec?: number
  distanceM?: number
  done?: boolean
}

/** One earlier session of the exercise. `ExerciseHistoryEntry` maps to `{ ts: startedAt, sets }`. */
export interface PastSession {
  ts: Ts
  sets: readonly PastSet[]
  /** The session was a deliberate lighter one. It is skipped: progression continues from the last normal session. */
  deload?: boolean
}

export interface SuggestedSet {
  type: SetType
  weightKg?: number
  /** Reps to aim for. */
  reps?: number
  /** The planned range the target sits in. */
  repsMin?: number
  repsMax?: number
  rpe?: number
  durationSec?: number
  distanceM?: number
}

export type ProgressionAction =
  /** No history: targets come from the template. */
  | 'start'
  | 'add_weight'
  | 'add_reps'
  | 'add_set'
  | 'add_time'
  /** Same as last time. */
  | 'repeat'
  /** Weight lowered because the range was missed. */
  | 'reduce'
  /** A planned or triggered lighter session. */
  | 'deload'

export interface ProgressionSuggestion {
  /** Suggested sets in template order, warm-ups included. */
  sets: SuggestedSet[]
  action: ProgressionAction
  /** Why, in plain English, most important first. */
  reasons: string[]
  /** What would have to be different for the suggestion to change. */
  wouldChange: string[]
  /** The rule that was applied (after any override by tracking type). */
  rule: ProgressionKind
}

export interface ProgressionInput {
  /** The planned sets from the routine. */
  templates: readonly SetTemplate[]
  rule: ProgressionRule
  /** Earlier sessions of this exercise, newest first. */
  history: readonly PastSession[]
  /** Default `weight_reps`. */
  tracking?: TrackingType
  /** Smallest weight step for the exercise's equipment. Default 2.5. See `defaultIncrementKg()`. */
  incrementKg?: number
  /** Empty-bar weight, used to scale warm-up sets that have no weight of their own. Default 0 (no bar). */
  barKg?: number
  /** Formats weights inside the explanations. Default `80 kg`. Pass the UI formatter to respect units. */
  formatWeight?: (kg: number) => string
  /** Program-week multiplier on suggested weights (0.9 for a lighter week). Default 1. */
  intensity?: number
  /** Program-week change to the number of working sets. Default 0. */
  setDelta?: number
}

const KG_STEPS: Partial<Record<EquipmentId, number>> = {
  barbell: 2.5,
  ez_bar: 2.5,
  trap_bar: 2.5,
  smith: 2.5,
  dumbbell: 2,
  kettlebell: 4,
  machine: 5,
  cable: 2.5,
  plate: 2.5,
  bodyweight: 2.5,
  medicine_ball: 1,
}

const LB_STEPS: Partial<Record<EquipmentId, number>> = {
  barbell: 5,
  ez_bar: 5,
  trap_bar: 5,
  smith: 5,
  dumbbell: 5,
  kettlebell: 10,
  machine: 10,
  cable: 5,
  plate: 5,
  bodyweight: 5,
  medicine_ball: 2,
}

/**
 * Smallest sensible weight step for a kind of equipment, in kg. With `'lb'`
 * the step is a round number of pounds (5 lb for a barbell) converted to kg.
 */
export function defaultIncrementKg(equipment: EquipmentId, unit: WeightUnit = 'kg'): number {
  return unit === 'lb' ? lbToKg(LB_STEPS[equipment] ?? 5) : (KG_STEPS[equipment] ?? 2.5)
}

/** The user's step for the equipment if they set one, else the default. */
export function resolveIncrementKg(
  equipment: EquipmentId,
  overrides: Partial<Record<EquipmentId, number>> | undefined,
  unit: WeightUnit = 'kg',
): number {
  const override = overrides?.[equipment]
  return override !== undefined && override > 0 ? override : defaultIncrementKg(equipment, unit)
}

/** Default rule for new routine exercises. */
export const DEFAULT_PROGRESSION: ProgressionRule = { kind: 'double' }

// ---------------------------------------------------------------------------

interface Plan {
  min?: number
  max?: number
}

interface Outcome {
  working: SuggestedSet[]
  action: ProgressionAction
  reasons: string[]
  wouldChange: string[]
  rule: ProgressionKind
}

interface Ctx {
  /** Working-set templates. */
  templates: readonly SetTemplate[]
  /** Sessions that have at least one working set, newest first, reduced to their working sets. */
  sessions: readonly (readonly PastSet[])[]
  step: number
  fmt: (kg: number) => string
  /** +1 when more weight is harder, -1 for assisted exercises. */
  direction: 1 | -1
  tracking: TrackingType
}

const WEIGHT_EPS = 1e-6

const isWorking = (set: PastSet): boolean =>
  set.done !== false && (set.type === 'normal' || set.type === 'failure')

const isWorkingTemplate = (t: SetTemplate): boolean => t.type === 'normal' || t.type === 'failure'

function planFor(template: SetTemplate, last?: PastSet): Plan {
  const min = template.repsMin ?? template.repsMax ?? last?.reps
  const max = template.repsMax ?? template.repsMin ?? last?.reps
  return { min, max }
}

function rangeText(plan: Plan): string {
  if (plan.min === undefined || plan.max === undefined) return 'the target reps'
  return plan.min === plan.max ? `${plan.max} reps` : `${plan.min}-${plan.max} reps`
}

const sameWeight = (a: number | undefined, b: number | undefined): boolean =>
  Math.abs((a ?? 0) - (b ?? 0)) < 0.01

/** `80 kg for 8, 8, 7` when every set used one weight, else `80 kg x 8, 75 kg x 8`. */
function describeSets(sets: readonly PastSet[], fmt: (kg: number) => string): string {
  if (sets.length === 0) return 'no sets'
  const first = sets[0] as PastSet
  const uniform = sets.every((s) => sameWeight(s.weightKg, first.weightKg))
  const reps = sets.map((s) => String(s.reps ?? 0)).join(', ')
  if (first.weightKg === undefined || !(first.weightKg > 0)) return `${reps} reps`
  if (uniform) return `${fmt(first.weightKg)} for ${reps}`
  return sets.map((s) => `${fmt(s.weightKg ?? 0)} x ${s.reps ?? 0}`).join(', ')
}

function baseSuggestion(template: SetTemplate, plan: Plan): SuggestedSet {
  const out: SuggestedSet = { type: template.type }
  if (plan.min !== undefined) out.repsMin = plan.min
  if (plan.max !== undefined) out.repsMax = plan.max
  if (template.targetRpe !== undefined) out.rpe = template.targetRpe
  if (template.durationSec !== undefined) out.durationSec = template.durationSec
  if (template.distanceM !== undefined) out.distanceM = template.distanceM
  return out
}

function withWeight(set: SuggestedSet, weightKg: number | undefined): SuggestedSet {
  if (weightKg !== undefined && Number.isFinite(weightKg)) set.weightKg = Math.max(0, round(weightKg, 3))
  return set
}

/** Weight to start set `i` from: what was used last time on that set, else the last set, else the plan. */
function baseWeight(ctx: Ctx, last: readonly PastSet[] | undefined, i: number): number | undefined {
  const template = ctx.templates[i] as SetTemplate
  if (!last || last.length === 0) return template.targetWeightKg
  return last[i]?.weightKg ?? last[last.length - 1]?.weightKg ?? template.targetWeightKg
}

function start(ctx: Ctx, rule: ProgressionKind): Outcome {
  const working = ctx.templates.map((template) => {
    const plan = planFor(template)
    const set = baseSuggestion(template, plan)
    if (plan.min !== undefined) set.reps = plan.min
    return withWeight(set, template.targetWeightKg)
  })
  const first = ctx.templates[0]
  const reasons = ['No history for this exercise yet.']
  if (first?.targetWeightKg !== undefined && first.targetWeightKg > 0) {
    reasons.push(`Starting from the routine's target of ${ctx.fmt(first.targetWeightKg)}.`)
  } else if (first && isLoaded(ctx.tracking)) {
    reasons.push(
      `Pick a weight you can move for ${rangeText(planFor(first))} with one or two reps left in the tank.`,
    )
  }
  return {
    working,
    action: 'start',
    reasons,
    wouldChange: ['Once a session is logged, the next targets come from what you actually did.'],
    rule,
  }
}

function isLoaded(tracking: TrackingType): boolean {
  return tracking === 'weight_reps' || tracking === 'weighted_bodyweight' || tracking === 'assisted_bodyweight'
}

const loadWord = (ctx: Ctx): string => (ctx.direction === -1 ? 'assistance' : 'weight')

/** "adding 2.5 kg" or, for assisted work, "taking 5 kg of assistance off". */
function harderText(ctx: Ctx, step: number): string {
  return ctx.direction === -1 ? `taking ${ctx.fmt(step)} of assistance off` : `adding ${ctx.fmt(step)}`
}

// --- double progression ------------------------------------------------------

function doubleProgression(ctx: Ctx, rule: DoubleProgressionRule): Outcome {
  const last = ctx.sessions[0]
  if (!last) return start(ctx, 'double')
  const step = rule.incrementKg !== undefined && rule.incrementKg > 0 ? rule.incrementKg : ctx.step
  const missesBeforeReduce = Math.max(1, rule.missesBeforeReduce ?? 2)
  const reducePct = rule.reducePct ?? 0.05
  const plans = ctx.templates.map((t, i) => planFor(t, last[i] ?? last[last.length - 1]))
  const firstPlan = plans[0] as Plan
  const firstLast = last[0] as PastSet
  const weight = firstLast.weightKg

  const reachedTop = plans.every((plan, i) => {
    const done = last[i]
    return done !== undefined && plan.max !== undefined && (done.reps ?? 0) >= plan.max
  })

  // A session is a miss when its first working set fell under the bottom of the range.
  const isMiss = (session: readonly PastSet[]): boolean => {
    const first = session[0]
    return (
      first !== undefined &&
      firstPlan.min !== undefined &&
      sameWeight(first.weightKg, weight) &&
      (first.reps ?? 0) < firstPlan.min
    )
  }
  let misses = 0
  for (const session of ctx.sessions) {
    if (!isMiss(session)) break
    misses += 1
  }

  const lastText = describeSets(last, ctx.fmt)
  const hasWeight = weight !== undefined && weight > 0

  if (reachedTop) {
    const working = ctx.templates.map((template, i) => {
      const plan = plans[i] as Plan
      const set = baseSuggestion(template, plan)
      if (plan.min !== undefined) set.reps = plan.min
      const base = baseWeight(ctx, last, i)
      return withWeight(set, base === undefined ? undefined : base + ctx.direction * step)
    })
    return {
      working,
      action: 'add_weight',
      reasons: [
        `Last time you got ${lastText}: the top of your ${rangeText(firstPlan)} range on every set.`,
        `So this session is ${harderText(ctx, step)} and starting again from ${firstPlan.min ?? firstPlan.max} reps.`,
      ],
      wouldChange: [
        `If any set had stopped short of ${firstPlan.max} reps, the ${loadWord(ctx)} would have stayed${hasWeight ? ` at ${ctx.fmt(weight)}` : ' the same'}.`,
      ],
      rule: 'double',
    }
  }

  if (misses >= missesBeforeReduce && hasWeight) {
    const cut = Math.max(step, roundToStep(weight * reducePct, step))
    const working = ctx.templates.map((template, i) => {
      const plan = plans[i] as Plan
      const set = baseSuggestion(template, plan)
      if (plan.min !== undefined) set.reps = plan.min
      const base = baseWeight(ctx, last, i)
      return withWeight(set, base === undefined ? undefined : base - ctx.direction * cut)
    })
    const next = (working[0] as SuggestedSet).weightKg ?? 0
    return {
      working,
      action: 'reduce',
      reasons: [
        `The first set has been under ${firstPlan.min} reps at ${ctx.fmt(weight)} for ${misses} sessions in a row.`,
        `${ctx.direction === -1 ? 'Adding assistance' : 'Dropping'} to ${ctx.fmt(next)} to get back inside the ${rangeText(firstPlan)} range.`,
      ],
      wouldChange: [`Reaching ${firstPlan.min} reps on the first set would have kept the ${loadWord(ctx)} where it was.`],
      rule: 'double',
    }
  }

  const working = ctx.templates.map((template, i) => {
    const plan = plans[i] as Plan
    const set = baseSuggestion(template, plan)
    const done = last[i]
    if (plan.min !== undefined && plan.max !== undefined) {
      set.reps = done ? clamp((done.reps ?? 0) + 1, plan.min, plan.max) : plan.min
    } else if (done?.reps !== undefined) {
      set.reps = done.reps
    }
    return withWeight(set, baseWeight(ctx, last, i))
  })
  const wouldChange = [
    `Reach ${firstPlan.max} reps on every set and the next session is ${harderText(ctx, step)}.`,
  ]
  if (hasWeight && firstPlan.min !== undefined) {
    const remaining = missesBeforeReduce - misses
    wouldChange.push(
      misses > 0
        ? `${remaining === 1 ? 'One more session' : `${remaining} more sessions`} under ${firstPlan.min} reps on the first set and the ${loadWord(ctx)} ${ctx.direction === -1 ? 'goes up' : 'comes down'} by about ${Math.round(reducePct * 100)}%.`
        : `Falling under ${firstPlan.min} reps on the first set ${missesBeforeReduce} sessions in a row ${ctx.direction === -1 ? 'adds assistance' : 'lowers the weight'} by about ${Math.round(reducePct * 100)}%.`,
    )
  }
  const fewerSets = last.length < ctx.templates.length
  return {
    working,
    action: 'add_reps',
    reasons: [
      `Last time you got ${lastText}.`,
      fewerSets
        ? `That was ${last.length} of ${ctx.templates.length} planned sets, so the ${loadWord(ctx)} stays put until all of them reach ${firstPlan.max} reps.`
        : `Staying${hasWeight ? ` at ${ctx.fmt(weight)}` : ' there'} and aiming for one more rep on each set still under ${firstPlan.max}.`,
    ],
    wouldChange,
    rule: 'double',
  }
}

// --- linear ------------------------------------------------------------------

function linearProgression(ctx: Ctx, rule: LinearProgressionRule): Outcome {
  const last = ctx.sessions[0]
  if (!last) return start(ctx, 'linear')
  const step = rule.incrementKg !== undefined && rule.incrementKg > 0 ? rule.incrementKg : ctx.step
  const failuresBeforeDeload = Math.max(1, rule.failuresBeforeDeload ?? 3)
  const deloadPct = rule.deloadPct ?? 0.1
  const plans = ctx.templates.map((t, i) => planFor(t, last[i] ?? last[last.length - 1]))
  const target = (i: number): number | undefined => (plans[i] as Plan).min
  const firstTarget = target(0)
  const weight = (last[0] as PastSet).weightKg
  const hasWeight = weight !== undefined && weight > 0

  const succeeded = (session: readonly PastSet[]): boolean =>
    ctx.templates.every((_, i) => {
      const done = session[i]
      const goal = target(i)
      return done !== undefined && (goal === undefined || (done.reps ?? 0) >= goal)
    })

  const build = (delta: (base: number) => number): SuggestedSet[] =>
    ctx.templates.map((template, i) => {
      const plan = plans[i] as Plan
      const set = baseSuggestion(template, plan)
      if (plan.min !== undefined) set.reps = plan.min
      const base = baseWeight(ctx, last, i)
      return withWeight(set, base === undefined ? undefined : delta(base))
    })

  const lastText = describeSets(last, ctx.fmt)

  if (succeeded(last)) {
    return {
      working: build((base) => base + ctx.direction * step),
      action: 'add_weight',
      reasons: [
        `You completed every set last time (${lastText}).`,
        `Linear progression is ${harderText(ctx, step)} after each successful session.`,
      ],
      wouldChange: [`Missing ${firstTarget ?? 'the target'} reps on any set would have repeated the same ${loadWord(ctx)} instead.`],
      rule: 'linear',
    }
  }

  let failures = 0
  for (const session of ctx.sessions) {
    if (succeeded(session) || !sameWeight((session[0] as PastSet).weightKg, weight)) break
    failures += 1
  }

  if (failures >= failuresBeforeDeload && hasWeight) {
    const lighter = Math.min(weight - step, roundToStep(weight * (1 - deloadPct), step))
    const cut = weight - lighter
    const working = build((base) => base - ctx.direction * cut)
    return {
      working,
      action: 'deload',
      reasons: [
        `You have missed your reps at ${ctx.fmt(weight)} ${failures} sessions in a row.`,
        `Deloading about ${Math.round(deloadPct * 100)}% to ${ctx.fmt((working[0] as SuggestedSet).weightKg ?? 0)} to build back up.`,
      ],
      wouldChange: [`Completing every set at ${ctx.fmt(weight)} would have moved the ${loadWord(ctx)} up instead.`],
      rule: 'linear',
    }
  }

  const remaining = failuresBeforeDeload - failures
  return {
    working: build((base) => base),
    action: 'repeat',
    reasons: [
      `Last time you got ${lastText}, short of ${firstTarget ?? 'the target'} reps on at least one set.`,
      `Repeating the same ${loadWord(ctx)}.`,
    ],
    wouldChange: [
      `Complete every set and the next session is ${harderText(ctx, step)}.`,
      `${remaining === 1 ? 'One more missed session' : `${remaining} more missed sessions`} at this ${loadWord(ctx)} triggers a ${Math.round(deloadPct * 100)}% deload.`,
    ],
    rule: 'linear',
  }
}

// --- RPE target --------------------------------------------------------------

function rpeProgression(ctx: Ctx, rule: RpeProgressionRule): Outcome {
  const last = ctx.sessions[0]
  if (!last) {
    const outcome = start(ctx, 'rpe')
    for (const set of outcome.working) set.rpe = rule.targetRpe
    return outcome
  }
  const targetRpe = clamp(rule.targetRpe, 6, 10)
  const maxStepPct = rule.maxStepPct ?? 0.1

  let top: PastSet | undefined
  let topE1rm = 0
  for (const set of last) {
    if (set.rpe === undefined || !((set.weightKg ?? 0) > 0) || !((set.reps ?? 0) > 0)) continue
    const e1rm = estimate1RM(set.weightKg ?? 0, set.reps ?? 0, { rpe: set.rpe })
    if (e1rm > topE1rm) {
      topE1rm = e1rm
      top = set
    }
  }

  if (!top) {
    const fallback = doubleProgression(ctx, { kind: 'double' })
    for (const set of fallback.working) set.rpe = targetRpe
    return {
      ...fallback,
      reasons: ['No RPE was logged last time, so this falls back to double progression.', ...fallback.reasons],
      wouldChange: ['Log an RPE on your working sets and the weight is set from your target effort.', ...fallback.wouldChange],
      rule: 'rpe',
    }
  }

  const best: PastSet = top
  const plans = ctx.templates.map((t, i) => planFor(t, last[i] ?? best))
  let capped = false
  const working = ctx.templates.map((template, i) => {
    const plan = plans[i] as Plan
    const set = baseSuggestion(template, plan)
    const reps =
      plan.min !== undefined && plan.max !== undefined ? Math.round((plan.min + plan.max) / 2) : (best.reps ?? 1)
    set.reps = reps
    set.rpe = targetRpe
    const base = last[i]?.weightKg ?? best.weightKg ?? 0
    const ideal = weightForReps(topE1rm, reps, { rpe: targetRpe })
    const bounded = clamp(ideal, base * (1 - maxStepPct), base * (1 + maxStepPct))
    if (Math.abs(bounded - ideal) > WEIGHT_EPS) capped = true
    return withWeight(set, roundToStep(bounded, ctx.step))
  })

  const firstSet = working[0] as SuggestedSet
  const next = firstSet.weightKg ?? 0
  const base = (last[0] as PastSet).weightKg ?? best.weightKg ?? 0
  const action: ProgressionAction =
    next > base + WEIGHT_EPS ? 'add_weight' : next < base - WEIGHT_EPS ? 'reduce' : 'repeat'
  const share = Math.round((weightForReps(topE1rm, firstSet.reps ?? 1, { rpe: targetRpe }) / topE1rm) * 100)
  const reasons = [
    `Your best set last time was ${ctx.fmt(best.weightKg ?? 0)} x ${best.reps} at RPE ${best.rpe}, which puts your estimated max near ${ctx.fmt(roundToStep(topE1rm, 0.5))}.`,
    `${firstSet.reps} reps at RPE ${targetRpe} is about ${share}% of that: ${ctx.fmt(next)}.`,
  ]
  if (capped) reasons.push(`The change is capped at ${Math.round(maxStepPct * 100)}% from last time.`)
  return {
    working,
    action,
    reasons,
    wouldChange: [
      'A lower RPE for the same weight and reps would raise the suggestion; a higher one would lower it.',
    ],
    rule: 'rpe',
  }
}

// --- bodyweight and timed ----------------------------------------------------

function bodyweightProgression(ctx: Ctx, rule: BodyweightProgressionRule): Outcome {
  const last = ctx.sessions[0]
  if (!last) return start(ctx, 'bodyweight')
  const atTop = rule.atTop ?? 'hold'
  const loadStep = rule.loadStepKg !== undefined && rule.loadStepKg > 0 ? rule.loadStepKg : 2.5
  const maxSets = Math.max(1, rule.maxSets ?? 5)
  const plans = ctx.templates.map((t, i) => planFor(t, last[i] ?? last[last.length - 1]))
  const firstPlan = plans[0] as Plan
  const lastText = describeSets(last, ctx.fmt)

  const reachedTop = plans.every((plan, i) => {
    const done = last[i]
    return done !== undefined && plan.max !== undefined && (done.reps ?? 0) >= plan.max
  })

  const build = (reps: (plan: Plan, done: PastSet | undefined) => number | undefined, extraLoad = 0): SuggestedSet[] =>
    ctx.templates.map((template, i) => {
      const plan = plans[i] as Plan
      const set = baseSuggestion(template, plan)
      const target = reps(plan, last[i])
      if (target !== undefined) set.reps = target
      const base = baseWeight(ctx, last, i)
      if (base !== undefined || extraLoad !== 0) withWeight(set, (base ?? 0) + ctx.direction * extraLoad)
      return set
    })

  if (!reachedTop) {
    return {
      working: build((plan, done) =>
        plan.min !== undefined && plan.max !== undefined
          ? done
            ? clamp((done.reps ?? 0) + 1, plan.min, plan.max)
            : plan.min
          : done?.reps,
      ),
      action: 'add_reps',
      reasons: [`Last time you got ${lastText}.`, `Aiming for one more rep on each set still under ${firstPlan.max}.`],
      wouldChange: [
        atTop === 'add_load'
          ? `Reach ${firstPlan.max} reps on every set and the next session is ${harderText(ctx, loadStep)}.`
          : atTop === 'add_set'
            ? `Reach ${firstPlan.max} reps on every set and a set is added.`
            : `Reach ${firstPlan.max} reps on every set to top out the range.`,
      ],
      rule: 'bodyweight',
    }
  }

  if (atTop === 'add_load') {
    return {
      working: build((plan) => plan.min, loadStep),
      action: 'add_weight',
      reasons: [
        `Last time you got ${lastText}: the top of your ${rangeText(firstPlan)} range on every set.`,
        `So this session is ${harderText(ctx, loadStep)} and starting again from ${firstPlan.min} reps.`,
      ],
      wouldChange: [`If any set had stopped short of ${firstPlan.max} reps, the load would have stayed the same.`],
      rule: 'bodyweight',
    }
  }

  if (atTop === 'add_set' && ctx.templates.length < maxSets) {
    const working = build((plan) => plan.max)
    const extra = { ...(working[working.length - 1] as SuggestedSet) }
    if (firstPlan.min !== undefined) extra.reps = firstPlan.min
    working.push(extra)
    return {
      working,
      action: 'add_set',
      reasons: [
        `Last time you got ${lastText}: the top of your range on every set.`,
        `Adding a set of ${firstPlan.min} to grow the total work.`,
      ],
      wouldChange: [`If any set had stopped short of ${firstPlan.max} reps, the set count would have stayed at ${ctx.templates.length}.`],
      rule: 'bodyweight',
    }
  }

  return {
    working: build((plan) => plan.max),
    action: 'repeat',
    reasons: [
      `Last time you got ${lastText}: the top of your range on every set.`,
      atTop === 'add_set'
        ? `You are at the limit of ${maxSets} sets, so the targets hold.`
        : 'The rule is set to hold at the top of the range.',
    ],
    wouldChange: ['Switch the rule to add load or add a set to keep progressing, or widen the rep range.'],
    rule: 'bodyweight',
  }
}

function timedProgression(ctx: Ctx, rule: ProgressionKind): Outcome {
  const last = ctx.sessions[0]
  if (!last) {
    const outcome = start(ctx, rule)
    outcome.reasons = ['No history for this exercise yet.']
    return outcome
  }
  let grew = false
  const working = ctx.templates.map((template, i) => {
    const set = baseSuggestion(template, {})
    const done = last[i] ?? last[last.length - 1]
    const planned = template.durationSec
    const held = done?.durationSec
    if (held !== undefined && held > 0) {
      if (planned === undefined || held >= planned) {
        // Planned time reached: add about 5%, at least 5 seconds, in 5-second steps.
        set.durationSec = held + Math.max(5, roundToStep(held * 0.05, 5))
        grew = true
      } else {
        set.durationSec = planned
      }
    }
    if (done?.distanceM !== undefined) set.distanceM = done.distanceM
    return set
  })
  const times = last.map((s) => `${s.durationSec ?? 0}s`).join(', ')
  return {
    working,
    action: grew ? 'add_time' : 'repeat',
    reasons: grew
      ? [`Last time you held ${times}.`, 'Adding about 5% to each set that reached its planned time.']
      : [`Last time you held ${times}, short of the planned time.`, 'Aiming for the planned time again.'],
    wouldChange: [
      grew
        ? 'A set that falls short of its planned time goes back to the planned time instead.'
        : 'Reach the planned time and a little is added next session.',
    ],
    rule,
  }
}

function repeatLast(ctx: Ctx, rule: ProgressionKind, reason: string, wouldChange: string): Outcome {
  const last = ctx.sessions[0]
  if (!last) {
    const outcome = start(ctx, rule)
    return { ...outcome, reasons: [reason], wouldChange: [wouldChange] }
  }
  const working = ctx.templates.map((template, i) => {
    const done = last[i] ?? last[last.length - 1]
    const plan = planFor(template, done)
    const set = baseSuggestion(template, plan)
    const reps = template.repsMin ?? done?.reps
    if (reps !== undefined) set.reps = reps
    if (done?.distanceM !== undefined) set.distanceM = done.distanceM
    if (done?.durationSec !== undefined && set.durationSec === undefined) set.durationSec = done.durationSec
    return withWeight(set, template.targetWeightKg ?? done?.weightKg)
  })
  return { working, action: 'repeat', reasons: [reason], wouldChange: [wouldChange], rule }
}

// --- entry point -------------------------------------------------------------

/**
 * Suggest the next session's sets for one exercise.
 *
 * @example
 * suggestNextSession({
 *   templates: routineExercise.sets,
 *   rule: routineExercise.progression ?? settings.defaultProgression,
 *   history: entries.map((e) => ({ ts: e.startedAt, sets: e.sets })), // newest first
 *   tracking: exercise.tracking,
 *   incrementKg: resolveIncrementKg(exercise.equipment, settings.equipment.incrementsKg, settings.units.weight),
 * })
 */
export function suggestNextSession(input: ProgressionInput): ProgressionSuggestion {
  const tracking = input.tracking ?? 'weight_reps'
  const step = input.incrementKg !== undefined && input.incrementKg > 0 ? input.incrementKg : 2.5
  const fmt = input.formatWeight ?? ((kg: number): string => `${round(kg, 2)} kg`)
  const workingTemplates = input.templates.filter(isWorkingTemplate)
  const performed = input.history
    .map((session) => ({ deload: session.deload === true, sets: session.sets.filter(isWorking) }))
    .filter((session) => session.sets.length > 0)
  // Lighter sessions say nothing about what the lifter can do; continue from the last normal one.
  const normal = performed.filter((session) => !session.deload)
  const resumedAfterDeload = normal.length > 0 && performed[0]?.deload === true
  const sessions = (normal.length > 0 ? normal : performed).map((session) => session.sets)

  const ctx: Ctx = {
    templates: workingTemplates,
    sessions,
    step,
    fmt,
    direction: tracking === 'assisted_bodyweight' ? -1 : 1,
    tracking,
  }

  let outcome: Outcome
  const rule = input.rule
  // Rep-based rules need a rep target to judge a session against (the RPE rule can work from effort alone).
  const hasRepTarget =
    rule.kind === 'rpe' || workingTemplates.some((t) => t.repsMin !== undefined || t.repsMax !== undefined)
  if (workingTemplates.length === 0) {
    outcome = {
      working: [],
      action: sessions.length > 0 ? 'repeat' : 'start',
      reasons: ['This exercise has no working sets planned.'],
      wouldChange: ['Add a working set to the routine to get a suggestion.'],
      rule: rule.kind,
    }
  } else if (rule.kind === 'none') {
    outcome = repeatLast(
      { ...ctx, sessions: [] },
      'none',
      'Progression is off for this exercise; targets come straight from the routine.',
      'Choose a progression rule on the exercise to get automatic suggestions.',
    )
    if (sessions.length > 0) outcome.action = 'repeat'
  } else if (tracking === 'duration' || tracking === 'distance_duration') {
    outcome = timedProgression(ctx, rule.kind)
  } else if (tracking === 'weight_distance') {
    outcome = repeatLast(
      ctx,
      rule.kind,
      sessions.length > 0 ? 'Carries repeat what you did last time.' : 'No history for this exercise yet.',
      'Change the load or distance yourself and the next session follows it.',
    )
  } else if (!hasRepTarget) {
    outcome = repeatLast(
      ctx,
      rule.kind,
      sessions.length > 0
        ? 'No rep range is set for this exercise, so the last session repeats.'
        : 'No history for this exercise yet.',
      'Set a rep range on the exercise to get progression.',
    )
  } else if (tracking === 'bodyweight_reps' || tracking === 'reps_only') {
    // These exercises cannot take external load, whatever the rule says.
    const bodyweight: BodyweightProgressionRule = rule.kind === 'bodyweight' ? rule : { kind: 'bodyweight' }
    outcome = bodyweightProgression(
      ctx,
      bodyweight.atTop === 'add_load' ? { ...bodyweight, atTop: 'hold' } : bodyweight,
    )
    for (const set of outcome.working) delete set.weightKg
  } else if (rule.kind === 'bodyweight') {
    outcome = bodyweightProgression(ctx, rule)
  } else if (rule.kind === 'linear') {
    outcome = linearProgression(ctx, rule)
  } else if (rule.kind === 'rpe' && tracking !== 'assisted_bodyweight') {
    outcome = rpeProgression(ctx, rule)
  } else {
    outcome = doubleProgression(ctx, rule.kind === 'double' ? rule : { kind: 'double' })
  }

  if (resumedAfterDeload && rule.kind !== 'none') {
    outcome.reasons.unshift('The last session was a lighter one, so this picks up from the session before it.')
  }

  // Program-week modifiers.
  const intensity = input.intensity ?? 1
  if (intensity !== 1 && intensity > 0) {
    for (const set of outcome.working) {
      if (set.weightKg !== undefined && set.weightKg > 0) set.weightKg = roundToStep(set.weightKg * intensity, step)
    }
    const pct = Math.round(intensity * 100)
    outcome.reasons.unshift(
      intensity < 1
        ? `Lighter week: weights are at ${pct}% of the usual suggestion.`
        : `Heavier week: weights are at ${pct}% of the usual suggestion.`,
    )
    if (intensity < 1) outcome.action = 'deload'
  }
  const setDelta = Math.round(input.setDelta ?? 0)
  if (setDelta !== 0 && outcome.working.length > 0) {
    if (setDelta < 0) {
      outcome.working = outcome.working.slice(0, Math.max(1, outcome.working.length + setDelta))
    } else {
      const template = outcome.working[outcome.working.length - 1] as SuggestedSet
      for (let i = 0; i < setDelta; i++) outcome.working.push({ ...template })
    }
    outcome.reasons.push(
      setDelta < 0
        ? `This week drops ${-setDelta} working set${setDelta === -1 ? '' : 's'}.`
        : `This week adds ${setDelta} working set${setDelta === 1 ? '' : 's'}.`,
    )
  }

  // Put the working sets back among warm-ups and drop sets, in template order.
  const firstWorkWeight = outcome.working.find((s) => s.weightKg !== undefined && s.weightKg > 0)?.weightKg
  const warmupTemplates = input.templates.filter((t) => t.type === 'warmup')
  const needRamp = warmupTemplates.filter((t) => t.targetWeightKg === undefined).length
  const ramp =
    needRamp > 0 && firstWorkWeight !== undefined && tracking === 'weight_reps'
      ? generateWarmupSets(firstWorkWeight, { barKg: input.barKg ?? 0, incrementKg: step, count: needRamp })
      : []
  const lastSession =
    input.history.find((s) => !s.deload && s.sets.some((set) => set.done !== false)) ??
    input.history.find((s) => s.sets.some((set) => set.done !== false))

  const sets: SuggestedSet[] = []
  let workingIndex = 0
  let rampIndex = 0
  const seen: Record<string, number> = {}
  for (const template of input.templates) {
    if (isWorkingTemplate(template)) {
      const set = outcome.working[workingIndex]
      workingIndex += 1
      if (set) sets.push(set)
      continue
    }
    const nth = seen[template.type] ?? 0
    seen[template.type] = nth + 1
    const done = lastSession?.sets.filter((s) => s.done !== false && s.type === template.type)[nth]
    const set = baseSuggestion(template, planFor(template, done))
    const reps = template.repsMin ?? template.repsMax ?? done?.reps
    if (reps !== undefined) set.reps = reps
    if (template.type === 'warmup' && template.targetWeightKg === undefined) {
      const rampSet = ramp[rampIndex]
      rampIndex += 1
      if (rampSet) {
        withWeight(set, rampSet.weightKg)
        if (set.reps === undefined) set.reps = rampSet.reps
      } else {
        withWeight(set, done?.weightKg)
      }
    } else {
      withWeight(set, template.targetWeightKg ?? done?.weightKg)
    }
    sets.push(set)
  }
  // Sets added beyond the template (add_set, setDelta) go at the end.
  for (; workingIndex < outcome.working.length; workingIndex++) sets.push(outcome.working[workingIndex] as SuggestedSet)

  return {
    sets,
    action: outcome.action,
    reasons: outcome.reasons,
    wouldChange: outcome.wouldChange,
    rule: outcome.rule,
  }
}
