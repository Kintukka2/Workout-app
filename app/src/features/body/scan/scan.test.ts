import { describe, expect, it } from 'vitest'
import { SCAN_METRICS, type BodyScan } from '@/data/types'
import { compareScans } from '@/domain/bodycomp'
import { dayAt } from '@/domain/dates'
import { betterOf, changeSummary, coreOf, fatFreeMassKg, ffmiOf, flagOf, flagTone, formatBytes, leadMethod, METHOD_MARK, previousScan, readName, TREND_METRICS } from './derive'
import { blankScan, cleanScan, hasRanges, setField, setMoment, timeOf, visibleSections } from './edit'
import { changeDecimals, changeUnitText, fieldById, formatField, formatFieldWithUnit, fromDisplay, rangePath, SCAN_FIELDS, toDisplay, unitText, VALUE_FIELDS } from './fields'
import type { ScanDoc } from './model'
import { getAt, setAt } from './paths'
import { findDuplicate, isEmptyScan, issuesByField, reviewScan } from './review'

const metric = { weight: 'kg', length: 'cm' } as const
const imperial = { weight: 'lb', length: 'in' } as const

/** A consistent impedance scan: lean and fat add up to weight, fluids add up to body water. */
const scan: ScanDoc = {
  source: 'evolt',
  day: '2025-05-14',
  ts: dayAt('2025-05-14', 7, 42),
  weightKg: 63.9,
  heightCm: 167,
  leanBodyMassKg: 47.6,
  fatMassKg: 16.3,
  bodyFatPct: 25.5,
  subcutaneousFatKg: 13.7,
  visceralFatKg: 2.6,
  totalBodyWaterMl: 34_400,
  intracellularFluidMl: 21_700,
  extracellularFluidMl: 12_700,
  visceralFatLevel: 8,
  referenceRanges: { fatMassKg: { low: 10.1, high: 16.2 }, bodyFatPct: { low: 18, high: 28 }, abdominalCircumferenceCm: { high: 88 } },
  report: { flags: { leanBodyMassKg: 'optimal' } },
}

describe('paths', () => {
  it('reads nested values and array items', () => {
    expect(getAt(scan, 'referenceRanges.fatMassKg.low')).toBe(10.1)
    expect(getAt({ dexa: { regions: [{ region: 'Arms', fatPct: 27 }] } }, 'dexa.regions.0.fatPct')).toBe(27)
    expect(getAt(scan, 'report.nutrition.kcal.min')).toBeUndefined()
  })

  it('writes without mutating and creates the containers on the way', () => {
    const next = setAt(scan, 'report.nutrition.kcal.min', 1760)
    expect(next.report?.nutrition?.kcal?.min).toBe(1760)
    expect(next.report?.flags).toEqual({ leanBodyMassKg: 'optimal' })
    expect(scan.report?.nutrition).toBeUndefined()
  })

  it('removes a container that a cleared value leaves empty', () => {
    const cleared = setAt(setAt(scan, 'referenceRanges.fatMassKg.low', undefined), 'referenceRanges.fatMassKg.high', undefined)
    expect(cleared.referenceRanges).toEqual({ bodyFatPct: { low: 18, high: 28 }, abdominalCircumferenceCm: { high: 88 } })
    expect(setAt({ source: 'manual', segmentalFatKg: { torso: 6 } } as ScanDoc, 'segmentalFatKg.torso', undefined)).toEqual({ source: 'manual' })
  })

  it('sets one cell of a table row', () => {
    const doc = { source: 'dexa', dexa: { regions: [{ region: 'Arms', fatPct: 27 }, { region: 'Legs', fatPct: 29 }] } } as ScanDoc
    const next = setAt(doc, 'dexa.regions.1.fatPct', 31)
    expect(next.dexa?.regions).toEqual([{ region: 'Arms', fatPct: 27 }, { region: 'Legs', fatPct: 31 }])
    expect(doc.dexa?.regions?.[1].fatPct).toBe(29)
  })
})

