import { describe, expect, it } from 'vitest'
import type { BiomarkerResult } from '@/data/types'
import { barScale, compactName, countMarkers, displayUnits, filterMarkers, groupMarkers, historyScale, isUnknownMarkerId, markerName, rangeBand, summarizeMarkers } from './markers'

let counter = 0
const result = (markerId: string, day: string, value: number, extra: Partial<BiomarkerResult> = {}): BiomarkerResult => ({
  id: `r${counter++}`,
  reportId: `report-${day}`,
  markerId,
  day,
  value,
  unit: 'x',
  ...extra,
})

const results: BiomarkerResult[] = [
  result('ldl_cholesterol', '2026-01-10', 3.4),
  result('ldl_cholesterol', '2026-06-10', 2.9),
  result('ldl_cholesterol', '2026-10-10', 2.5),
  result('vitamin_d', '2026-01-10', 46),
  result('vitamin_d', '2026-10-10', 96),
  result('creatinine', '2026-06-10', 98),
  result('creatinine', '2026-10-10', 108),
  result('ferritin', '2026-10-10', 121, { rawValue: 121, rawUnit: 'ng/mL' }),
  result('tsh', '2026-10-10', 3.8, { refLow: 0.5, refHigh: 3.6 }),
  result('custom:bicarbonate', '2026-10-10', 26, { name: 'Bicarbonate', unit: 'mmol/L', refLow: 21, refHigh: 31 }),
  result('custom:mpv', '2026-10-10', 9.8, { name: 'MPV', unit: 'fL' }),
]

describe('summarizeMarkers', () => {
  const markers = summarizeMarkers(results, { sex: 'male' })
  const get = (id: string) => markers.find((m) => m.markerId === id)!

  it('makes one summary per marker, in catalogue order with custom markers last', () => {
    expect(markers.map((m) => m.markerId)).toEqual(['ldl_cholesterol', 'ferritin', 'vitamin_d', 'creatinine', 'tsh', 'custom:bicarbonate', 'custom:mpv'])
  })

  it('takes the latest and the previous result whatever order they arrive in', () => {
    const shuffled = summarizeMarkers([...results].reverse(), { sex: 'male' })
    const ldl = shuffled.find((m) => m.markerId === 'ldl_cholesterol')!
    expect(ldl.latest.value).toBe(2.5)
    expect(ldl.previous?.value).toBe(2.9)
    expect(ldl.results.map((r) => r.day)).toEqual(['2026-01-10', '2026-06-10', '2026-10-10'])
  })

  it('judges the latest result and the direction since the one before', () => {
    expect(get('ldl_cholesterol')).toMatchObject({ status: 'optimal', trend: 'improving', name: 'LDL cholesterol', short: 'LDL-C', category: 'lipids' })
    expect(get('vitamin_d')).toMatchObject({ status: 'optimal', trend: 'improving' })
    expect(get('creatinine')).toMatchObject({ status: 'high', trend: 'worsening' })
    expect(get('ferritin').trend).toBeUndefined()
    expect(get('ferritin').previous).toBeUndefined()
  })

  it('prefers the range printed on the report', () => {
    expect(get('tsh')).toMatchObject({ status: 'high' })
    expect(get('tsh').evaluation.rangeSource).toBe('report')
  })

  it('shows each marker in the unit it was reported in, unless the owner chose one', () => {
    expect(get('ldl_cholesterol').unit).toBe('mmol/L')
    expect(get('ferritin').unit).toBe('ng/mL')
    const chosen = summarizeMarkers(results, { units: { ldl_cholesterol: 'mg/dL', ferritin: 'µg/L' } })
    expect(chosen.find((m) => m.markerId === 'ldl_cholesterol')?.unit).toBe('mg/dL')
    expect(chosen.find((m) => m.markerId === 'ferritin')?.unit).toBe('µg/L')
  })

  it('handles markers the catalogue does not know', () => {
    expect(get('custom:bicarbonate')).toMatchObject({ name: 'Bicarbonate', short: 'Bicarbonate', category: 'other', status: 'in_range', unit: 'mmol/L' })
    expect(get('custom:bicarbonate').def).toBeUndefined()
    expect(get('custom:mpv')).toMatchObject({ status: 'unknown', unit: 'fL' })
  })

  it('returns nothing for no results', () => {
    expect(summarizeMarkers([])).toEqual([])
  })
})

describe('overview', () => {
  const markers = summarizeMarkers(results, { sex: 'male' })

  it('counts markers in and out of range, unjudged and improving', () => {
    expect(countMarkers(markers)).toEqual({ total: 7, inRange: 4, outOfRange: 2, unknown: 1, improving: 2 })
    expect(countMarkers([])).toEqual({ total: 0, inRange: 0, outOfRange: 0, unknown: 0, improving: 0 })
  })

  it('filters', () => {
    expect(filterMarkers(markers, 'all')).toHaveLength(7)
    expect(filterMarkers(markers, 'out').map((m) => m.markerId)).toEqual(['creatinine', 'tsh'])
    expect(filterMarkers(markers, 'improving').map((m) => m.markerId)).toEqual(['ldl_cholesterol', 'vitamin_d'])
  })

  it('groups by category in display order and leaves empty categories out', () => {
    const groups = groupMarkers(markers)
    expect(groups.map((g) => [g.category, g.label, g.markers.length, g.inRange, g.judged])).toEqual([
      ['lipids', 'Heart and lipids', 1, 1, 1],
      ['iron', 'Iron', 1, 1, 1],
      ['nutrients', 'Vitamins and minerals', 1, 1, 1],
      ['kidney', 'Kidney', 1, 0, 1],
      ['thyroid', 'Thyroid', 1, 0, 1],
      ['other', 'Other markers', 2, 1, 1],
    ])
    expect(groupMarkers(filterMarkers(markers, 'out')).map((g) => g.category)).toEqual(['kidney', 'thyroid'])
  })
})

