// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  BIOMARKERS,
  biomarkersByCategory,
  customMarkerId,
  findBiomarker,
  getBiomarker,
  isCustomMarkerId,
} from '@/data/biomarkers'
import { BIOMARKER_CATEGORIES, type BiomarkerDef } from '@/data/types'
import {
  biomarkerTrend,
  evaluateBiomarker,
  evaluateResult,
  fromCanonicalUnit,
  latestByMarker,
  matchBiomarker,
  normalizeMarkerName,
  normalizeUnit,
  parseLabRange,
  parseLabValue,
  rangeForSex,
  rangeScale,
  toCanonicalUnit,
} from './biomarkers'

const marker = (id: string): BiomarkerDef => {
  const def = getBiomarker(id)
  if (!def) throw new Error(`missing ${id}`)
  return def
}

describe('catalogue', () => {
  it('has about eighty markers with unique ids', () => {
    expect(BIOMARKERS.length).toBeGreaterThanOrEqual(78)
    expect(BIOMARKERS.length).toBeLessThanOrEqual(90)
    expect(new Set(BIOMARKERS.map((d) => d.id)).size).toBe(BIOMARKERS.length)
  })

  it('gives every marker a category, unit, description and at least one reference range', () => {
    for (const def of BIOMARKERS) {
      expect(BIOMARKER_CATEGORIES, def.id).toContain(def.category)
      expect(def.unit.length, def.id).toBeGreaterThan(0)
      expect(def.name.length, def.id).toBeGreaterThan(1)
      expect(def.description.length, def.id).toBeGreaterThan(20)
      expect(def.description.endsWith('.'), def.id).toBe(true)
      expect(def.description.includes('\n'), def.id).toBe(false)
      expect(Number.isInteger(def.decimals) && def.decimals >= 0 && def.decimals <= 2, def.id).toBe(true)
      const ranges = [def.reference.male, def.reference.female].filter(Boolean)
      expect(ranges.length, def.id).toBeGreaterThan(0)
      for (const range of ranges) {
        expect(range!.low !== undefined || range!.high !== undefined, def.id).toBe(true)
      }
    }
  })

  it('keeps every range well-formed and optimal ranges inside or touching the reference', () => {
    for (const def of BIOMARKERS) {
      for (const sex of ['male', 'female'] as const) {
        const ref = def.reference[sex]
        const opt = def.optimal?.[sex]
        for (const range of [ref, opt]) {
          if (range?.low !== undefined && range.high !== undefined) expect(range.low, def.id).toBeLessThan(range.high)
          if (range?.low !== undefined) expect(range.low, def.id).toBeGreaterThanOrEqual(0)
        }
        if (!ref || !opt) continue
        if (ref.low !== undefined && opt.low !== undefined) expect(opt.low, def.id).toBeGreaterThanOrEqual(ref.low)
        if (ref.high !== undefined && opt.high !== undefined) expect(opt.high, def.id).toBeLessThanOrEqual(ref.high)
        // The optimal band must overlap the reference range.
        if (ref.high !== undefined && opt.low !== undefined) expect(opt.low, def.id).toBeLessThan(ref.high)
        if (ref.low !== undefined && opt.high !== undefined) expect(opt.high, def.id).toBeGreaterThan(ref.low)
      }
    }
  })

  it('has no two markers answering to the same name', () => {
    const seen = new Map<string, string>()
    for (const def of BIOMARKERS) {
      const names = new Set([def.id, def.name, ...(def.short ? [def.short] : []), ...def.aliases].map(normalizeMarkerName))
      for (const name of names) {
        expect(name.length, `${def.id} has an empty alias`).toBeGreaterThan(0)
        const other = seen.get(name)
        expect(other, `"${name}" is used by ${other} and ${def.id}`).toBeUndefined()
        seen.set(name, def.id)
      }
    }
  })

  it('has positive conversion factors and distinct alternative units', () => {
    for (const def of BIOMARKERS) {
      const units = new Set([normalizeUnit(def.unit)])
      for (const alt of def.altUnits ?? []) {
        expect(alt.factor, def.id).toBeGreaterThan(0)
        const unit = normalizeUnit(alt.unit)
        expect(units.has(unit), `${def.id} repeats unit ${alt.unit}`).toBe(false)
        units.add(unit)
      }
    }
  })

  it('covers every category', () => {
    const grouped = biomarkersByCategory()
    expect(grouped.map((g) => g.category)).toEqual([...BIOMARKER_CATEGORIES])
    for (const group of grouped) expect(group.markers.length, group.category).toBeGreaterThan(0)
    expect(grouped.reduce((sum, g) => sum + g.markers.length, 0)).toBe(BIOMARKERS.length)
  })

  it('looks markers up by id', () => {
    expect(getBiomarker('ldl_cholesterol')?.name).toBe('LDL cholesterol')
    expect(getBiomarker('nope')).toBeUndefined()
  })

  it('builds ids for custom markers', () => {
    expect(customMarkerId('Vitamin C (plasma)')).toBe('custom:vitamin_c_plasma')
    expect(customMarkerId('  ')).toBe('custom:marker')
    expect(isCustomMarkerId('custom:vitamin_c')).toBe(true)
    expect(isCustomMarkerId('ferritin')).toBe(false)
  })
})

