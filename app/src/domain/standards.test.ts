// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  overallStrength,
  rateStrength,
  standardLiftFor,
  STRENGTH_STANDARDS_NOTE,
  strengthThresholds,
} from './standards'

describe('strengthThresholds', () => {
  it('uses the published ratios at the reference body weight', () => {
    const bench = strengthThresholds('bench', 'male', 80)
    expect(bench.beginner).toBeCloseTo(40, 6)
    expect(bench.novice).toBeCloseTo(60, 6)
    expect(bench.intermediate).toBeCloseTo(100, 6)
    expect(bench.advanced).toBeCloseTo(140, 6)
    expect(bench.elite).toBeCloseTo(160, 6)
    const squat = strengthThresholds('squat', 'female', 62)
    expect(squat.intermediate).toBeCloseTo(77.5, 6)
  })

  it('asks for more weight but a lower ratio from heavier lifters', () => {
    const light = strengthThresholds('deadlift', 'male', 60)
    const heavy = strengthThresholds('deadlift', 'male', 110)
    expect(heavy.intermediate).toBeGreaterThan(light.intermediate)
    expect(heavy.intermediate / 110).toBeLessThan(light.intermediate / 60)
  })

  it('rises level by level and is lower for women', () => {
    for (const lift of ['squat', 'bench', 'deadlift', 'ohp', 'row'] as const) {
      const m = strengthThresholds(lift, 'male', 80)
      const f = strengthThresholds(lift, 'female', 80)
      expect(m.beginner).toBeLessThan(m.novice)
      expect(m.novice).toBeLessThan(m.intermediate)
      expect(m.intermediate).toBeLessThan(m.advanced)
      expect(m.advanced).toBeLessThan(m.elite)
      expect(f.intermediate).toBeLessThan(m.intermediate)
    }
  })

  it('limits extreme body weights', () => {
    expect(strengthThresholds('bench', 'male', 20)).toEqual(strengthThresholds('bench', 'male', 40))
    expect(strengthThresholds('bench', 'male', 300)).toEqual(strengthThresholds('bench', 'male', 160))
  })
})

describe('rateStrength', () => {
  const rate = (oneRmKg: number) => rateStrength({ lift: 'bench', sex: 'male', bodyweightKg: 80, oneRmKg })

  it('scores exactly on the thresholds', () => {
    expect(rate(40)).toMatchObject({ level: 'beginner', score: 20 })
    expect(rate(60)).toMatchObject({ level: 'novice', score: 40 })
    expect(rate(100)).toMatchObject({ level: 'intermediate', score: 60 })
    expect(rate(140)).toMatchObject({ level: 'advanced', score: 80 })
    expect(rate(160)).toMatchObject({ level: 'elite', score: 100 })
  })

  it('interpolates between thresholds', () => {
    const r = rate(80)
    expect(r.level).toBe('novice')
    expect(r.score).toBeCloseTo(50, 6)
    expect(r.ratio).toBe(1)
    expect(r.next).toEqual({ level: 'intermediate', oneRmKg: r.thresholdsKg.intermediate, gapKg: r.thresholdsKg.intermediate - 80 })
    expect(r.next?.gapKg).toBeCloseTo(20, 6)
    expect(r.isEstimate).toBe(true)
  })

  it('handles the ends of the scale', () => {
    expect(rate(0)).toMatchObject({ level: 'untrained', score: 0 })
    expect(rate(20)).toMatchObject({ level: 'untrained', score: 10 })
    expect(rate(20).next?.level).toBe('beginner')
    expect(rate(250)).toMatchObject({ level: 'elite', score: 100 })
    expect(rate(250).next).toBeUndefined()
    expect(rate(-5).score).toBe(0)
  })

  it('never decreases as the lift grows', () => {
    let previous = -1
    for (let kg = 0; kg <= 200; kg += 5) {
      const score = rate(kg).score
      expect(score).toBeGreaterThanOrEqual(previous)
      previous = score
    }
  })

  it('combines lifts into an overall score', () => {
    const ratings = [rate(100), rateStrength({ lift: 'squat', sex: 'male', bodyweightKg: 80, oneRmKg: 100 })]
    const overall = overallStrength(ratings)
    // Bench 60, squat exactly on novice 40.
    expect(overall?.score).toBeCloseTo(50, 6)
    expect(overall?.level).toBe('novice')
    expect(overallStrength([])).toBeUndefined()
  })

  it('carries a note that these are estimates', () => {
    expect(STRENGTH_STANDARDS_NOTE).toMatch(/^Estimate/)
  })
})