describe('field catalogue', () => {
  it('has one field per id, each with sane bounds', () => {
    const ids = SCAN_FIELDS.map((field) => field.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const field of SCAN_FIELDS) expect(field.min, field.id).toBeLessThan(field.max)
  })

  it('covers every measurement of the shared scan type', () => {
    for (const info of SCAN_METRICS) expect(fieldById(info.key), info.key).toBeDefined()
  })

  it('links a field to the bounds of its reference range', () => {
    const lean = fieldById('leanBodyMassKg')
    expect(lean?.range).toEqual({ low: 'referenceRanges.leanBodyMassKg.low', high: 'referenceRanges.leanBodyMassKg.high' })
    expect(fieldById('referenceRanges.leanBodyMassKg.low')?.of).toBe('leanBodyMassKg')
    expect(rangePath('segmentalFatKg.leftLeg')).toBe('report.segmentRanges.fat.leftLeg')
    expect(VALUE_FIELDS.every((field) => !field.of)).toBe(true)
  })

  it('converts at the edge: kilograms, centimetres, and litres stored as millilitres', () => {
    expect(toDisplay('l', 34_400, metric)).toBe(34.4)
    expect(fromDisplay('l', 34.4, metric)).toBe(34_400)
    expect(toDisplay('kg', 64.2, imperial)).toBeCloseTo(141.54, 2)
    expect(fromDisplay('kg', 141.54, imperial)).toBeCloseTo(64.2, 2)
    expect(fromDisplay('cm', 65.75, imperial)).toBeCloseTo(167, 1)
    expect(toDisplay('pct', 25.9, imperial)).toBe(25.9)
  })

  it('formats a stored value in the user units', () => {
    const water = fieldById('totalBodyWaterMl')!
    const fat = fieldById('bodyFatPct')!
    const lean = fieldById('leanBodyMassKg')!
    expect(formatFieldWithUnit(water, 34_400, metric)).toBe('34.4 L')
    expect(formatFieldWithUnit(fat, 25.9, metric)).toBe('25.9%')
    expect(formatFieldWithUnit(lean, 47.6, imperial)).toBe('104.9 lb')
    expect(formatField(lean, undefined, metric)).toBe('–')
    expect(unitText('kg', imperial)).toBe('lb')
    expect(unitText('ratio', metric)).toBe('')
    expect(changeDecimals(fieldById('waistHipRatio')!)).toBe(2)
    expect(changeDecimals(fieldById('segmentalLeanKg.torso')!)).toBe(1)
  })
})

describe('the unit of a change', () => {
  it('follows the user units, ready to stand after the number', () => {
    expect(changeUnitText('kg', metric)).toBe(' kg')
    expect(changeUnitText('kg', imperial)).toBe(' lb')
    expect(changeUnitText('cm', imperial)).toBe(' in')
    expect(changeUnitText('kcal', metric)).toBe(' kcal')
  })

  it('counts a change in a percentage in points', () => {
    expect(changeUnitText('pct', metric)).toBe(' pt')
  })

  it('gives nothing for a value that has no unit', () => {
    expect(changeUnitText('ratio', metric)).toBe('')
    expect(changeUnitText('score', metric)).toBe('')
    expect(changeUnitText('index', metric)).toBe('')
  })
})

