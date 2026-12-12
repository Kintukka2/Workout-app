import { describe, expect, it } from 'vitest'
import { dayAt } from '@/domain/dates'
import { DEXA_DETAIL_FIELDS, DEXA_FIELDS, isDexaReport, parseDexaReportText } from './dexa'
import { isEvoltReport } from './evolt'
import { DEXA_SAMPLE, dexaCoverText, dexaScannerText, dexaText } from './fixtures/dexa'
import { evoltRuns } from './fixtures/evolt'
import { layoutPages } from './pdfLayout'

describe('parseDexaReportText', () => {
  const parsed = parseDexaReportText(dexaText())
  const { doc } = parsed

  it('recognises the report and is not confused with an Evolt report', () => {
    expect(isDexaReport(dexaText())).toBe(true)
    expect(isDexaReport(dexaCoverText())).toBe(true)
    expect(isEvoltReport(dexaText())).toBe(false)
    expect(isDexaReport(layoutPages(evoltRuns()))).toBe(false)
  })

  it('reads every headline figure and every detail of a full printout, with nothing doubtful', () => {
    expect(parsed.kind).toBe('dexa')
    expect(parsed.missing).toEqual([])
    expect(parsed.issues).toEqual([])
    for (const id of [...DEXA_FIELDS, ...DEXA_DETAIL_FIELDS]) expect(parsed.found, id).toContain(id)
  })

  it('reads date, device, height, age and sex', () => {
    expect(doc.source).toBe('dexa')
    expect(doc.device).toBe('Lunar Prodigy')
    expect(doc.day).toBe('2025-06-18')
    expect(doc.ts).toBe(dayAt('2025-06-18', 12))
    expect(doc.heightCm).toBe(165)
    expect(doc.report?.ageYears).toBe(35)
    expect(doc.report?.sex).toBe('female')
  })

  it('takes totals from the scanner table: measured mass, fat %, fat and lean tissue, with bone apart', () => {
    expect(doc.weightKg).toBe(61.5)
    expect(doc.bodyFatPct).toBe(27.5)
    expect(doc.fatMassKg).toBe(16.28)
    expect(doc.leanBodyMassKg).toBe(42.91)
    expect(doc.dexa?.boneMineralContentKg).toBe(2.31)
    expect(doc.bmi).toBe(22.5)
    // Fat, lean and bone add up to the measured mass.
    expect((doc.fatMassKg ?? 0) + (doc.leanBodyMassKg ?? 0) + (doc.dexa?.boneMineralContentKg ?? 0)).toBeCloseTo(61.5, 5)
  })

  it('reads visceral fat as area, mass and volume, with the healthy limit', () => {
    expect(doc.visceralFatAreaCm2).toBe(61)
    expect(doc.visceralFatKg).toBe(0.292)
    expect(doc.report?.visceralFatVolumeCm3).toBe(310)
    expect(doc.referenceRanges).toEqual({ visceralFatAreaCm2: { high: 100 } })
  })

  it('reads android and gynoid fat, their ratio, resting metabolic rate and the muscle index', () => {
    expect(doc.dexa).toMatchObject({ androidFatPct: 27.4, gynoidFatPct: 33.3, agRatio: 0.82, rsmi: 7.21 })
    expect(doc.bmrKcal).toBe(1402)
  })

  it('reads the regional table in kilograms, without the difference rows', () => {
    const regions = doc.dexa?.regions ?? []
    expect(regions.map((row) => row.region)).toEqual([
      'Arms',
      'Arm Right',
      'Arm Left',
      'Legs',
      'Leg Right',
      'Leg Left',
      'Trunk',
      'Trunk Right',
      'Trunk Left',
      'Android',
      'Gynoid',
      'Total',
      'Total Right',
      'Total Left',
    ])
    expect(regions.find((row) => row.region === 'Leg Left')).toEqual({
      region: 'Leg Left',
      fatPct: 29.4,
      totalMassKg: 10.9,
      fatMassKg: 3.09,
      leanMassKg: 7.42,
      bmcKg: 0.425,
    })
  })

  it('fills the five segments from the regions', () => {
    expect(doc.segmentalLeanKg).toEqual({ leftArm: 2.27, rightArm: 2.38, torso: 20.12, leftLeg: 7.42, rightLeg: 7.56 })
    expect(doc.segmentalFatKg).toEqual({ leftArm: 0.87, rightArm: 0.85, torso: 7.48, leftLeg: 3.09, rightLeg: 3.15 })
  })

  it('reads bone density of the total body and the lumbar spine', () => {
    expect(doc.dexa).toMatchObject({ boneDensityGCm2: 1.142, tScore: 0.6, zScore: 0.4 })
    expect(doc.report?.spine).toEqual({ bmdGCm2: 1.208, tScore: 0.3, zScore: 0.5 })
  })

  it('reads the densitometry layout: bone density by region, scores on the total row', () => {
    const other = parseDexaReportText(dexaText({}, 'densitometry'))
    expect(other.doc.report?.boneRegions).toEqual([
      { region: 'Head', bmdGCm2: 2.104 },
      { region: 'Arms', bmdGCm2: 0.842 },
      { region: 'Legs', bmdGCm2: 1.215 },
      { region: 'Trunk', bmdGCm2: 0.921 },
      { region: 'Ribs', bmdGCm2: 0.688 },
      { region: 'Spine', bmdGCm2: 1.064 },
      { region: 'Pelvis', bmdGCm2: 1.087 },
      { region: 'Total', bmdGCm2: 1.142 },
    ])
    expect(other.doc.dexa).toMatchObject({ boneDensityGCm2: 1.142, tScore: 0.6, zScore: 0.4 })
  })

  it('parses the scanner printout on its own', () => {
    const scanner = parseDexaReportText(dexaScannerText())
    expect(scanner.missing).toEqual([])
    expect(scanner.doc.day).toBe('2025-06-18')
    expect(scanner.doc.weightKg).toBe(61.5)
    expect(scanner.doc.dexa?.rsmi).toBe(7.21)
    // Only the cover page prints the healthy limit.
    expect(scanner.doc.referenceRanges).toBeUndefined()
  })

  it('parses cover pages on their own, best effort', () => {
    const cover = parseDexaReportText(dexaCoverText())
    expect(cover.missing).toEqual([])
    expect(cover.doc).toMatchObject({
      day: '2025-06-18',
      heightCm: 165,
      weightKg: 61.5,
      bodyFatPct: 27.5,
      leanBodyMassKg: 42.91,
      fatMassKg: 16.28,
      visceralFatAreaCm2: 61,
      dexa: { androidFatPct: 27.4, gynoidFatPct: 33.3, agRatio: 0.82, rsmi: 7.21, boneDensityGCm2: 1.142 },
      report: { ageYears: 35, spine: { bmdGCm2: 1.208, zScore: 0.5 } },
    })
    expect(cover.doc.dexa?.regions).toBeUndefined()
    expect(cover.doc.segmentalLeanKg).toBeUndefined()
  })

  it('prefers the scanner table and reports a cover figure that disagrees with it', () => {
    const stale = parseDexaReportText(dexaText({ cover: { ...DEXA_SAMPLE.cover, lean: ['Total Fat Free Mass', '45.90'] } }))
    expect(stale.doc.leanBodyMassKg).toBe(42.91)
    expect(stale.issues).toHaveLength(1)
    expect(stale.issues[0]).toMatchObject({ field: 'leanBodyMassKg', level: 'check' })
    expect(stale.issues[0].message).toContain('45.9')
    expect(stale.issues[0].message).toContain('45.22')

    const agreeing = parseDexaReportText(dexaText({ cover: { ...DEXA_SAMPLE.cover, lean: ['Total Fat Free Mass', '45.22'] } }))
    expect(agreeing.issues).toEqual([])
  })

  it('warns when a cover page only gives fat-free mass', () => {
    const cover = parseDexaReportText(dexaCoverText({ cover: { ...DEXA_SAMPLE.cover, lean: ['Total Fat Free Mass', '45.22'] } }))
    expect(cover.doc.leanBodyMassKg).toBe(45.22)
    expect(cover.issues.map((issue) => issue.field)).toEqual(['leanBodyMassKg'])
  })

  it('reads a single-digit day and reports dates that disagree', () => {
    const early = parseDexaReportText(dexaText({ coverDate: 'Friday 4th July 2025', measured: '4/07/2025' }))
    expect(early.doc.day).toBe('2025-07-04')
    expect(early.issues).toEqual([])

    const mismatch = parseDexaReportText(dexaText({ coverDate: 'Friday 4th July 2025', measured: '18/06/2025' }))
    expect(mismatch.doc.day).toBe('2025-06-18')
    expect(mismatch.issues.map((issue) => issue.field)).toEqual(['day'])
  })

  it('reads slash dates month first when the written date says so', () => {
    const american = parseDexaReportText(dexaText({ coverDate: '4th July 2025', measured: '7/04/2025', born: '2/14/1990' }))
    expect(american.doc.day).toBe('2025-07-04')
    expect(american.doc.report?.ageYears).toBe(35)
    expect(american.issues).toEqual([])
  })

  it('lists the headline figures a report does not have', () => {
    const nothing = parseDexaReportText('DEXA\nNothing else here')
    expect(nothing.doc).toEqual({ source: 'dexa' })
    expect(nothing.missing).toEqual(DEXA_FIELDS)
  })
})