describe('standardLiftFor', () => {
  const lift = (name: string, equipment?: 'barbell' | 'dumbbell' | 'machine' | 'smith', aliases?: string[]) =>
    standardLiftFor({ name, equipment, aliases })

  it('matches the plain barbell lifts under common names', () => {
    expect(lift('Barbell Bench Press', 'barbell')).toBe('bench')
    expect(lift('Bench Press (Barbell)')).toBe('bench')
    expect(lift('Bench Press', 'barbell')).toBe('bench')
    expect(lift('Barbell Squat', 'barbell')).toBe('squat')
    expect(lift('Squat (Barbell)')).toBe('squat')
    expect(lift('Back Squat')).toBe('squat')
    expect(lift('Barbell Back Squat', 'barbell')).toBe('squat')
    expect(lift('Deadlift (Barbell)')).toBe('deadlift')
    expect(lift('Conventional Deadlift', 'barbell')).toBe('deadlift')
    expect(lift('Sumo Deadlift', 'barbell')).toBe('deadlift')
    expect(lift('Overhead Press (Barbell)')).toBe('ohp')
    expect(lift('Standing Military Press', 'barbell')).toBe('ohp')
    expect(lift('Barbell Shoulder Press', 'barbell')).toBe('ohp')
    expect(lift('Bent Over Row (Barbell)')).toBe('row')
    expect(lift('Barbell Row', 'barbell')).toBe('row')
    expect(lift('Pendlay Row')).toBe('row')
  })

  it('rejects variations and other equipment', () => {
    expect(lift('Incline Bench Press (Barbell)')).toBeUndefined()
    expect(lift('Close-Grip Bench Press', 'barbell')).toBeUndefined()
    expect(lift('Bench Press (Dumbbell)')).toBeUndefined()
    expect(lift('Bench Press', 'dumbbell')).toBeUndefined()
    expect(lift('Smith Machine Bench Press', 'smith')).toBeUndefined()
    expect(lift('Front Squat (Barbell)')).toBeUndefined()
    expect(lift('Bulgarian Split Squat')).toBeUndefined()
    expect(lift('Goblet Squat')).toBeUndefined()
    expect(lift('Squat')).toBeUndefined()
    expect(lift('Hack Squat', 'machine')).toBeUndefined()
    expect(lift('Romanian Deadlift (Barbell)')).toBeUndefined()
    expect(lift('Stiff-Leg Deadlift', 'barbell')).toBeUndefined()
    expect(lift('Trap Bar Deadlift')).toBeUndefined()
    expect(lift('Push Press', 'barbell')).toBeUndefined()
    expect(lift('Seated Overhead Press (Barbell)')).toBeUndefined()
    expect(lift('Shoulder Press (Dumbbell)')).toBeUndefined()
    expect(lift('Upright Row (Barbell)')).toBeUndefined()
    expect(lift('Seated Cable Row')).toBeUndefined()
    expect(lift('T-Bar Row')).toBeUndefined()
    expect(lift('Lat Pulldown', 'machine')).toBeUndefined()
    expect(lift('Bicep Curl (Barbell)')).toBeUndefined()
  })

  it('looks at aliases too', () => {
    expect(lift('Flat Press', 'barbell', ['Barbell Bench Press'])).toBe('bench')
  })
})