describe('reviewScan', () => {
  it('finds nothing wrong with a consistent scan', () => {
    expect(reviewScan(scan, undefined, '2025-06-01')).toEqual([])
  })

  it('flags figures that contradict each other', () => {
    const fields = (doc: ScanDoc) => reviewScan(doc, undefined, '2025-06-01').map((issue) => issue.field)
    expect(fields({ ...scan, weightKg: 74.2 })).toEqual(['leanBodyMassKg', 'bodyFatPct'])
    expect(fields({ ...scan, visceralFatKg: 5.2 })).toEqual(['subcutaneousFatKg'])
    expect(fields({ ...scan, extracellularFluidMl: 14_900 })).toEqual(['intracellularFluidMl'])
  })

  it('flags an implausible value and an upside-down range', () => {
    const odd = reviewScan({ ...scan, abdominalCircumferenceCm: 7.8, referenceRanges: { bodyFatPct: { low: 28, high: 18 } } }, undefined, '2025-06-01')
    expect(odd.map((issue) => issue.field)).toEqual(['bodyFatPct', 'abdominalCircumferenceCm'])
  })

  it('flags a date in the future and a missing date', () => {
    expect(reviewScan(scan, undefined, '2025-05-01').map((issue) => issue.field)).toEqual(['day'])
    const { day: _day, ...undated } = scan
    expect(reviewScan(undated)).toEqual([{ field: 'day', level: 'missing', message: 'A scan needs a date.' }])
  })

  it('reports what an importer could not read, until the user fills it in', () => {
    const notes = { missing: ['skeletalMuscleMassKg', 'flag:skeletalMuscleMassKg', 'share:visceralFatKg', 'referenceRanges.fatMassKg.high', 'time'], issues: [] }
    const { referenceRanges: _ranges, ...noRanges } = scan
    const before = reviewScan({ ...noRanges, referenceRanges: { fatMassKg: { low: 10.1 } } }, notes, '2025-06-01')
    expect(before).toEqual([
      { field: 'skeletalMuscleMassKg', level: 'missing', message: 'Not found in the report.' },
      { field: 'fatMassKg', level: 'check', message: 'The reference range was not read.' },
      { field: 'ts', level: 'missing', message: 'No time on the report. Noon is used.' },
    ])
    const after = reviewScan({ ...scan, skeletalMuscleMassKg: 26.6 }, notes, '2025-06-01')
    expect(after.map((issue) => issue.field)).toEqual(['skeletalMuscleMassKg', 'ts'])
    expect(after[0].message).toBe('The status word next to this value was not read.')
  })

  it('passes on the importer\'s own doubts and checks printed shares', () => {
    const notes = { missing: [], issues: [{ field: 'fatMassKg', level: 'check' as const, message: 'Printed as High.' }], printed: { 'share:subcutaneousFatKg': 12 } }
    const issues = reviewScan(scan, notes, '2025-06-01')
    expect(issuesByField(issues).get('fatMassKg')?.[0].message).toBe('Printed as High.')
    expect(issuesByField(issues).has('subcutaneousFatKg')).toBe(true)
  })

  it('allows for bone in a DEXA scan, and for fat stated as a share of soft tissue', () => {
    const dexa: ScanDoc = { source: 'dexa', day: '2025-06-18', weightKg: 61.5, leanBodyMassKg: 42.91, fatMassKg: 16.28, bodyFatPct: 27.5, dexa: { boneMineralContentKg: 2.31 } }
    expect(reviewScan(dexa, undefined, '2025-07-01')).toEqual([])
    expect(reviewScan({ ...dexa, leanBodyMassKg: 40 }, undefined, '2025-07-01').map((issue) => issue.field)).toEqual(['leanBodyMassKg'])
  })
})

describe('duplicates and empty scans', () => {
  const stored = [
    { id: 'a', source: 'evolt', day: '2025-05-14' },
    { id: 'b', source: 'dexa', day: '2025-05-14' },
  ] as const
  it('finds a stored scan of the same source and day', () => {
    expect(findDuplicate(scan, stored)?.id).toBe('a')
    expect(findDuplicate({ ...scan, source: 'inbody' }, stored)).toBeUndefined()
    expect(findDuplicate({ ...scan, day: '2025-05-15' }, stored)).toBeUndefined()
    // A scan is not a duplicate of itself while it is being edited.
    expect(findDuplicate(scan, stored, 'a')).toBeUndefined()
  })

  it('knows a scan with nothing in it', () => {
    expect(isEmptyScan(blankScan('manual'))).toBe(true)
    expect(isEmptyScan({ source: 'manual', heightCm: 174 })).toBe(true)
    expect(isEmptyScan({ source: 'manual', weightKg: 80 })).toBe(false)
    expect(isEmptyScan({ source: 'manual', segmentalLeanKg: { torso: 30 } })).toBe(false)
  })
})

