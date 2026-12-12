import { describe, expect, it } from 'vitest'
import { dayAt } from '@/domain/dates'
import { getAt } from '../scan/paths'
import { EVOLT_FIELDS, isEvoltReport, parseEvoltReportText } from './evolt'
import { EVOLT_SAMPLE, evoltRuns, type EvoltSample } from './fixtures/evolt'
import { layoutPages } from './pdfLayout'

const sampleText = (overrides: Partial<EvoltSample> = {}) => layoutPages(evoltRuns(overrides))

describe('parseEvoltReportText', () => {
  const parsed = parseEvoltReportText(sampleText())
  const { doc } = parsed

  it('recognises the report', () => {
    expect(isEvoltReport(sampleText())).toBe(true)
    expect(isEvoltReport('Some other document about BODY COMPOSITION')).toBe(false)
  })

  it('reads every field the layout prints, with nothing doubtful', () => {
    expect(parsed.missing).toEqual([])
    expect(parsed.issues).toEqual([])
    expect(parsed.kind).toBe('evolt')
    for (const id of EVOLT_FIELDS) expect(parsed.found, id).toContain(id)
  })

  it('reads the header', () => {
    expect(doc.source).toBe('evolt')
    expect(doc.day).toBe('2025-05-14')
    expect(doc.ts).toBe(dayAt('2025-05-14', 7, 42))
    expect(doc.heightCm).toBe(168)
    expect(doc.weightKg).toBe(64.2)
    expect(doc.report?.ageYears).toBe(34)
    expect(doc.report?.sex).toBe('female')
  })

  it('reads the fifteen composition and metabolic values', () => {
    expect(doc).toMatchObject({
      leanBodyMassKg: 47.6,
      skeletalMuscleMassKg: 26.4,
      proteinKg: 9.9,
      mineralKg: 3.3,
      totalBodyWaterMl: 34_400,
      fatMassKg: 16.6,
      subcutaneousFatKg: 14.5,
      visceralFatKg: 2.1,
      visceralFatAreaCm2: 62,
      bodyFatPct: 25.9,
      visceralFatLevel: 6,
      intracellularFluidMl: 21_500,
      extracellularFluidMl: 12_900,
      bmrKcal: 1398,
      teeKcal: 2153,
    })
  })

  it('reads the reference ranges, with fluids in millilitres', () => {
    expect(doc.referenceRanges).toEqual({
      leanBodyMassKg: { low: 43.1, high: 52.7 },
      skeletalMuscleMassKg: { low: 23.9, high: 29.2 },
      proteinKg: { low: 8.6, high: 10.5 },
      mineralKg: { low: 3, high: 3.6 },
      totalBodyWaterMl: { low: 31_400, high: 38_400 },
      fatMassKg: { low: 10.1, high: 16.2 },
      visceralFatAreaCm2: { low: 40, high: 80 },
      bodyFatPct: { low: 18, high: 28 },
      waistHipRatio: { low: 0.7, high: 0.8 },
      abdominalCircumferenceCm: { high: 88 },
    })
  })

  it('reads the status words', () => {
    expect(doc.report?.flags).toMatchObject({
      leanBodyMassKg: 'optimal',
      fatMassKg: 'high',
      bodyFatPct: 'optimal',
      visceralFatLevel: 'balanced',
      waistHipRatio: 'optimal',
      'segmentalLeanKg.leftArm': 'under',
      'segmentalFatKg.torso': 'high',
      'segmentalFatKg.rightLeg': 'optimal',
    })
    expect(Object.keys(doc.report?.flags ?? {})).toHaveLength(20)
  })

  it('keeps the printed shares for cross-checks without storing them', () => {
    expect(parsed.printed).toEqual({
      'share:subcutaneousFatKg': 22.6,
      'share:visceralFatKg': 3.3,
      'share:intracellularFluidMl': 63,
      'share:extracellularFluidMl': 38,
    })
  })

  it('reads bio age and the score with its scale', () => {
    expect(doc.bioAge).toBe(31)
    expect(doc.wellnessScore).toBe(8.1)
    expect(doc.wellnessScoreMax).toBe(10)
  })

  it('reads lean and fat mass of both arms, the torso and both legs', () => {
    expect(doc.segmentalLeanKg).toEqual({ leftArm: 2.21, rightArm: 2.36, torso: 20.84, leftLeg: 7.32, rightLeg: 7.25 })
    expect(doc.segmentalFatKg).toEqual({ leftArm: 1.12, rightArm: 1.08, torso: 8.4, leftLeg: 3.02, rightLeg: 2.98 })
    expect(doc.report?.segmentRanges?.lean).toEqual({
      leftArm: { low: 2.3, high: 2.82 },
      rightArm: { low: 2.3, high: 2.82 },
      torso: { low: 17.62, high: 21.54 },
      leftLeg: { low: 6.47, high: 7.91 },
      rightLeg: { low: 6.47, high: 7.91 },
    })
    expect(doc.report?.segmentRanges?.fat?.torso).toEqual({ low: 4.9, high: 8.1 })
  })

  it('reads the balance marks', () => {
    expect(doc.report?.balance).toEqual({ upperLower: 'balanced', leftRight: 'unbalanced' })
    const other = parseEvoltReportText(sampleText({ balance: { upperLower: 'unbalanced', leftRight: 'balanced' } }))
    expect(other.doc.report?.balance).toEqual({ upperLower: 'unbalanced', leftRight: 'balanced' })
    const both = parseEvoltReportText(sampleText({ balance: { upperLower: 'unbalanced', leftRight: 'unbalanced' } }))
    expect(both.doc.report?.balance).toEqual({ upperLower: 'unbalanced', leftRight: 'unbalanced' })
  })

  it('reads abdominal circumference with its limit, and the waist to hip ratio', () => {
    expect(doc.abdominalCircumferenceCm).toBe(78.4)
    expect(doc.waistHipRatio).toBe(0.79)
  })

  it('reads the calorie and macronutrient recommendations', () => {
    expect(doc.report?.nutrition).toEqual({
      kcal: { min: 1750, max: 1850 },
      proteinG: { min: 131, max: 139 },
      proteinPct: 30,
      carbsG: { min: 175, max: 185 },
      carbsPct: 40,
      fatG: { min: 58, max: 62 },
      fatPct: 30,
    })
  })

  it('reads the suggested stack and the supplement list', () => {
    expect(doc.report?.goal).toBe('muscle_gain')
    expect(doc.report?.supplements).toEqual(EVOLT_SAMPLE.supplements)
    expect(parseEvoltReportText(sampleText({ goal: 'fat_loss' })).doc.report?.goal).toBe('fat_loss')
    expect(parseEvoltReportText(sampleText({ goal: 'optimal_health' })).doc.report?.goal).toBe('optimal_health')
  })

  it('ignores the explanations page, with or without a page break', () => {
    const joined = sampleText().replace('\f', '')
    expect(parseEvoltReportText(joined).doc).toEqual(doc)
  })

  it('does not depend on the column scale or on blank lines', () => {
    const wide = layoutPages(evoltRuns(), { columnWidth: 2.9 }).split('\n').join('\n\n')
    const again = parseEvoltReportText(wide)
    expect(again.missing).toEqual([])
    expect(again.doc).toEqual(doc)
  })

  it('reads a value and its range joined by a single space', () => {
    // Pull each range up against its value and pad behind it, so the columns to the right stay put.
    const squeezed = sampleText().replace(
      /(\/ (?:Under|Optimal|High))( {2,})(\[[^\]]*\])/g,
      (_, value: string, gap: string, note: string) => `${value} ${note}${' '.repeat(gap.length - 1)}`,
    )
    expect(squeezed).not.toBe(sampleText())
    const again = parseEvoltReportText(squeezed)
    expect(again.missing).toEqual([])
    expect(again.doc).toEqual(doc)
  })

  it('lists a value that is not printed as missing without shifting its neighbours', () => {
    const text = sampleText()
      .split('\n')
      .map((line) => (line.includes('26.4 / Optimal') ? line.replace('26.4 / Optimal', ' '.repeat(14)).replace('[23.9 - 29.2]', ' '.repeat(13)) : line))
      .join('\n')
    const partial = parseEvoltReportText(text)
    expect(partial.missing).toEqual([
      'skeletalMuscleMassKg',
      'flag:skeletalMuscleMassKg',
      'referenceRanges.skeletalMuscleMassKg.low',
      'referenceRanges.skeletalMuscleMassKg.high',
    ])
    expect(partial.doc.skeletalMuscleMassKg).toBeUndefined()
    expect(partial.doc.subcutaneousFatKg).toBe(14.5)
    expect(partial.doc.intracellularFluidMl).toBe(21_500)
    expect(partial.doc.proteinKg).toBe(9.9)
  })

  it('flags a status word that contradicts the printed range', () => {
    const odd = parseEvoltReportText(sampleText({ fat: { value: 12.4, flag: 'High', range: [10.1, 16.2] } }))
    expect(odd.doc.fatMassKg).toBe(12.4)
    expect(odd.issues).toEqual([{ field: 'fatMassKg', level: 'check', message: expect.stringContaining('High') }])
    // A value printed exactly on a bound can carry either word: the device rounds after it decides.
    const edge = parseEvoltReportText(sampleText({ fat: { value: 16.2, flag: 'High', range: [10.1, 16.2] } }))
    expect(edge.issues).toEqual([])
  })

  it('leaves out a zero the device printed for a reading it could not take, and says so', () => {
    const glitch = parseEvoltReportText(sampleText({ abdomen: { value: 0, limit: 88 } }))
    expect(glitch.doc.abdominalCircumferenceCm).toBeUndefined()
    expect(glitch.doc.referenceRanges?.abdominalCircumferenceCm).toEqual({ high: 88 })
    expect(glitch.missing).toEqual([])
    expect(glitch.issues).toEqual([{ field: 'abdominalCircumferenceCm', level: 'check', message: expect.stringContaining('prints 0') }])
    // A zero that can be real stays: a level, a share, a small fat mass.
    const lean = parseEvoltReportText(sampleText({ visceral: { value: 0, share: 0 } }))
    expect(lean.doc.visceralFatKg).toBe(0)
    expect(lean.issues).toEqual([])
  })

  it('understands the other status words', () => {
    const over = parseEvoltReportText(sampleText({ visceralLevel: { value: 12, flag: 'Over Range' } }))
    expect(over.doc.visceralFatLevel).toBe(12)
    expect(over.doc.report?.flags?.visceralFatLevel).toBe('over')
  })

  it('converts a report printed in pounds and says so', () => {
    const pounds = parseEvoltReportText(sampleText({ weight: '141.5 lbs' }))
    expect(pounds.doc.weightKg).toBeCloseTo(64.18, 2)
    expect(pounds.doc.leanBodyMassKg).toBeCloseTo(21.59, 2)
    expect(pounds.doc.totalBodyWaterMl).toBe(15_600)
    expect(pounds.doc.bodyFatPct).toBe(25.9)
    expect(pounds.issues.map((issue) => issue.field)).toContain('weightKg')
  })

  it('reads a month-first date when the day cannot be a month, and keeps noon when no time is printed', () => {
    const american = parseEvoltReportText(sampleText({ date: '05-14-2025' }))
    expect(american.doc.day).toBe('2025-05-14')
    expect(american.doc.ts).toBe(dayAt('2025-05-14', 12))
    expect(american.missing).toEqual(['time'])
  })

  it('returns what it can for text that is not a report', () => {
    const nothing = parseEvoltReportText('Hello\nworld')
    expect(nothing.doc).toEqual({ source: 'evolt', device: 'Evolt 360' })
    expect(nothing.missing).toEqual(EVOLT_FIELDS)
  })

  it('stores every found field where its id says', () => {
    for (const id of parsed.found) {
      if (id.includes(':') || id === 'time') continue
      expect(getAt(doc, id), id).toBeDefined()
    }
  })
})
