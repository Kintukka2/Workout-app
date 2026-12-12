import { describe, expect, it } from 'vitest'
import { PROGRAM_TEMPLATES } from '@/data/library/programs'
import { defaultEquipment, defaultSettings } from '@/data/defaults'
import type { Settings } from '@/data/types'
import {
  clampDays,
  defaultStart,
  draftFromSettings,
  feetInchesText,
  FORM_STEPS,
  heightFromInput,
  heightToInput,
  isStep,
  levelPatch,
  nextStep,
  normalizeBirthYear,
  platesWithout,
  previousStep,
  profilePatch,
  rankPrograms,
  schedulePatch,
  smallestJumpKg,
  stepPath,
  toggleGoal,
  unitsFor,
  weightFromInput,
  weightToInput,
  type Draft,
} from './onboarding'

const draft = (overrides: Partial<Draft> = {}): Draft => ({
  units: 'metric',
  goals: [],
  daysPerWeek: 3,
  barId: 'olympic',
  missingPlatesKg: [],
  importHistory: false,
  importScans: false,
  ...overrides,
})

describe('steps', () => {
  it('walks forward and back through the flow', () => {
    expect(nextStep('welcome')).toBe('profile')
    expect(nextStep('data')).toBe('start')
    expect(nextStep('start')).toBeUndefined()
    expect(previousStep('profile')).toBe('welcome')
    expect(previousStep('welcome')).toBeUndefined()
    expect(FORM_STEPS).toEqual(['profile', 'level', 'schedule', 'data', 'start'])
  })

  it('reads the step from the address and writes it back', () => {
    expect(isStep('schedule')).toBe(true)
    expect(isStep('nope')).toBe(false)
    expect(isStep(null)).toBe(false)
    expect(stepPath('welcome')).toBe('/onboarding')
    expect(stepPath('level')).toBe('/onboarding?step=level')
  })
})

describe('draftFromSettings', () => {
  it('starts a new owner with nothing answered', () => {
    expect(draftFromSettings(defaultSettings())).toEqual({
      units: 'metric',
      goals: [],
      daysPerWeek: 3,
      barId: 'olympic',
      missingPlatesKg: [],
      importHistory: false,
      importScans: false,
    })
  })

  it('shows what settings already hold on a second run', () => {
    const settings: Settings = {
      ...defaultSettings(),
      units: { weight: 'lb', length: 'in', distance: 'mi', energy: 'kcal', volume: 'fl_oz' },
      profile: { sex: 'female', birthYear: 1994, heightCm: 168, experience: 'advanced', goals: ['strength', 'hypertrophy', 'performance', 'fat_loss'], trainingDaysPerWeek: 5 },
      equipment: { ...defaultEquipment('lb'), defaultBarId: 'womens', plates: defaultEquipment('lb').plates.map((p, i) => (i === 5 ? { ...p, count: 0 } : p)) },
    }
    const result = draftFromSettings(settings, 61.2)
    expect(result).toMatchObject({ units: 'imperial', sex: 'female', birthYear: 1994, heightCm: 168, weightKg: 61.2, experience: 'advanced', daysPerWeek: 5, barId: 'womens' })
    expect(result.goals).toEqual(['strength', 'hypertrophy', 'performance'])
    expect(result.missingPlatesKg).toHaveLength(1)
    expect(result.missingPlatesKg[0]).toBeCloseTo(1.134, 3)
  })

  it('falls back to the first bar when the default one is gone', () => {
    const settings = { ...defaultSettings(), equipment: { ...defaultEquipment(), defaultBarId: 'missing' } }
    expect(draftFromSettings(settings).barId).toBe('olympic')
  })
})