describe('editing', () => {
  it('drops the printed status word when its value or its range changes', () => {
    expect(setField(scan, 'leanBodyMassKg', 48).report?.flags).toBeUndefined()
    expect(setField(scan, 'referenceRanges.leanBodyMassKg.low', 40).report).toBeUndefined()
    expect(setField(scan, 'fatMassKg', 16).report?.flags).toEqual({ leanBodyMassKg: 'optimal' })
  })

  it('sets day and time together', () => {
    const moved = setMoment(scan, '2025-05-20', '18:05')
    expect(moved.day).toBe('2025-05-20')
    expect(moved.ts).toBe(dayAt('2025-05-20', 18, 5))
    expect(timeOf(moved)).toBe('18:05')
    expect(setMoment(scan, '2025-05-20', '').ts).toBe(dayAt('2025-05-20', 12))
    expect(setMoment(scan, undefined, '10:00').day).toBeUndefined()
  })

  it('shows the sections a source has, plus any that hold data or were asked for', () => {
    expect(visibleSections(blankScan('manual'))).toEqual(['basics', 'composition', 'fat', 'water', 'energy', 'segments'])
    expect(visibleSections(blankScan('dexa'))).toEqual(['basics', 'composition', 'fat', 'energy', 'segments', 'android', 'bone'])
    expect(visibleSections({ ...blankScan('manual'), report: { nutrition: { kcal: { min: 2050 } } } })).toContain('nutrition')
    expect(visibleSections(blankScan('manual'), ['bone'])).toContain('bone')
  })

  it('tidies free text before saving', () => {
    const clean = cleanScan({ source: 'manual', notes: '  fasted  ', device: ' ', report: { supplements: ['Creatine', '  ', ' Whey '] } })
    expect(clean).toEqual({ source: 'manual', notes: 'fasted', report: { supplements: ['Creatine', 'Whey'] } })
    expect(hasRanges(scan)).toBe(true)
    expect(hasRanges(blankScan('manual'))).toBe(false)
  })
})

describe('derived values', () => {
  it('reads the status from the printed word first, then from the range', () => {
    expect(flagOf(scan, 'leanBodyMassKg')).toBe('optimal')
    expect(flagOf(scan, 'fatMassKg')).toBe('high')
    expect(flagOf(scan, 'bodyFatPct')).toBe('optimal')
    expect(flagOf({ ...scan, bodyFatPct: 12 }, 'bodyFatPct')).toBe('under')
    expect(flagOf(scan, 'weightKg')).toBeUndefined()
  })

  it('bands an Evolt visceral fat level, which has no range', () => {
    expect(flagOf(scan, 'visceralFatLevel')).toBe('balanced')
    expect(flagOf({ ...scan, visceralFatLevel: 4 }, 'visceralFatLevel')).toBe('optimal')
    expect(flagOf({ ...scan, visceralFatLevel: 12 }, 'visceralFatLevel')).toBe('over')
    expect(flagOf({ ...scan, source: 'manual' }, 'visceralFatLevel')).toBeUndefined()
  })

  it('colours a status by which direction is welcome', () => {
    expect(flagTone('optimal')).toBe('mint')
    expect(flagTone('high', 'higher')).toBe('mint')
    expect(flagTone('high', 'lower')).toBe('coral')
    expect(flagTone('under', 'lower')).toBe('amber')
    expect(betterOf('segmentalFatKg.torso')).toBe('lower')
    expect(betterOf('leanBodyMassKg')).toBe('higher')
    expect(betterOf('weightKg')).toBeUndefined()
  })

  it('finds the scan before one, made the same way', () => {
    const at = (id: string, source: BodyScan['source'], day: string) => ({ id, source, day, ts: dayAt(day, 8), createdAt: 0, updatedAt: 0 }) as BodyScan
    const scans = [at('d', 'evolt', '2025-06-20'), at('c', 'dexa', '2025-06-18'), at('b', 'inbody', '2025-05-14'), at('a', 'dexa', '2025-03-01')]
    expect(previousScan(scans, scans[0])?.id).toBe('b')
    expect(previousScan(scans, scans[1])?.id).toBe('a')
    expect(previousScan(scans, scans[3])).toBeUndefined()
  })

  it('counts bone into the fat-free mass of a DEXA scan', () => {
    expect(fatFreeMassKg(scan)).toBe(47.6)
    expect(fatFreeMassKg({ source: 'dexa', leanBodyMassKg: 42.91, dexa: { boneMineralContentKg: 2.31 } })).toBeCloseTo(45.22, 5)
    expect(fatFreeMassKg({ source: 'dexa', weightKg: 61.5, fatMassKg: 16.28, leanBodyMassKg: 42.91 })).toBeCloseTo(45.22, 5)
    expect(fatFreeMassKg({ source: 'manual', weightKg: 80, bodyFatPct: 25 })).toBe(60)
    expect(ffmiOf(scan)?.ffmi).toBeCloseTo(47.6 / 1.67 ** 2, 5)
    expect(ffmiOf({ source: 'manual', leanBodyMassKg: 60 }, 174)?.ffmi).toBeCloseTo(19.82, 2)
    expect(ffmiOf({ source: 'manual', leanBodyMassKg: 60 })).toBeUndefined()
    expect(coreOf({ source: 'manual', weightKg: 80, bodyFatPct: 25 })).toMatchObject({ fatKg: 20, leanKg: 60 })
  })

  it('words a change in the user\'s unit, as the comparison words it in kilograms', () => {
    const before = { id: 'a', source: 'evolt', day: '2025-05-14', ts: 1, weightKg: 84, leanBodyMassKg: 60, fatMassKg: 24, createdAt: 0, updatedAt: 0 } as BodyScan
    const after = { ...before, id: 'b', day: '2025-06-14', ts: 2, weightKg: 84.2, leanBodyMassKg: 61.2, fatMassKg: 23 }
    const delta = compareScans(before, after)
    expect(changeSummary(delta, 'kg')).toBe(delta.summary)
    expect(changeSummary(delta, 'lb')).toBe('Gained 2.6 lb lean mass and lost 2.2 lb fat.')
    for (const [lean, fat] of [[1, 1], [-1, -1], [-1, 1], [-1, 0], [0, -1], [0, 1], [1, 0], [0, 0]]) {
      const other = compareScans(before, { ...after, leanBodyMassKg: 60 + lean, fatMassKg: 24 + fat, weightKg: 84 + lean + fat })
      expect(changeSummary(other, 'kg'), other.kind).toBe(other.summary)
    }
    expect(formatBytes(574_000)).toBe('561 KB')
    expect(formatBytes(2_200_000)).toBe('2.1 MB')
  })

  it('offers only metrics the catalogue knows for the trend chart', () => {
    expect(TREND_METRICS.map((metric) => metric.key)).toContain('leanBodyMassKg')
    for (const item of TREND_METRICS) expect(item.field.id).toBe(item.key)
  })
})