describe('matching report rows', () => {
  it('matches English names, abbreviations and aliases', () => {
    expect(findBiomarker('LDL Cholesterol')?.id).toBe('ldl_cholesterol')
    expect(findBiomarker('ldl-c')?.id).toBe('ldl_cholesterol')
    expect(findBiomarker('HDL')?.id).toBe('hdl_cholesterol')
    expect(findBiomarker('Haemoglobin')?.id).toBe('hemoglobin')
    expect(findBiomarker('Vitamin D')?.id).toBe('vitamin_d')
    expect(findBiomarker('25(OH)D')?.id).toBe('vitamin_d')
    expect(findBiomarker('C-reactive protein')?.id).toBe('hs_crp')
    expect(findBiomarker('Vitamin B12')?.id).toBe('vitamin_b12')
    expect(findBiomarker('B12')?.id).toBe('vitamin_b12')
    expect(findBiomarker('K')?.id).toBe('potassium')
  })

  it('matches Finnish lab codes with any specimen prefix', () => {
    expect(findBiomarker('fP-Kol-LDL')?.id).toBe('ldl_cholesterol')
    expect(findBiomarker('fP-Kol')?.id).toBe('total_cholesterol')
    expect(findBiomarker('fP-Trigly')?.id).toBe('triglycerides')
    expect(findBiomarker('B -Hb')?.id).toBe('hemoglobin')
    expect(findBiomarker('B-Leuk')?.id).toBe('wbc')
    expect(findBiomarker('E-MCV')?.id).toBe('mcv')
    expect(findBiomarker('P-ALAT')?.id).toBe('alt')
    expect(findBiomarker('P -Krea')?.id).toBe('creatinine')
    expect(findBiomarker('Pt-GFReEPI')?.id).toBe('egfr')
    expect(findBiomarker('S-TSH')?.id).toBe('tsh')
    expect(findBiomarker('P-TSH')?.id).toBe('tsh')
    expect(findBiomarker('S-T4-V')?.id).toBe('free_t4')
    expect(findBiomarker('S-Testo')?.id).toBe('testosterone')
    expect(findBiomarker('S-D-25')?.id).toBe('vitamin_d')
    expect(findBiomarker('P-Ferrit')?.id).toBe('ferritin')
    expect(findBiomarker('S-B12-TC2')?.id).toBe('active_b12')
    expect(findBiomarker('fS-Folaat')?.id).toBe('folate')
    expect(findBiomarker('P-CRP')?.id).toBe('hs_crp')
    expect(findBiomarker('B-La')?.id).toBe('esr')
    expect(findBiomarker('B-HbA1c')?.id).toBe('hba1c')
  })

  it('does not confuse urine or red-cell tests with blood tests', () => {
    expect(findBiomarker('U-Krea')).toBeUndefined()
    expect(findBiomarker('fE-Folaat')).toBeUndefined()
  })

  it('returns nothing for unknown or empty names', () => {
    expect(findBiomarker('Unobtainium')).toBeUndefined()
    expect(findBiomarker('')).toBeUndefined()
    expect(findBiomarker(' - ')).toBeUndefined()
    expect(matchBiomarker([], 'LDL')).toBeUndefined()
  })

  it('normalises names', () => {
    expect(normalizeMarkerName('fP-Kol-LDL')).toBe('kolldl')
    expect(normalizeMarkerName('  S -TSH ')).toBe('tsh')
    expect(normalizeMarkerName('Lipoprotein(a)')).toBe('lipoproteina')
    expect(normalizeMarkerName('D-vitamiini')).toBe('dvitamiini')
  })
})

