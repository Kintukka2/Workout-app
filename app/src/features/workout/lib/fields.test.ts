import { describe, expect, it } from 'vitest'
import { TRACKING_TYPES } from '@/data/types'
import { columnsFor, describeSet, describeSets, findStep, hasLoad, isTimed, labelSets, padSteps, weightStepKg, type FieldOptions } from './fields'

const kg: FieldOptions = { units: { weight: 'kg', distance: 'km' }, incrementKg: 2.5 }
const lb: FieldOptions = { units: { weight: 'lb', distance: 'mi' }, incrementKg: 2.26796185 }

describe('weightStepKg', () => {
  it('is the step the user set for the exercise itself', () => {
    expect(weightStepKg({ incrementKg: 1.25 }, 'barbell', undefined, 'kg')).toBe(1.25)
    // It outranks the step set for the kind of equipment.
    expect(weightStepKg({ incrementKg: 1.25 }, 'barbell', { barbell: 5 }, 'kg')).toBe(1.25)
  })

  it('falls back to the step of the equipment', () => {
    expect(weightStepKg(undefined, 'barbell', undefined, 'kg')).toBe(2.5)
    expect(weightStepKg({}, 'barbell', { barbell: 5 }, 'kg')).toBe(5)
    expect(weightStepKg({ incrementKg: 0 }, 'barbell', undefined, 'kg')).toBe(2.5)
    // Five pounds, in kilograms.
    expect(weightStepKg(undefined, 'barbell', undefined, 'lb')).toBeCloseTo(2.268, 3)
  })

  it('becomes the step of the weight field on the pad', () => {
    const step = weightStepKg({ incrementKg: 1.25 }, 'barbell', undefined, 'kg')
    const weight = columnsFor('weight_reps', { ...kg, incrementKg: step })[0]
    expect(weight?.steps[0]?.step).toBe(1.25)
  })
})

describe('columnsFor', () => {
  it('gives every tracking type at least one column and a pad stop for each', () => {
    for (const tracking of TRACKING_TYPES) {
      const columns = columnsFor(tracking, kg)
      expect(columns.length).toBeGreaterThan(0)
      expect(padSteps(columns).length).toBeGreaterThanOrEqual(columns.length)
    }
  })

  it('maps tracking types to the fields a set of that type stores', () => {
    const keys = (tracking: (typeof TRACKING_TYPES)[number]) => columnsFor(tracking, kg).map((c) => c.key)
    expect(keys('weight_reps')).toEqual(['weightKg', 'reps'])
    expect(keys('weighted_bodyweight')).toEqual(['weightKg', 'reps'])
    expect(keys('assisted_bodyweight')).toEqual(['weightKg', 'reps'])
    expect(keys('bodyweight_reps')).toEqual(['reps'])
    expect(keys('reps_only')).toEqual(['reps'])
    expect(keys('duration')).toEqual(['durationSec'])
    expect(keys('distance_duration')).toEqual(['distanceM', 'durationSec'])
    expect(keys('weight_distance')).toEqual(['weightKg', 'distanceM'])
  })

  it('heads the load column with the unit and the sign of the load', () => {
    expect(columnsFor('weight_reps', kg)[0]?.header).toBe('kg')
    expect(columnsFor('weight_reps', lb)[0]?.header).toBe('lb')
    expect(columnsFor('weighted_bodyweight', kg)[0]?.header).toBe('+kg')
    expect(columnsFor('assisted_bodyweight', lb)[0]?.header).toBe('−lb')
  })

  it('adds the RPE column only when asked and only to sets counted in reps', () => {
    expect(columnsFor('weight_reps', { ...kg, showRpe: true }).map((c) => c.key)).toEqual(['weightKg', 'reps', 'rpe'])
    expect(columnsFor('duration', { ...kg, showRpe: true }).map((c) => c.key)).toEqual(['durationSec'])
    expect(columnsFor('weight_reps', kg).some((c) => c.key === 'rpe')).toBe(false)
  })

  it('never fills in an effort on completion', () => {
    const rpe = columnsFor('weight_reps', { ...kg, showRpe: true }).find((c) => c.key === 'rpe')
    expect(rpe?.accept).toBe(false)
  })
})