describe('answers', () => {
  it('keeps the weekly days between one and seven', () => {
    expect([0, 1, 3.4, 7, 12, Number.NaN].map(clampDays)).toEqual([1, 1, 3, 7, 7, 3])
  })

  it('keeps goals in the order they were picked, three at most', () => {
    expect(toggleGoal([], 'strength')).toEqual(['strength'])
    expect(toggleGoal(['strength', 'fat_loss'], 'strength')).toEqual(['fat_loss'])
    expect(toggleGoal(['strength', 'fat_loss', 'endurance'], 'performance')).toEqual(['strength', 'fat_loss', 'endurance'])
  })

  it('reads a birth year, expanding two digits to the most recent plausible year', () => {
    expect(normalizeBirthYear(1995, 2026)).toBe(1995)
    expect(normalizeBirthYear(95, 2026)).toBe(1995)
    expect(normalizeBirthYear(8, 2026)).toBe(2008)
    expect(normalizeBirthYear(16, 2026)).toBe(2016)
    expect(normalizeBirthYear(17, 2026)).toBe(1917)
    expect(normalizeBirthYear(2020, 2026)).toBeUndefined() // six years old
    expect(normalizeBirthYear(1850, 2026)).toBeUndefined()
    expect(normalizeBirthYear(199, 2026)).toBeUndefined()
    expect(normalizeBirthYear(null, 2026)).toBeUndefined()
  })

  it('converts height and weight at the edge and refuses the implausible', () => {
    expect(heightFromInput(181, 'metric')).toBe(181)
    expect(heightFromInput(70, 'imperial')).toBe(177.8)
    expect(heightFromInput(70, 'metric')).toBeUndefined()
    expect(heightFromInput(null, 'metric')).toBeUndefined()
    expect(heightToInput(177.8, 'imperial')).toBe(70)
    expect(heightToInput(undefined, 'metric')).toBeNull()
    expect(weightFromInput(82.4, 'metric')).toBe(82.4)
    expect(weightFromInput(180, 'imperial')).toBe(81.65)
    expect(weightFromInput(5, 'metric')).toBeUndefined()
    expect(weightToInput(81.65, 'imperial')).toBe(180)
    expect(weightToInput(undefined, 'metric')).toBeNull()
  })

  it('spells out inches as feet and inches', () => {
    expect(feetInchesText(70)).toBe('5 ft 10 in')
    expect(feetInchesText(72)).toBe('6 ft 0 in')
    expect(feetInchesText(null)).toContain('5 ft 10 in is 70')
  })
})

describe('settings patches', () => {
  it('maps a unit system onto display units, leaving energy alone', () => {
    expect(unitsFor('imperial')).toEqual({ weight: 'lb', length: 'in', distance: 'mi', volume: 'fl_oz' })
    expect(unitsFor('metric')).toEqual({ weight: 'kg', length: 'cm', distance: 'km', volume: 'ml' })
  })

  it('writes the profile answers, and clears the ones taken back', () => {
    expect(profilePatch(draft())).toEqual({ units: { length: 'cm', distance: 'km', volume: 'ml' }, profile: {} })
    // The keys are there with `undefined`, so a stored answer is replaced rather than kept.
    expect(Object.keys(profilePatch(draft()).profile ?? {}).sort()).toEqual(['birthYear', 'heightCm', 'sex'])
    expect(profilePatch(draft({ units: 'imperial', sex: 'male', birthYear: 1990, heightCm: 180 }))).toEqual({
      units: { length: 'in', distance: 'mi', volume: 'fl_oz' },
      profile: { sex: 'male', birthYear: 1990, heightCm: 180 },
    })
    expect(levelPatch(draft({ goals: ['hypertrophy'] }))).toEqual({ profile: { goals: ['hypertrophy'] } })
    expect(levelPatch(draft({ experience: 'beginner' }))).toEqual({ profile: { goals: [], experience: 'beginner' } })
  })

  it('takes missing plate sizes out of the inventory without dropping them from the list', () => {
    const defaults = defaultEquipment().plates
    const plates = platesWithout(defaults, defaults, [1.25, 15])
    expect(plates.map((p) => [p.weightKg, p.count])).toEqual([[25, 4], [20, 8], [15, 0], [10, 4], [5, 4], [2.5, 4], [1.25, 0]])
    // Switching a size back on restores the usual number.
    expect(platesWithout(plates, defaults, [1.25]).find((p) => p.weightKg === 15)?.count).toBe(4)
  })

  it('finds the smallest jump the plates allow', () => {
    const defaults = defaultEquipment().plates
    expect(smallestJumpKg(defaults)).toBe(2.5)
    expect(smallestJumpKg(platesWithout(defaults, defaults, [1.25]))).toBe(5)
    expect(smallestJumpKg([])).toBeUndefined()
  })

  it('stores the weekly goal, the bar, the plates and a larger smallest step', () => {
    const equipment = defaultEquipment()
    const usual = schedulePatch(draft({ daysPerWeek: 4, barId: 'womens' }), equipment, equipment)
    expect(usual.profile).toEqual({ trainingDaysPerWeek: 4 })
    expect(usual.equipment?.defaultBarId).toBe('womens')
    expect(usual.equipment?.incrementsKg).toEqual({})
    expect(usual.equipment?.plates).toEqual(equipment.plates)

    const coarse = schedulePatch(draft({ missingPlatesKg: [1.25] }), equipment, equipment)
    expect(coarse.equipment?.incrementsKg).toEqual({ barbell: 5, ez_bar: 5, trap_bar: 5, smith: 5 })
    expect(coarse.equipment?.plates?.find((p) => p.weightKg === 1.25)?.count).toBe(0)
  })

  it('drops a step it stored earlier once the small plates are back, and keeps other steps', () => {
    const equipment = { ...defaultEquipment(), incrementsKg: { barbell: 5, dumbbell: 1 } }
    const patch = schedulePatch(draft(), equipment, defaultEquipment())
    expect(patch.equipment?.incrementsKg).toEqual({ dumbbell: 1 })
  })

  it('ignores a bar that is not in the inventory', () => {
    const equipment = defaultEquipment()
    expect(schedulePatch(draft({ barId: 'nope' }), equipment, equipment).equipment).not.toHaveProperty('defaultBarId')
  })

  it('works in pounds: a pair of the smallest pound plates against the pound default', () => {
    const equipment = defaultEquipment('lb')
    const patch = schedulePatch(draft({ units: 'imperial', missingPlatesKg: [equipment.plates[5]?.weightKg ?? 0] }), equipment, equipment)
    // Without 2.5 lb plates the smallest jump is two fives: 10 lb.
    expect(patch.equipment?.incrementsKg?.barbell).toBeCloseTo(4.536, 3)
    expect(schedulePatch(draft({ units: 'imperial' }), equipment, equipment).equipment?.incrementsKg).toEqual({})
  })
})