describe('evaluation', () => {
  it('picks the range for a sex, or the widest span when unknown', () => {
    const hb = marker('hemoglobin')
    expect(rangeForSex(hb.reference, 'male')).toEqual({ low: 134, high: 167 })
    expect(rangeForSex(hb.reference, 'female')).toEqual({ low: 117, high: 155 })
    expect(rangeForSex(hb.reference, undefined)).toEqual({ low: 117, high: 167 })
    expect(rangeForSex(marker('psa').reference, 'female')).toBeUndefined()
    expect(rangeForSex(marker('psa').reference, undefined)).toEqual({ high: 4 })
    expect(rangeForSex(undefined, 'male')).toBeUndefined()
    // An open bound on either side stays open.
    expect(rangeForSex(marker('alt').reference, undefined)).toEqual({ high: 50 })
    expect(rangeForSex(marker('hdl_cholesterol').reference, undefined)).toEqual({ low: 1 })
  })

  it('grades a value with an optimal band', () => {
    const ldl = marker('ldl_cholesterol')
    expect(evaluateBiomarker(ldl, 2.2).status).toBe('optimal')
    expect(evaluateBiomarker(ldl, 2.8).status).toBe('in_range')
    expect(evaluateBiomarker(ldl, 3.4).status).toBe('high')
    const result = evaluateBiomarker(ldl, 2.8, { sex: 'male' })
    expect(result).toMatchObject({ label: 'In range', rangeSource: 'catalogue', range: { high: 3 }, optimal: { high: 2.6 } })
  })

  it('grades a two-sided range and treats its bounds as inside', () => {
    const tsh = marker('tsh')
    expect(evaluateBiomarker(tsh, 0.2).status).toBe('low')
    expect(evaluateBiomarker(tsh, 0.4).status).toBe('in_range')
    expect(evaluateBiomarker(tsh, 0.5).status).toBe('optimal')
    expect(evaluateBiomarker(tsh, 2.5).status).toBe('optimal')
    expect(evaluateBiomarker(tsh, 3.2).status).toBe('in_range')
    expect(evaluateBiomarker(tsh, 4).status).toBe('in_range')
    expect(evaluateBiomarker(tsh, 4.01).status).toBe('high')
  })

  it('uses the sex-specific range', () => {
    const hb = marker('hemoglobin')
    expect(evaluateBiomarker(hb, 125, { sex: 'male' }).status).toBe('low')
    expect(evaluateBiomarker(hb, 125, { sex: 'female' }).status).toBe('in_range')
    expect(evaluateBiomarker(hb, 125).status).toBe('in_range')
    expect(evaluateBiomarker(hb, 160, { sex: 'female' }).status).toBe('high')
  })

  it('prefers the range printed on the report', () => {
    const wbc = marker('wbc')
    expect(evaluateBiomarker(wbc, 9).status).toBe('in_range')
    const reported = evaluateBiomarker(wbc, 9, { refLow: 3.4, refHigh: 8.2 })
    expect(reported).toMatchObject({ status: 'high', rangeSource: 'report', range: { low: 3.4, high: 8.2 } })
    // A one-sided report range is used as is.
    expect(evaluateBiomarker(marker('ldl_cholesterol'), 2.9, { refHigh: 2.5 }).status).toBe('high')
    // Inside the report range the catalogue's optimal band still applies.
    expect(evaluateBiomarker(marker('tsh'), 1.5, { refLow: 0.5, refHigh: 3.6 }).status).toBe('optimal')
  })

  it('reports unknown when there is nothing to judge against', () => {
    expect(evaluateBiomarker(marker('estradiol'), 400, { sex: 'female' })).toMatchObject({ status: 'unknown', rangeSource: 'none', label: 'No range' })
    expect(evaluateBiomarker(undefined, 5).status).toBe('unknown')
    expect(evaluateBiomarker(undefined, 5, { refLow: 1, refHigh: 4 }).status).toBe('high')
    expect(evaluateBiomarker(marker('tsh'), Number.NaN).status).toBe('unknown')
  })

  it('evaluates a stored result', () => {
    const evaluation = evaluateResult(marker('ferritin'), { value: 22, refLow: 30, refHigh: 400 }, 'male')
    expect(evaluation.status).toBe('low')
    expect(evaluateResult(marker('ferritin'), { value: 22 }, 'female').status).toBe('in_range')
  })

  it('builds an axis that fits the ranges and the value', () => {
    expect(rangeScale(2, { low: 1, high: 3 })).toEqual({ min: 0.5, max: 3.5 })
    // "Under 3": starts at zero and leaves room above.
    expect(rangeScale(2, { high: 3 })).toEqual({ min: 0, max: 4.5 })
    // "Over 60".
    expect(rangeScale(90, { low: 60 })).toEqual({ min: 30, max: 120 })
    // A value outside the axis stretches it.
    const stretched = rangeScale(9, { low: 1, high: 3 })!
    expect(stretched.max).toBeGreaterThan(9)
    const low = rangeScale(0.1, { low: 1, high: 3 })!
    expect(low.min).toBeLessThanOrEqual(0.1)
    expect(low.min).toBeGreaterThanOrEqual(0)
    expect(rangeScale(2, undefined)).toBeUndefined()
    expect(rangeScale(2, {})).toBeUndefined()
    const withOptimal = rangeScale(1.2, { high: 3 }, { high: 2.6 })!
    expect(withOptimal.min).toBe(0)
    expect(withOptimal.max).toBeGreaterThan(3)
  })
})

