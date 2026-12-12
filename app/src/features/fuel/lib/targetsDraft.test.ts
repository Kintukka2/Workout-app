import { describe, expect, it } from 'vitest'
import type { ExpenditureOptions } from './expenditure'
import type { FuelTargets } from './plan'
import { initialDraft, matchesStored, resolveDraft, withGoal, type DraftContext } from './targetsDraft'

const adaptive = { tdeeKcal: 2800, averageIntakeKcal: 2900, weightChangeKgPerWeek: 0.1, intakeDays: 24, weighIns: 20, spanDays: 27, confidence: 'high' as const }
const options: ExpenditureOptions = { adaptive, formulaKcal: 2900 }
const context: DraftContext = { weightKg: 80, options, recommended: 'adaptive', suggestedWeekdays: [1, 2, 4, 5] }

const stored = (overrides: Partial<FuelTargets> = {}): FuelTargets => ({
  id: 't',
  effectiveFrom: '2026-12-01',
  kcal: 2950,
  proteinG: 175,
  carbsG: 375,
  fatG: 85,
  fiberG: 41,
  waterMl: 3200,
  goal: 'lean_bulk',
  tdeeKcal: 2750,
  createdAt: 0,
  ...overrides,
})

describe('initialDraft', () => {
  it('starts from defaults when no targets exist', () => {
    const draft = initialDraft(undefined, context)
    expect(draft).toMatchObject({ goal: 'maintain', source: 'adaptive', manualKcal: null, weightKg: null, proteinGPerKg: 1.8, fatShare: 0.25, splitOn: false })
    expect(draft.trainingWeekdays).toEqual([1, 2, 4, 5])
    expect(draft.fiberG).toBeNull()
  })

  it('infers the inputs of targets saved without a plan', () => {
    const draft = initialDraft(stored(), context)
    expect(draft.goal).toBe('gain')
    expect(draft.rateKg).toBeCloseTo(0.2)
    expect(draft.proteinGPerKg).toBe(2.2)
    expect(draft.fatShare).toBe(0.26)
    // No plan says where maintenance came from: use the best estimate there is now, and keep the stored figure for manual.
    expect(draft.source).toBe('adaptive')
    expect(draft.manualKcal).toBe(2750)
    // Fibre matches the formula for 2,950 kcal; water does not match 35 ml per kg at 80 kg.
    expect(draft.fiberG).toBeNull()
    expect(draft.waterMl).toBe(3200)
  })

  it('reopens with the plan that was saved', () => {
    const plan = { rateKgPerWeek: -0.5, proteinGPerKg: 2.4, fatShare: 0.3, weightKg: 80, tdeeSource: 'formula' as const, split: { differenceKcal: 400, trainingWeekdays: [1, 3, 5] } }
    const draft = initialDraft(stored({ plan }), context)
    expect(draft).toMatchObject({ goal: 'cut', rateKg: 0.5, source: 'formula', proteinGPerKg: 2.4, fatShare: 0.3, splitOn: true, splitDifferenceKcal: 400 })
    expect(draft.trainingWeekdays).toEqual([1, 3, 5])
  })

  it('falls back when the saved source has nothing to offer any more', () => {
    const plan = { rateKgPerWeek: 0, proteinGPerKg: 2, fatShare: 0.25, weightKg: 80, tdeeSource: 'adaptive' as const }
    const draft = initialDraft(stored({ plan }), { ...context, options: { formulaKcal: 2900 }, recommended: 'formula' })
    expect(draft.source).toBe('formula')
  })

  it('keeps the planning weight when no weight is known now', () => {
    const plan = { rateKgPerWeek: 0, proteinGPerKg: 2, fatShare: 0.25, weightKg: 77, tdeeSource: 'manual' as const }
    expect(initialDraft(stored({ plan }), { ...context, weightKg: undefined }).weightKg).toBe(77)
    expect(initialDraft(stored({ plan }), context).weightKg).toBeNull()
  })
})