describe('weights in the user unit', () => {
  it('shows and stores kilograms as typed', () => {
    const step = findStep(columnsFor('weight_reps', kg), 'weightKg')!
    expect(step.unit).toBe('kg')
    expect(step.step).toBe(2.5)
    expect(step.read(82.5)).toBe(82.5)
    expect(step.write(81.25, undefined)).toBe(81.25)
    expect(step.write(null, 80)).toBeUndefined()
    expect(step.read(undefined)).toBeNull()
  })

  it('shows pounds for a stored kilogram value and stores pounds as kilograms', () => {
    const column = columnsFor('weight_reps', lb)[0]!
    const step = column.steps[0]!
    expect(step.unit).toBe('lb')
    expect(step.step).toBe(5)
    // 225 lb is stored as 102.058 kg and must read back as 225, not 224.99.
    const stored = step.write(225, undefined)!
    expect(stored).toBeCloseTo(102.0583, 3)
    expect(step.read(stored)).toBe(225)
    expect(column.format(stored)).toBe('225')
    // A value stored in kilograms shows to one decimal in pounds.
    expect(step.read(82.5)).toBe(181.9)
    expect(column.format(82.5)).toBe('181.9')
  })

  it('leaves an empty cell empty', () => {
    expect(columnsFor('weight_reps', kg)[0]?.format(undefined)).toBe('')
  })
})

describe('time and distance', () => {
  it('types a hold in seconds and shows it as a clock', () => {
    const column = columnsFor('duration', kg)[0]!
    expect(column.steps.map((s) => s.id)).toEqual(['durationSec'])
    expect(column.format(90)).toBe('1:30')
    expect(column.steps[0]?.write(45.4, undefined)).toBe(45)
  })

  it('types a cardio time as minutes and then seconds', () => {
    const time = columnsFor('distance_duration', kg).find((c) => c.key === 'durationSec')!
    const [minutes, seconds] = time.steps
    expect(minutes?.id).toBe('durationMin')
    expect(seconds?.id).toBe('durationRem')
    // 25 minutes, then 30 seconds.
    const afterMinutes = minutes!.write(25, undefined)
    expect(afterMinutes).toBe(1500)
    const afterSeconds = seconds!.write(30, afterMinutes)
    expect(afterSeconds).toBe(1530)
    expect(minutes!.read(afterSeconds)).toBe(25)
    expect(seconds!.read(afterSeconds)).toBe(30)
    // Changing the minutes keeps the seconds; seconds never spill past 59.
    expect(minutes!.write(26, afterSeconds)).toBe(1590)
    expect(seconds!.write(75, 1500)).toBe(1559)
    // Clearing both parts clears the field.
    expect(seconds!.write(null, 30)).toBeUndefined()
    expect(minutes!.write(null, 1500)).toBeUndefined()
    expect(minutes!.write(null, 1530)).toBe(30)
  })

  it('shows a route in kilometres or miles and a carry in metres', () => {
    const km = columnsFor('distance_duration', kg)[0]!
    expect(km.header).toBe('km')
    expect(km.format(5240)).toBe('5.24')
    expect(km.steps[0]?.write(5.24, undefined)).toBe(5240)
    const mi = columnsFor('distance_duration', lb)[0]!
    expect(mi.header).toBe('mi')
    expect(mi.steps[0]?.read(1609.344)).toBe(1)
    const carry = columnsFor('weight_distance', lb).find((c) => c.key === 'distanceM')!
    expect(carry.header).toBe('m')
    expect(carry.format(20)).toBe('20')
  })
})

describe('RPE', () => {
  const step = findStep(columnsFor('weight_reps', { ...kg, showRpe: true }), 'rpe')!
  it('snaps to half steps between 1 and 10', () => {
    expect(step.write(8.3, undefined)).toBe(8.5)
    expect(step.write(12, undefined)).toBe(10)
    expect(step.write(0.4, undefined)).toBe(1)
  })
  it('clears on empty or zero', () => {
    expect(step.write(null, 8)).toBeUndefined()
    expect(step.write(0, 8)).toBeUndefined()
  })
})