describe('reading names', () => {
  it('calls a measurement by plain words, with the report\'s abbreviation beside it', () => {
    expect(readName('intracellularFluidMl')).toEqual({ name: 'Inside cells', code: 'ICF' })
    expect(readName('extracellularFluidMl')).toEqual({ name: 'Outside cells', code: 'ECF' })
    expect(readName('bmrKcal')).toEqual({ name: 'Basal rate', code: 'BMR' })
    expect(readName('teeKcal')).toEqual({ name: 'Total expenditure', code: 'TEE' })
    expect(readName('waistHipRatio')).toEqual({ name: 'Waist-hip ratio', code: 'WHR' })
  })

  it('never names a measurement by an abbreviation alone', () => {
    for (const metric of SCAN_METRICS) expect(readName(metric.key).name, metric.key).not.toMatch(/^[A-Z]{2,4}$/)
    for (const metric of TREND_METRICS) expect(metric.label, metric.key).not.toMatch(/^[A-Z]{2,4}$/)
  })

  it('uses the wording of a source when every scan in view shares it', () => {
    expect(readName('leanBodyMassKg').name).toBe('Lean mass')
    expect(readName('leanBodyMassKg', 'dexa').name).toBe('Lean tissue')
    expect(readName('bmrKcal', 'dexa')).toEqual({ name: 'Resting rate', code: 'RMR' })
    expect(readName('wellnessScore', 'evolt').name).toBe('Bio-wellness index')
    expect(readName('wellnessScore', 'inbody').name).toBe('Score')
  })

  it('falls back to the catalogue for a field without a reading name', () => {
    expect(readName('skeletalMuscleMassKg').name).toBe('Skeletal muscle mass')
    expect(readName('dexa.boneDensityGCm2').name).toBe('Bone density, total body')
    expect(readName('not.a.field').name).toBe('not.a.field')
  })
})

describe('methods', () => {
  it('follows the method of the newest scan', () => {
    expect(leadMethod([{ source: 'dexa' }, { source: 'evolt' }])).toBe('dexa')
    expect(leadMethod([{ source: 'inbody' }, { source: 'dexa' }])).toBe('bia')
    expect(leadMethod([])).toBe('bia')
  })

  it('tells the methods apart by the shape of their mark', () => {
    expect(METHOD_MARK.bia).not.toBe(METHOD_MARK.dexa)
  })
})
