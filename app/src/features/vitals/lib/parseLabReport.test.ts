import { describe, expect, it } from 'vitest'
import { AU_CUMULATIVE, AU_PAGES, NORDIC, PLAIN_TEXT, UK_BRACKETS, US_RANGE_THEN_UNIT, US_UNIT_THEN_RANGE } from './__fixtures__/labReports'
import { parseLabReport, type ParsedLabReport, type ParsedRow } from './parseLabReport'

const TODAY = '2026-12-12'
const parse = (text: string): ParsedLabReport => parseLabReport(text, { today: TODAY })

/** The row of a marker (the one to keep, when a report repeats itself). */
function row(report: ParsedLabReport, markerId: string, day?: string): ParsedRow {
  const found = report.rows.find((r) => r.markerId === markerId && !r.duplicate && (day === undefined || r.day === day))
  if (!found) throw new Error(`no row for ${markerId}`)
  return found
}

const quantitative = (report: ParsedLabReport): ParsedRow[] => report.rows.filter((r) => r.kind === 'quantitative' && !r.duplicate)
const named = (report: ParsedLabReport, name: string): ParsedRow | undefined => report.rows.find((r) => r.name === name)

describe('fixed-width cumulative report', () => {
  const report = parse(AU_CUMULATIVE)

  it('reads the laboratory, the collection day and the fasting state from the page headers', () => {
    expect(report.lab).toBe('Example Clinical Labs')
    expect(report.day).toBe('2026-03-09')
    expect(report.fasting).toBe(true)
    expect(report.dateOrder).toBe('dmy')
    expect(report.pages).toBe(12)
  })

  it('reads value, range and unit when the range comes before the unit', () => {
    expect(row(report, 'hemoglobin')).toMatchObject({ name: 'HAEMOGLOBIN', value: 151, unit: 'g/L', refLow: 130, refHigh: 180, day: '2026-03-04' })
    expect(row(report, 'sodium')).toMatchObject({ value: 140, unit: 'mmol/L', refLow: 134, refHigh: 146 })
    expect(row(report, 'creatinine')).toMatchObject({ value: 96, unit: 'µmol/L', refLow: 58, refHigh: 108 })
  })

  it('reads value, unit and range when the unit comes first', () => {
    expect(row(report, 'testosterone')).toMatchObject({ value: 18.4, unit: 'nmol/L', refLow: 7.5, refHigh: 29.5 })
    expect(row(report, 'tsh')).toMatchObject({ value: 1.84, unit: 'mIU/L', refLow: 0.45, refHigh: 4.2 })
  })

  it('separates a unit glued to the closing bracket of its range', () => {
    expect(row(report, 'rbc')).toMatchObject({ value: 5.02, unit: '10^12/L', refLow: 4.4, refHigh: 6.2 })
    expect(row(report, 'mch')).toMatchObject({ value: 30.1, unit: 'pg', refLow: 26.5, refHigh: 33 })
    expect(row(report, 'rdw')).toMatchObject({ value: 12.9, unit: '%', refLow: 10.5, refHigh: 14.5 })
  })

  it('restores powers of ten that lost their superscript', () => {
    expect(row(report, 'wbc')).toMatchObject({ name: 'WCC', value: 6.2, unit: '10^9/L', refLow: 3.8, refHigh: 10.8 })
    expect(row(report, 'platelets')).toMatchObject({ value: 262, unit: '10^9/L' })
  })

  it('reads one-sided intervals and values given as a bound', () => {
    const monocytes = row(report, 'monocytes')
    expect(monocytes).toMatchObject({ value: 0.5, refHigh: 0.9 })
    expect(monocytes.refLow).toBeUndefined()
    expect(row(report, 'basophils')).toMatchObject({ value: 0.2, comparator: '<', refHigh: 0.4 })
    const egfr = row(report, 'egfr')
    expect(egfr).toMatchObject({ value: 85, comparator: '>', refLow: 60, unit: 'mL/min/1.73m²' })
    expect(egfr.refHigh).toBeUndefined()
    expect(row(report, 'total_cholesterol')).toMatchObject({ name: 'Total Chol.', value: 4.7, refHigh: 5.2, unit: 'mmol/L' })
  })

  it('keeps a row that has no range, and one that has no unit', () => {
    const hct = row(report, 'hematocrit')
    expect(hct).toMatchObject({ value: 0.45, refLow: 0.38, refHigh: 0.52 })
    expect(hct.unit).toBeUndefined()
    const b12 = row(report, 'vitamin_b12')
    expect(b12).toMatchObject({ value: 388, unit: 'pmol/L' })
    expect(b12.refLow).toBeUndefined()
    expect(named(report, 'MPV')).toMatchObject({ kind: 'quantitative', value: 9.8, unit: 'fL' })
  })

  it('takes the flag printed in its own column', () => {
    expect(row(report, 'urea')).toMatchObject({ value: 8.4, flag: 'abnormal', refLow: 2.8, refHigh: 7.8 })
    expect(row(report, 'sodium').flag).toBeUndefined()
  })

  it('gives each value of a cumulative row the date of its column', () => {
    const ferritin = report.rows.filter((r) => r.markerId === 'ferritin')
    expect(ferritin.map((r) => [r.day, r.value, r.historical])).toEqual([
      ['2025-09-17', 84, true],
      ['2026-03-04', 121, false],
    ])
    expect(ferritin.every((r) => r.unit === 'µg/L' && r.refLow === 28 && r.refHigh === 480)).toBe(true)
  })

  it('reads a table turned on its side, with its unit line and a header over two lines', () => {
    expect(row(report, 'vitamin_d')).toMatchObject({ name: '25-hydroxy Vitamin D', value: 96, unit: 'nmol/L', refLow: 55, refHigh: 150, day: '2026-03-04' })
    const glucose = report.rows.filter((r) => r.markerId === 'glucose' && !r.duplicate)
    expect(glucose.map((r) => [r.day, r.value, r.flag])).toEqual([
      ['2026-03-04', 3.2, 'abnormal'],
      ['2026-03-09', 4.9, undefined],
    ])
    expect(glucose.every((r) => r.unit === 'mmol/L')).toBe(true)
  })

  it('takes the range of a sideways table from the legend for its collection type', () => {
    expect(row(report, 'glucose', '2026-03-09')).toMatchObject({ refLow: 3.4, refHigh: 5.6 })
  })

  it('marks a result printed on two pages once', () => {
    const first = report.rows.filter((r) => r.markerId === 'glucose' && r.day === '2026-03-04')
    expect(first).toHaveLength(2)
    expect(first.filter((r) => r.duplicate)).toHaveLength(1)
    expect(first.find((r) => !r.duplicate)?.historical).toBe(false)
  })

  it('matches the names laboratories abbreviate', () => {
    const ids = new Set(quantitative(report).map((r) => r.markerId))
    for (const id of ['total_protein', 'alp', 'ggt', 'ast', 'alt', 'bilirubin', 'albumin', 'calcium', 'magnesium', 'phosphate', 'potassium', 'chloride', 'triglycerides', 'mcv', 'mchc', 'neutrophils', 'lymphocytes', 'eosinophils']) {
      expect(ids.has(id), id).toBe(true)
    }
  })

  it('leaves tests the catalogue does not have unmatched, with everything else it read', () => {
    const unmatched = quantitative(report).filter((r) => !r.markerId && !r.sensitive)
    expect(unmatched.map((r) => r.name).sort()).toEqual(['Adj.Ca', 'Bicarbonate', 'Globulin', 'MPV'])
    expect(named(report, 'Adj.Ca')).toMatchObject({ value: 2.31, unit: 'mmol/L', refLow: 2.12, refHigh: 2.58 })
  })

  it('does not read comments, legends, footers or patient details as results', () => {
    const names = report.rows.map((r) => r.name).join('|')
    expect(names).not.toMatch(/Sufficient|Borderline|Random|after a meal|deficiency|Phone|Birthdate|Medicare|Reference|TESTS|Lab Number|Request|Time/)
    expect(quantitative(report)).toHaveLength(44)
  })

  it('lists results reported as words apart from the numbers', () => {
    const words = report.rows.filter((r) => r.kind === 'qualitative')
    expect(words.map((r) => [r.name, r.text])).toEqual([
      ['Rubella IgG antibody [RUBG]', 'Detected'],
      ['Varicella zoster IgG antibody [VZG]', 'Detected'],
      ['Measles IgG antibody [MEAG]', 'Not Detected'],
      ['Influenza A (nasal swab)', 'Not Detected'],
      ['SARS-CoV-2 RNA', 'Not Detected'],
    ])
  })

  it('marks infection screening as sensitive and never matches it to the catalogue', () => {
    const sensitive = report.rows.filter((r) => r.sensitive)
    expect(sensitive).toHaveLength(5)
    expect(sensitive.every((r) => r.kind === 'qualitative' && r.markerId === undefined)).toBe(true)
    expect(quantitative(report).some((r) => r.sensitive)).toBe(false)
  })

  it('keeps the heading each row sat under', () => {
    expect(row(report, 'hemoglobin').section).toBe('Haematology')
    expect(row(report, 'ferritin').section).toBe('Iron Studies')
  })
})