describe('withGoal', () => {
  it('starts the rate at the usual size for the goal and moves default protein with it', () => {
    const maintain = initialDraft(undefined, context)
    const cut = withGoal(maintain, 'cut')
    expect(cut).toMatchObject({ goal: 'cut', rateKg: 0.5, proteinGPerKg: 2.2 })
    const gain = withGoal(cut, 'gain')
    expect(gain).toMatchObject({ goal: 'gain', rateKg: 0.25, proteinGPerKg: 2 })
    expect(withGoal(gain, 'gain')).toBe(gain)
  })

  it('leaves a protein level the owner chose', () => {
    const custom = { ...initialDraft(undefined, context), proteinGPerKg: 2.6 }
    expect(withGoal(custom, 'cut').proteinGPerKg).toBe(2.6)
  })
})

describe('resolveDraft', () => {
  it('works out targets from the chosen source', () => {
    const draft = withGoal(initialDraft(undefined, context), 'cut')
    const result = resolveDraft(draft, context)
    expect(result.rateKgPerWeek).toBe(-0.5)
    expect(result.tdeeKcal).toBe(2800)
    expect(result.targets).toMatchObject({ kcal: 2250, proteinG: 176 })
    expect(result.input).toMatchObject({ kcal: 2250, goal: 'cut', tdeeKcal: 2800, fiberG: 32, waterMl: 2800 })
    expect(result.input?.plan).toEqual({ rateKgPerWeek: -0.5, proteinGPerKg: 2.2, fatShare: 0.25, weightKg: 80, tdeeSource: 'adaptive' })
    expect(result.missing).toEqual([])

    expect(resolveDraft({ ...draft, source: 'formula' }, context).tdeeKcal).toBe(2900)
    expect(resolveDraft({ ...draft, source: 'manual', manualKcal: 2600 }, context).targets?.kcal).toBe(2050)
  })

  it('says what is missing', () => {
    const draft = initialDraft(undefined, { ...context, weightKg: undefined, options: {}, recommended: 'manual' })
    const result = resolveDraft(draft, { options: {} })
    expect(result.missing).toEqual(['weight', 'expenditure'])
    expect(result.input).toBeUndefined()
    const filled = resolveDraft({ ...draft, weightKg: 72, manualKcal: 2400 }, { options: {} })
    expect(filled.missing).toEqual([])
    expect(filled.input?.plan.weightKg).toBe(72)
    expect(filled.input?.kcal).toBe(2400)
  })

  it('adds training and rest days when the split is on', () => {
    const draft = { ...initialDraft(undefined, context), splitOn: true, splitDifferenceKcal: 350 }
    const result = resolveDraft(draft, context)
    expect(result.input?.plan.split).toEqual({ differenceKcal: 350, trainingWeekdays: [1, 2, 4, 5] })
    expect((result.dayTypes?.training.kcal ?? 0) - (result.dayTypes?.rest.kcal ?? 0)).toBe(350)
    // No training days, or all seven, leaves nothing to split.
    expect(resolveDraft({ ...draft, trainingWeekdays: [] }, context).input?.plan.split).toBeUndefined()
    expect(resolveDraft({ ...draft, trainingWeekdays: [0, 1, 2, 3, 4, 5, 6] }, context).dayTypes).toBeUndefined()
  })

  it('uses typed fibre and water goals', () => {
    const draft = { ...initialDraft(undefined, context), fiberG: 30, waterMl: 3500 }
    expect(resolveDraft(draft, context).input).toMatchObject({ fiberG: 30, waterMl: 3500 })
  })
})

describe('matchesStored', () => {
  it('knows when saving would change nothing', () => {
    const draft = withGoal(initialDraft(undefined, context), 'cut')
    const input = resolveDraft(draft, context).input!
    const saved: FuelTargets = { ...input, id: 't', effectiveFrom: '2026-12-12', createdAt: 0 }
    expect(matchesStored(input, saved)).toBe(true)
    expect(matchesStored(input, undefined)).toBe(false)
    expect(matchesStored(resolveDraft({ ...draft, fatShare: 0.3 }, context).input!, saved)).toBe(false)
    expect(matchesStored(resolveDraft({ ...draft, splitOn: true }, context).input!, saved)).toBe(false)
    // Reopening the saved targets reproduces them exactly.
    expect(matchesStored(resolveDraft(initialDraft(saved, context), context).input!, saved)).toBe(true)
  })
})