describe('rankPrograms', () => {
  const ids = (answers: Parameters<typeof rankPrograms>[1]): string[] => rankPrograms(PROGRAM_TEMPLATES, answers).map((m) => m.template.id)

  it('recommends by days first', () => {
    expect(ids({ daysPerWeek: 4, experience: 'intermediate', goals: ['hypertrophy'] })[0]).toBe('upper-lower-4')
    expect(ids({ daysPerWeek: 6, experience: 'advanced', goals: ['hypertrophy'] })[0]).toBe('push-pull-legs-6')
    // Three days a week cannot run a six-day program, whatever the goal.
    expect(ids({ daysPerWeek: 3, experience: 'advanced', goals: ['hypertrophy'] }).at(-1)).toBe('push-pull-legs-6')
  })

  it('separates programs with the same days by goal and level', () => {
    expect(ids({ daysPerWeek: 3, experience: 'beginner', goals: ['strength'] })[0]).toBe('strength-5x5')
    expect(ids({ daysPerWeek: 3, experience: 'beginner', goals: ['general_health'] })[0]).toBe('full-body-3')
    expect(ids({ daysPerWeek: 3, experience: 'beginner', goals: ['fat_loss'] })[0]).toBe('full-body-3')
    // A second goal counts for less than the first, but it can tip a close call.
    expect(ids({ daysPerWeek: 3, experience: 'beginner', goals: ['fat_loss', 'strength'] })[0]).toBe('strength-5x5')
  })

  it('treats an owner who did not say as a beginner and keeps the catalogue order on a tie', () => {
    const ranked = rankPrograms(PROGRAM_TEMPLATES, { daysPerWeek: 3, goals: [] })
    expect(ranked.map((m) => m.template.id).slice(0, 2)).toEqual(['full-body-3', 'strength-5x5'])
    expect(ranked.filter((m) => m.recommended)).toHaveLength(1)
    expect(ranked[0]?.recommended).toBe(true)
  })

  it('says how each program fits the days asked for', () => {
    const ranked = rankPrograms(PROGRAM_TEMPLATES, { daysPerWeek: 4, goals: [] })
    const fit = Object.fromEntries(ranked.map((m) => [m.template.id, m.fit]))
    expect(fit['upper-lower-4']).toBe('Fits your 4 days a week.')
    expect(fit['full-body-3']).toBe('Leaves 1 of your 4 days free.')
    expect(fit['push-pull-legs-6']).toBe('Asks for 2 more days a week than you planned.')
  })
})

describe('defaultStart', () => {
  it('proposes the best-fitting program to a new owner', () => {
    expect(defaultStart(draft({ daysPerWeek: 4, experience: 'intermediate', goals: ['hypertrophy'] }), PROGRAM_TEMPLATES, false)).toEqual({
      kind: 'template',
      templateId: 'upper-lower-4',
    })
  })

  it('keeps a running program, and starts empty when history is about to be imported', () => {
    expect(defaultStart(draft(), PROGRAM_TEMPLATES, true)).toEqual({ kind: 'keep' })
    expect(defaultStart(draft({ importHistory: true }), PROGRAM_TEMPLATES, false)).toEqual({ kind: 'empty' })
    expect(defaultStart(draft(), [], false)).toEqual({ kind: 'empty' })
  })

  it('never overrides what the owner chose', () => {
    const chosen = draft({ start: { kind: 'empty' }, importHistory: false })
    expect(defaultStart(chosen, PROGRAM_TEMPLATES, true)).toEqual({ kind: 'empty' })
  })
})