describe('single pages of the fixed-width report', () => {
  it('reads a page on its own', () => {
    const report = parse(AU_PAGES.thyroid)
    expect(quantitative(report)).toHaveLength(1)
    expect(report.day).toBe('2026-03-04')
  })

  it('does not take the earlier column of a cumulative row for the current result', () => {
    const report = parse(AU_PAGES.iron)
    const current = report.rows.find((r) => r.markerId === 'ferritin' && !r.historical)
    expect(current?.value).toBe(121)
  })
})

describe('result, flag, reference range, units', () => {
  const report = parse(US_RANGE_THEN_UNIT)

  it('reads month-first dates', () => {
    expect(report.dateOrder).toBe('mdy')
    expect(report.day).toBe('2026-03-14')
  })

  it('reads every row of both panels', () => {
    expect(quantitative(report)).toHaveLength(21)
    expect(quantitative(report).every((r) => r.markerId !== undefined)).toBe(true)
  })

  it('reads range then unit, flags and one-sided ranges', () => {
    expect(row(report, 'glucose')).toMatchObject({ value: 92, unit: 'mg/dL', refLow: 65, refHigh: 99 })
    expect(row(report, 'alt')).toMatchObject({ value: 51, flag: 'high', refLow: 9, refHigh: 46 })
    expect(row(report, 'ldl_cholesterol')).toMatchObject({ value: 131, flag: 'high', refHigh: 100, unit: 'mg/dL' })
    expect(row(report, 'triglycerides')).toMatchObject({ value: 96, refHigh: 150 })
  })

  it('reads "> OR = 60"', () => {
    expect(row(report, 'egfr')).toMatchObject({ value: 96, refLow: 60, unit: 'mL/min/1.73m²' })
    expect(row(report, 'hdl_cholesterol')).toMatchObject({ value: 58, refLow: 40 })
  })

  it('matches names with qualifiers after a comma or in brackets', () => {
    expect(row(report, 'total_cholesterol').name).toBe('CHOLESTEROL, TOTAL')
    expect(row(report, 'total_protein').name).toBe('PROTEIN, TOTAL')
    expect(row(report, 'bilirubin').name).toBe('BILIRUBIN, TOTAL')
    expect(row(report, 'urea').name).toBe('UREA NITROGEN (BUN)')
    expect(row(report, 'vitamin_d')).toMatchObject({ value: 38, unit: 'ng/mL' })
    expect(row(report, 'testosterone')).toMatchObject({ value: 612, unit: 'ng/dL' })
    expect(row(report, 'hba1c')).toMatchObject({ value: 5.4, unit: '%', refHigh: 5.7 })
  })
})