describe('units', () => {
  it('normalises unit spellings', () => {
    expect(normalizeUnit('µmol/L')).toBe('umol/l')
    expect(normalizeUnit('μmol / l')).toBe('umol/l')
    expect(normalizeUnit('mcg/L')).toBe('ug/l')
    expect(normalizeUnit('10^9/L')).toBe('e9/l')
    expect(normalizeUnit('x10^9/L')).toBe('e9/l')
    expect(normalizeUnit('E9/l')).toBe('e9/l')
    expect(normalizeUnit('10e12/L')).toBe('e12/l')
    expect(normalizeUnit('mIU/L')).toBe('mu/l')
    expect(normalizeUnit('IU/L')).toBe('u/l')
    expect(normalizeUnit('mL/min/1.73m²')).toBe('ml/min/1.73m2')
  })

  it('converts conventional units to canonical', () => {
    expect(toCanonicalUnit(marker('ldl_cholesterol'), 100, 'mg/dL')).toBeCloseTo(2.586, 3)
    expect(toCanonicalUnit(marker('glucose'), 90, 'mg/dl')).toBeCloseTo(4.995, 3)
    expect(toCanonicalUnit(marker('testosterone'), 600, 'ng/dL')).toBeCloseTo(20.82, 2)
    expect(toCanonicalUnit(marker('vitamin_d'), 40, 'ng/mL')).toBeCloseTo(99.84, 2)
    expect(toCanonicalUnit(marker('creatinine'), 1, 'mg/dL')).toBeCloseTo(88.4, 6)
    expect(toCanonicalUnit(marker('hemoglobin'), 15, 'g/dL')).toBe(150)
    expect(toCanonicalUnit(marker('tsh'), 2, 'mIU/L')).toBe(2)
    expect(toCanonicalUnit(marker('wbc'), 6.1, 'E9/l')).toBe(6.1)
  })

  it('converts HbA1c with its offset, both ways', () => {
    const hba1c = marker('hba1c')
    expect(toCanonicalUnit(hba1c, 5.4, '%')).toBeCloseTo(35.5, 1)
    expect(toCanonicalUnit(hba1c, 6.5, '%')).toBeCloseTo(47.5, 1)
    expect(fromCanonicalUnit(hba1c, 42, '%')).toBeCloseTo(5.99, 2)
    expect(fromCanonicalUnit(hba1c, toCanonicalUnit(hba1c, 5.8, '%')!, '%')).toBeCloseTo(5.8, 9)
  })

  it('passes canonical and missing units through and rejects unknown ones', () => {
    const ldl = marker('ldl_cholesterol')
    expect(toCanonicalUnit(ldl, 2.5, 'mmol/l')).toBe(2.5)
    expect(toCanonicalUnit(ldl, 2.5, undefined)).toBe(2.5)
    expect(toCanonicalUnit(ldl, 2.5, '')).toBe(2.5)
    expect(toCanonicalUnit(ldl, 2.5, 'furlongs')).toBeUndefined()
    expect(fromCanonicalUnit(ldl, 2.586, 'mg/dL')).toBeCloseTo(100, 6)
    expect(fromCanonicalUnit(ldl, 2.5, 'mmol/L')).toBe(2.5)
    expect(fromCanonicalUnit(ldl, 2.5, 'furlongs')).toBeUndefined()
  })
})

