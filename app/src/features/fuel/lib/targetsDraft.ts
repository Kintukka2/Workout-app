/**
 * The targets screen's form as data: the inputs being edited, what they
 * produce, and what gets saved. Pure.
 */
import type { NutritionTargets } from '@/data/types'
import type { MacroTargets } from '@/domain/nutrition'
import { clamp } from '@/domain/units'
import { expenditureOf, type ExpenditureOptions, type ExpenditureSource } from './expenditure'
import {
  DEFAULT_FAT_SHARE,
  defaultProteinGPerKg,
  FAT_SHARE_LIMITS,
  goalKind,
  planOf,
  planTargets,
  PROTEIN_G_PER_KG_LIMITS,
  RATE_LIMITS,
  signedRate,
  SPLIT_DIFFERENCE_LIMITS,
  splitTargets,
  storedGoal,
  type DayTypeTargets,
  type FuelTargets,
  type GoalKind,
  type TargetsPlan,
} from './plan'

export interface TargetsDraft {
  goal: GoalKind
  /** Size of the weekly change, kg. Not used while the goal is to maintain. */
  rateKg: number
  source: ExpenditureSource
  /** Maintenance typed by the owner, kcal. Used when `source` is manual. */
  manualKcal: number | null
  /** Body weight to plan with when it differs from the latest known one, kg. */
  weightKg: number | null
  proteinGPerKg: number
  fatShare: number
  splitOn: boolean
  splitDifferenceKcal: number
  trainingWeekdays: number[]
  /** Fibre and water goals typed by the owner; `null` follows the plan. */
  fiberG: number | null
  waterMl: number | null
}

export interface DraftContext {
  /** Latest known body weight, kg. */
  weightKg?: number
  options: ExpenditureOptions
  recommended: ExpenditureSource
  /** Training weekdays to offer when a split is switched on for the first time. */
  suggestedWeekdays: number[]
}

function sourceAvailable(source: ExpenditureSource, options: ExpenditureOptions): boolean {
  return source === 'manual' || expenditureOf(source, options) !== undefined
}

/** Fibre and water the shared formula gives for an energy target and a body weight. */
function automaticExtras(kcal: number, weightKg: number): { fiberG: number; waterMl: number } {
  return { fiberG: Math.round((kcal / 1000) * 14), waterMl: Math.round((weightKg * 35) / 50) * 50 }
}

/**
 * Where the form starts: from the plan of the targets in force (inferred
 * when they were saved without one), or from sensible defaults when there
 * are none yet.
 */
export function initialDraft(current: FuelTargets | undefined, context: DraftContext): TargetsDraft {
  const plan = current ? planOf(current, context.weightKg) : undefined
  const goal = plan ? goalKind(plan.rateKgPerWeek) : 'maintain'
  const rate = plan?.rateKgPerWeek ?? 0
  const planned = current?.plan?.tdeeSource
  const weightKg = context.weightKg ?? (plan && plan.weightKg > 0 ? plan.weightKg : undefined)
  const auto = current && weightKg ? automaticExtras(current.kcal, weightKg) : undefined

  return {
    goal,
    rateKg: goal === 'maintain' ? RATE_LIMITS.cut.initial : clamp(Math.abs(rate), RATE_LIMITS[goal].min, RATE_LIMITS[goal].max),
    source: planned && sourceAvailable(planned, context.options) ? planned : context.recommended,
    manualKcal: current?.tdeeKcal !== undefined ? Math.round(current.tdeeKcal) : null,
    weightKg: context.weightKg === undefined && weightKg !== undefined ? weightKg : null,
    proteinGPerKg: plan?.proteinGPerKg ?? defaultProteinGPerKg(rate),
    fatShare: plan?.fatShare ?? DEFAULT_FAT_SHARE,
    splitOn: Boolean(plan?.split),
    splitDifferenceKcal: plan?.split?.differenceKcal ?? SPLIT_DIFFERENCE_LIMITS.initial,
    trainingWeekdays: plan?.split?.trainingWeekdays ?? context.suggestedWeekdays,
    // Goals that match what the plan gives are left to follow it.
    fiberG: current?.fiberG !== undefined && current.fiberG !== auto?.fiberG ? current.fiberG : null,
    waterMl: current?.waterMl !== undefined && current.waterMl !== auto?.waterMl ? current.waterMl : null,
  }
}