describe('result, flag, units, reference interval', () => {
  const report = parse(US_UNIT_THEN_RANGE)

  it('reads unit then range, and ignores the trailing laboratory code', () => {
    expect(report.day).toBe('2026-02-19')
    expect(quantitative(report)).toHaveLength(12)
    expect(row(report, 'wbc')).toMatchObject({ value: 5.6, unit: '10^3/µL', refLow: 3.4, refHigh: 10.8 })
    expect(row(report, 'rbc')).toMatchObject({ value: 5.12, unit: '10^6/µL' })
    expect(row(report, 'hemoglobin')).toMatchObject({ value: 15.3, unit: 'g/dL' })
    expect(row(report, 'ferritin')).toMatchObject({ value: 24, flag: 'low', unit: 'ng/mL', refLow: 30, refHigh: 400 })
  })

  it('matches names with a bracketed or trailing qualifier', () => {
    expect(row(report, 'neutrophils').name).toBe('Neutrophils (Absolute)')
    expect(row(report, 'lymphocytes').name).toBe('Lymphs (Absolute)')
    expect(row(report, 'hs_crp').name).toBe('C-Reactive Protein, Cardiac')
    expect(row(report, 'vitamin_b12')).toMatchObject({ value: 412, unit: 'pg/mL' })
  })
})