describe('parsing', () => {
  it('reads values as labs print them', () => {
    expect(parseLabValue('4.2')).toEqual({ value: 4.2 })
    expect(parseLabValue(' 4,2 ')).toEqual({ value: 4.2 })
    expect(parseLabValue('<0,3')).toEqual({ value: 0.3, comparator: '<' })
    expect(parseLabValue('> 90')).toEqual({ value: 90, comparator: '>' })
    expect(parseLabValue('152')).toEqual({ value: 152 })
    expect(parseLabValue('neg')).toBeUndefined()
    expect(parseLabValue('')).toBeUndefined()
    expect(parseLabValue('1.2.3')).toBeUndefined()
  })

  it('reads reference ranges', () => {
    expect(parseLabRange('3.5 - 5.0')).toEqual({ low: 3.5, high: 5 })
    expect(parseLabRange('3,5–5,0')).toEqual({ low: 3.5, high: 5 })
    expect(parseLabRange('134-167')).toEqual({ low: 134, high: 167 })
    expect(parseLabRange('< 5.0')).toEqual({ high: 5 })
    expect(parseLabRange('alle 3,0')).toEqual({ high: 3 })
    expect(parseLabRange('> 1.0')).toEqual({ low: 1 })
    expect(parseLabRange('yli 60')).toEqual({ low: 60 })
    expect(parseLabRange('≥ 60')).toEqual({ low: 60 })
    expect(parseLabRange('normal')).toBeUndefined()
    expect(parseLabRange('')).toBeUndefined()
  })
})

describe('trend and latest', () => {
  it('judges movement relative to the target band', () => {
    const ldl = marker('ldl_cholesterol')
    expect(biomarkerTrend(ldl, 3.6, 3.1)).toBe('improving')
    expect(biomarkerTrend(ldl, 3.1, 3.6)).toBe('worsening')
    // Both inside the optimal band: lower is still better for LDL.
    expect(biomarkerTrend(ldl, 2.4, 2.0)).toBe('improving')
    expect(biomarkerTrend(ldl, 2.0, 2.4)).toBe('worsening')
    const ferritin = marker('ferritin')
    expect(biomarkerTrend(ferritin, 25, 45, 'male')).toBe('improving')
    expect(biomarkerTrend(ferritin, 250, 320, 'male')).toBe('worsening')
    // Inside the band with no preferred direction.
    expect(biomarkerTrend(ferritin, 90, 120, 'male')).toBe('steady')
  })

  it('treats tiny changes as steady', () => {
    const ldl = marker('ldl_cholesterol')
    expect(biomarkerTrend(ldl, 3.0, 3.0)).toBe('steady')
    expect(biomarkerTrend(ldl, 3.0, 3.01)).toBe('steady')
    expect(biomarkerTrend(undefined, 5, 9)).toBe('steady')
  })

  it('falls back to the reference range and the better direction', () => {
    const hdl = marker('hdl_cholesterol')
    expect(biomarkerTrend(hdl, 0.8, 0.95, 'male')).toBe('improving')
    expect(biomarkerTrend(hdl, 1.6, 1.8, 'male')).toBe('improving')
    const crea = marker('creatinine')
    expect(biomarkerTrend(crea, 110, 104, 'male')).toBe('improving')
    expect(biomarkerTrend(crea, 80, 90, 'male')).toBe('steady')
  })

  it('finds the latest result per marker', () => {
    const results = [
      { markerId: 'ldl_cholesterol', day: '2026-01-10', value: 3.1 },
      { markerId: 'ldl_cholesterol', day: '2026-06-10', value: 2.7 },
      { markerId: 'tsh', day: '2026-03-01', value: 1.9 },
      { markerId: 'ldl_cholesterol', day: '2026-03-01', value: 2.9 },
    ]
    const latest = latestByMarker(results)
    expect(latest.size).toBe(2)
    expect(latest.get('ldl_cholesterol')?.value).toBe(2.7)
    expect(latest.get('tsh')?.value).toBe(1.9)
  })
})