/** The draft with a different goal: the rate starts at that goal's usual size and protein follows it. */
export function withGoal(draft: TargetsDraft, goal: GoalKind): TargetsDraft {
  if (goal === draft.goal) return draft
  const rateKg = goal === 'maintain' ? draft.rateKg : RATE_LIMITS[goal].initial
  const before = defaultProteinGPerKg(signedRate(draft.goal, draft.rateKg))
  const after = defaultProteinGPerKg(signedRate(goal, rateKg))
  return {
    ...draft,
    goal,
    rateKg,
    // Protein moves with the goal only if it was still at the old goal's default.
    proteinGPerKg: draft.proteinGPerKg === before ? after : draft.proteinGPerKg,
  }
}

/** What `nutritionRepo.setTargets()` is given: the shared fields plus the plan. */
export type TargetsSaveInput = Pick<NutritionTargets, 'kcal' | 'proteinG' | 'carbsG' | 'fatG' | 'fiberG' | 'waterMl' | 'goal' | 'tdeeKcal'> & { plan: TargetsPlan }

export interface DraftResult {
  /** Signed weekly rate, kg. */
  rateKgPerWeek: number
  weightKg?: number
  /** Maintenance of the chosen source, kcal per day. */
  tdeeKcal?: number
  /** The base day's targets. Absent until there is a body weight and a maintenance figure. */
  targets?: MacroTargets
  /** Training-day and rest-day targets when the split is on. */
  dayTypes?: DayTypeTargets
  fiberG?: number
  waterMl?: number
  /** Ready to save. Absent while something is missing. */
  input?: TargetsSaveInput
  /** What is still needed before targets can be worked out. */
  missing: ('weight' | 'expenditure')[]
}

/** Everything the form's inputs produce. */
export function resolveDraft(draft: TargetsDraft, context: Pick<DraftContext, 'weightKg' | 'options'>): DraftResult {
  const rateKgPerWeek = signedRate(draft.goal, draft.rateKg)
  const weightKg = draft.weightKg ?? context.weightKg
  const tdeeKcal = expenditureOf(draft.source, context.options, draft.manualKcal)
  const out: DraftResult = { rateKgPerWeek, missing: [] }
  if (weightKg !== undefined && weightKg > 0) out.weightKg = weightKg
  else out.missing.push('weight')
  if (tdeeKcal !== undefined) out.tdeeKcal = tdeeKcal
  else out.missing.push('expenditure')
  if (out.weightKg === undefined || out.tdeeKcal === undefined) return out

  const proteinGPerKg = clamp(draft.proteinGPerKg, PROTEIN_G_PER_KG_LIMITS.min, PROTEIN_G_PER_KG_LIMITS.max)
  const fatShare = clamp(draft.fatShare, FAT_SHARE_LIMITS.min, FAT_SHARE_LIMITS.max)
  const targets = planTargets({ tdeeKcal: out.tdeeKcal, weightKg: out.weightKg, rateKgPerWeek, proteinGPerKg, fatShare })
  out.targets = targets
  out.fiberG = draft.fiberG ?? targets.fiberG
  out.waterMl = draft.waterMl ?? targets.waterMl

  const plan: TargetsPlan = { rateKgPerWeek, proteinGPerKg, fatShare, weightKg: out.weightKg, tdeeSource: draft.source }
  if (draft.splitOn && draft.trainingWeekdays.length > 0 && draft.trainingWeekdays.length < 7) {
    plan.split = {
      differenceKcal: clamp(draft.splitDifferenceKcal, SPLIT_DIFFERENCE_LIMITS.min, SPLIT_DIFFERENCE_LIMITS.max),
      trainingWeekdays: [...new Set(draft.trainingWeekdays)].sort((a, b) => a - b),
    }
    out.dayTypes = splitTargets(targets, plan.split)
  }

  out.input = {
    kcal: targets.kcal,
    proteinG: targets.proteinG,
    carbsG: targets.carbsG,
    fatG: targets.fatG,
    fiberG: out.fiberG,
    waterMl: out.waterMl,
    goal: storedGoal(rateKgPerWeek),
    tdeeKcal: Math.round(out.tdeeKcal),
    plan,
  }
  return out
}

/** True when saving the input would change nothing about the targets in force. */
export function matchesStored(input: TargetsSaveInput, current: FuelTargets | undefined): boolean {
  if (!current) return false
  const split = (plan: TargetsPlan | undefined): string => JSON.stringify(plan?.split ?? null)
  return (
    input.kcal === current.kcal &&
    input.proteinG === current.proteinG &&
    input.carbsG === current.carbsG &&
    input.fatG === current.fatG &&
    input.fiberG === current.fiberG &&
    input.waterMl === current.waterMl &&
    split(input.plan) === split(current.plan)
  )
}