describe('value and unit together, range in square brackets', () => {
  const report = parse(UK_BRACKETS)

  it('reads a date written with a month name', () => {
    expect(report.day).toBe('2026-01-12')
  })

  it('reads the rows, with or without a range', () => {
    expect(quantitative(report)).toHaveLength(11)
    expect(row(report, 'sodium')).toMatchObject({ name: 'Serum sodium', value: 141, unit: 'mmol/L', refLow: 133, refHigh: 146 })
    expect(row(report, 'egfr')).toMatchObject({ value: 60, comparator: '>', unit: 'mL/min/1.73m²' })
    expect(row(report, 'hba1c')).toMatchObject({ value: 36, unit: 'mmol/mol', refLow: 20, refHigh: 41 })
    expect(row(report, 'total_cholesterol')).toMatchObject({ value: 4.9 })
    expect(row(report, 'hdl_cholesterol')).toMatchObject({ value: 1.5 })
    expect(row(report, 'bilirubin')).toMatchObject({ value: 9, refLow: 0, refHigh: 21 })
  })
})

describe('specimen prefixes and decimal commas', () => {
  const report = parse(NORDIC)

  it('reads decimal commas and dotted dates', () => {
    expect(report.day).toBe('2026-02-03')
    expect(row(report, 'hdl_cholesterol')).toMatchObject({ value: 1.46, unit: 'mmol/L' })
    expect(row(report, 'tsh')).toMatchObject({ value: 1.78, refLow: 0.5, refHigh: 4.5 })
  })

  it('reads limits given in words', () => {
    expect(row(report, 'ldl_cholesterol')).toMatchObject({ value: 2.7, refHigh: 3 })
    expect(row(report, 'vitamin_d')).toMatchObject({ value: 96, refLow: 50 })
  })

  it('matches names through their specimen prefix', () => {
    expect(quantitative(report)).toHaveLength(12)
    expect(quantitative(report).every((r) => r.markerId !== undefined)).toBe(true)
    expect(row(report, 'hemoglobin').name).toBe('B -Hb')
  })
})

describe('running text', () => {
  const report = parse(PLAIN_TEXT)

  it('reads single-spaced rows and leaves sentences alone', () => {
    expect(report.day).toBe('2026-03-05')
    expect(quantitative(report).map((r) => r.markerId)).toEqual(['sodium', 'potassium', 'creatinine', 'ldl_cholesterol', 'vitamin_d', 'hs_crp'])
    expect(row(report, 'hs_crp')).toMatchObject({ value: 1, comparator: '<', unit: 'mg/L', refHigh: 5 })
    expect(row(report, 'vitamin_d')).toMatchObject({ value: 78, refLow: 50 })
  })
})