describe('describeSet', () => {
  const units = kg.units
  it('writes a set the way the previous column shows it', () => {
    expect(describeSet({ weightKg: 80, reps: 8 }, 'weight_reps', units)).toBe('80 kg × 8')
    expect(describeSet({ weightKg: 80, reps: 8 }, 'weight_reps', lb.units)).toBe('176.4 lb × 8')
    expect(describeSet({ weightKg: 102.5, reps: 10 }, 'weight_reps', units, { compact: true })).toBe('102.5×10')
    expect(describeSet({ weightKg: 10, reps: 6 }, 'weighted_bodyweight', units)).toBe('+10 kg × 6')
    expect(describeSet({ reps: 12 }, 'weighted_bodyweight', units)).toBe('BW × 12')
    expect(describeSet({ weightKg: 20, reps: 8 }, 'assisted_bodyweight', units)).toBe('−20 kg × 8')
    expect(describeSet({ reps: 15 }, 'bodyweight_reps', units)).toBe('15 reps')
    expect(describeSet({ durationSec: 75 }, 'duration', units)).toBe('1:15')
    expect(describeSet({ distanceM: 5200, durationSec: 1690 }, 'distance_duration', units)).toBe('5.2 km · 28:10')
    expect(describeSet({ weightKg: 40, distanceM: 20 }, 'weight_distance', units)).toBe('40 kg × 20 m')
  })
  it('is empty for a set with nothing in it', () => {
    for (const tracking of TRACKING_TYPES) expect(describeSet({}, tracking, units)).toBe('')
  })
})

describe('describeSets', () => {
  const units = kg.units
  it('writes a shared load once', () => {
    expect(describeSets([{ weightKg: 80, reps: 8 }, { weightKg: 80, reps: 8 }, { weightKg: 80, reps: 7 }], 'weight_reps', units)).toBe('80 kg × 8, 8, 7')
    expect(describeSets([{ weightKg: 10, reps: 6 }, { weightKg: 10, reps: 5 }], 'weighted_bodyweight', units)).toBe('+10 kg × 6, 5')
    expect(describeSets([{ reps: 12 }, { reps: 10 }], 'weighted_bodyweight', units)).toBe('12, 10 reps')
  })
  it('writes each set when the loads differ', () => {
    expect(describeSets([{ weightKg: 80, reps: 8 }, { weightKg: 85, reps: 6 }], 'weight_reps', units)).toBe('80×8, 85×6')
  })
  it('handles reps, holds and cardio', () => {
    expect(describeSets([{ reps: 20 }, { reps: 18 }], 'bodyweight_reps', units)).toBe('20, 18 reps')
    expect(describeSets([{ durationSec: 60 }, { durationSec: 45 }], 'duration', units)).toBe('1:00, 0:45')
    expect(describeSets([{ distanceM: 5000, durationSec: 1500 }], 'distance_duration', units)).toBe('5 km · 25:00')
  })
  it('counts what it leaves out', () => {
    const sets = Array.from({ length: 8 }, () => ({ weightKg: 60, reps: 10 }))
    expect(describeSets(sets, 'weight_reps', units, 3)).toBe('60 kg × 10, 10, 10 +5')
  })
  it('is empty for no sets', () => {
    expect(describeSets([], 'weight_reps', units)).toBe('')
  })
})

describe('labelSets', () => {
  it('numbers working sets and letters the rest', () => {
    const labels = labelSets([
      { type: 'warmup' },
      { type: 'warmup' },
      { type: 'normal' },
      { type: 'normal' },
      { type: 'drop' },
      { type: 'failure' },
    ])
    expect(labels.map((l) => l.badge)).toEqual(['W', 'W', '1', '2', 'D', 'F'])
    expect(labels.map((l) => l.name)).toEqual(['Warm-up 1', 'Warm-up 2', 'Set 1', 'Set 2', 'Drop set 1', 'Set 3'])
    // Names identify a field on the number pad, so they must not repeat.
    expect(new Set(labels.map((l) => l.name)).size).toBe(labels.length)
  })
})

describe('helpers', () => {
  it('knows which tracking types carry a load or a time', () => {
    expect(hasLoad('weight_reps')).toBe(true)
    expect(hasLoad('weighted_bodyweight')).toBe(false)
    expect(isTimed('duration')).toBe(true)
    expect(isTimed('distance_duration')).toBe(true)
    expect(isTimed('weight_reps')).toBe(false)
  })
})