describe('chart helpers', () => {
  const markers = summarizeMarkers(results, { sex: 'male' })
  const get = (id: string) => markers.find((m) => m.markerId === id)!

  it('fits the scale to the whole history and the range', () => {
    const scale = historyScale(get('ldl_cholesterol'))
    expect(scale.min).toBe(0)
    expect(scale.max).toBeGreaterThan(3.4)
    const creatinine = historyScale(get('creatinine'))
    expect(creatinine.min).toBeLessThan(60)
    expect(creatinine.max).toBeGreaterThan(108)
  })

  it('gives a usable scale to a marker without a range', () => {
    const scale = historyScale(get('custom:mpv'))
    expect(scale.min).toBeLessThan(9.8)
    expect(scale.max).toBeGreaterThan(9.8)
    expect(historyScale({ results: [], evaluation: get('custom:mpv').evaluation })).toEqual({ min: 0, max: 1 })
  })

  it('runs an open side of the band to the edge of the scale', () => {
    const scale = { min: 0, max: 6 }
    expect(rangeBand({ high: 3 }, scale)).toEqual({ from: 0, to: 3 })
    expect(rangeBand({ low: 1 }, scale)).toEqual({ from: 1, to: 6 })
    expect(rangeBand({ low: 1, high: 3 }, scale)).toEqual({ from: 1, to: 3 })
    expect(rangeBand(undefined, scale)).toBeUndefined()
    expect(rangeBand({}, scale)).toBeUndefined()
  })
})

describe('barScale', () => {
  it('leaves room on both sides of a two-sided range', () => {
    expect(barScale(80, { low: 60, high: 100 })).toEqual({ min: 50, max: 110 })
    expect(barScale(0.9, { low: 0.4, high: 4 })).toEqual({ min: 0, max: 4.9 })
  })

  it('gives a one-sided range a visible out-of-range side', () => {
    expect(barScale(2.7, { high: 3 })).toEqual({ min: 0, max: expect.closeTo(4.2, 6) })
    expect(barScale(80, { low: 60 })).toEqual({ min: 30, max: 120 })
  })

  it('shows the whole of an optimal band that ends on the open side', () => {
    // Open above 50 with a target of 75 to 125: the bar runs past 125.
    const scale = barScale(96, { low: 50 }, { low: 75, high: 125 })!
    expect(scale.min).toBe(25)
    expect(scale.max).toBeCloseTo(136.25, 6)
    // A target that is open as well changes nothing.
    expect(barScale(80, { low: 60 }, { low: 90 })).toEqual({ min: 30, max: 120 })
    // Nor does one that already fits.
    expect(barScale(80, { low: 60 }, { low: 70, high: 100 })).toEqual({ min: 30, max: 120 })
  })

  it('stretches to hold a value far outside the range', () => {
    const high = barScale(160, { low: 60, high: 100 })!
    expect(high.max).toBeGreaterThan(160)
    expect(high.min).toBe(50)
    const low = barScale(10, { low: 60, high: 100 })!
    expect(low.min).toBeLessThan(10)
    expect(low.min).toBeGreaterThanOrEqual(0)
  })

  it('has no scale without a range', () => {
    expect(barScale(5, undefined)).toBeUndefined()
    expect(barScale(5, {})).toBeUndefined()
  })
})

describe('displayUnits', () => {
  const markers = summarizeMarkers([
    result('uric_acid', '2026-01-10', 350, { rawValue: 0.35, rawUnit: 'mmol/L' }),
    result('uric_acid', '2026-06-10', 340),
    result('sodium', '2026-06-10', 140),
    result('custom:mpv', '2026-10-10', 9.8, { name: 'MPV', unit: 'fL' }),
  ])
  const get = (id: string) => markers.find((m) => m.markerId === id)!

  it('lists the catalogue units and any unit a result was reported in', () => {
    expect(displayUnits(get('uric_acid'))).toEqual(['µmol/L', 'mg/dL', 'mmol/L'])
    expect(displayUnits(get('sodium'))).toEqual(['mmol/L', 'mEq/L'])
  })

  it('has none for a custom marker', () => {
    expect(displayUnits(get('custom:mpv'))).toEqual([])
  })
})

describe('marker names', () => {
  it('names catalogue and custom markers', () => {
    expect(markerName('ldl_cholesterol')).toBe('LDL cholesterol')
    expect(markerName('custom:red_cell_folate')).toBe('Red cell folate')
    expect(markerName('custom:mpv', { name: 'MPV' })).toBe('MPV')
  })

  it('falls back to the abbreviation when the name is too long for a tile', () => {
    expect(compactName({ name: 'Ferritin', short: 'Ferritin' })).toBe('Ferritin')
    expect(compactName({ name: 'Alkaline phosphatase', short: 'ALP' })).toBe('Alkaline phosphatase')
    expect(compactName({ name: 'Mean cell hemoglobin concentration', short: 'MCHC' })).toBe('MCHC')
    expect(compactName({ name: 'Red cell distribution width', short: 'RDW' })).toBe('RDW')
    expect(compactName({ name: 'A custom marker with a long name', short: 'A custom marker with a long name' })).toBe('A custom marker with a long name')
  })

  it('tells an id that is neither from an id that is one of them', () => {
    expect(isUnknownMarkerId('ferritin')).toBe(false)
    expect(isUnknownMarkerId('custom:mpv')).toBe(false)
    expect(isUnknownMarkerId('nonsense')).toBe(true)
  })
})