describe('edge cases', () => {
  it('returns no rows for text without results', () => {
    expect(parse('Dear patient,\nyour appointment is on 12 March 2026 at 10:30.\nPlease bring 2 forms of identification.').rows).toEqual([])
    expect(parse('').rows).toEqual([])
  })

  it('reads a value with a flag glued to it', () => {
    const report = parse('Test          Result     Range        Units\nPotassium     5.9H       3.4-5.3      mmol/L\nSodium        133L       134-146      mmol/L')
    expect(row(report, 'potassium')).toMatchObject({ value: 5.9, flag: 'high' })
    expect(row(report, 'sodium')).toMatchObject({ value: 133, flag: 'low' })
  })

  it('reads thousands separators where decimals use a point', () => {
    const report = parse('Vitamin B12      1,240     pg/mL     232-1245\nFerritin         96.5      ng/mL     30-400')
    expect(row(report, 'vitamin_b12').value).toBe(1240)
  })

  it('does not match tests on urine to blood markers', () => {
    const report = parse(' URINE CHEMISTRY                 SPECIMEN: URINE\n ----------------------------------------------\n  Creatinine                 9.8     mmol/L\n  Protein                    0.08    g/L      (< 0.15)')
    expect(report.rows).toHaveLength(2)
    expect(report.rows.every((r) => r.markerId === undefined)).toBe(true)
    expect(report.rows[0]?.name).toBe('Creatinine (urine)')
  })

  it('takes the last of several undated columns as the current result', () => {
    const report = parse('Test            Previous    Current    Units     Range\nFerritin        61          88         ug/L      30-400')
    const rows = report.rows.filter((r) => r.markerId === 'ferritin')
    expect(rows.map((r) => [r.value, r.historical])).toEqual([
      [61, true],
      [88, false],
    ])
  })

  it('reads a second column given as a bound in a cumulative row', () => {
    const report = parse('  Date:              01/02/25    01/02/26\n -----------------------------------------------\n  CRP                   6          < 5      (< 5)   mg/L')
    const rows = report.rows.filter((r) => r.markerId === 'hs_crp')
    expect(rows.map((r) => [r.day, r.value, r.comparator])).toEqual([
      ['2025-02-01', 6, undefined],
      ['2026-02-01', 5, '<'],
    ])
    expect(rows[1]).toMatchObject({ refHigh: 5, unit: 'mg/L' })
  })

  it('reads an ambiguous date day first unless told otherwise', () => {
    const text = 'Collected: 03/04/2026\nSodium      140     mmol/L    134-146'
    expect(parse(text).day).toBe('2026-04-03')
    expect(parseLabReport(text, { today: TODAY, dateOrder: 'mdy' }).day).toBe('2026-03-04')
  })

  it('reads two-digit years in the past', () => {
    expect(parse('Collected: 05/11/24\nSodium      140     mmol/L    134-146').day).toBe('2024-11-05')
    expect(parse('Collected: 05/11/98\nSodium      140     mmol/L    134-146').day).toBe('1998-11-05')
  })

  it('keeps international units as the laboratory spelled them', () => {
    const report = parse('TSH            2.10     mIU/L     0.45-4.20\nLH             4.2      IU/L      1.7-8.6')
    expect(row(report, 'tsh').unit).toBe('mIU/L')
    expect(row(report, 'lh').unit).toBe('IU/L')
  })

  it('flags pregnancy tests, drug screens and genetic tests as sensitive too', () => {
    const report = parse('Serum hCG            <2      IU/L      (<5)\nHLA genotyping       Detected')
    expect(report.rows.map((r) => r.sensitive)).toEqual([true, true])
  })
})
