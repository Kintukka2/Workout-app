/**
 * Demo lab reports: three blood panels a few months apart, with values that
 * tell a plausible story (lipids improving, vitamin D corrected, creatinine
 * and CK sitting high as they do in people who lift).
 */
import { addDays, dayAt } from '@/domain/dates'
import { round } from '@/domain/units'
import { getBiomarker } from '../biomarkers'
import type { BiomarkerResult, Day, LabReport, Ts } from '../types'
import type { Rng } from './rng'

/** Marker id, then its value at each of the three draws. A missing value means it was not ordered that time. */
const PANEL: [markerId: string, values: [number | undefined, number | undefined, number | undefined]][] = [
  ['total_cholesterol', [5.4, 5, 4.7]],
  ['ldl_cholesterol', [3.4, 3, 2.7]],
  ['hdl_cholesterol', [1.25, 1.35, 1.46]],
  ['triglycerides', [1.45, 1.1, 0.9]],
  ['non_hdl_cholesterol', [4.15, 3.65, 3.24]],
  ['apob', [undefined, 0.92, 0.84]],
  ['lpa', [undefined, 28, undefined]],
  ['glucose', [5.4, 5.2, 5.1]],
  ['hba1c', [36, 35, 34]],
  ['insulin', [undefined, 6.2, 5.4]],
  ['hemoglobin', [151, 153, 155]],
  ['hematocrit', [44, 45, 45]],
  ['rbc', [5.02, 5.08, 5.12]],
  ['mcv', [88, 88, 89]],
  ['mch', [30, 30, 30]],
  ['wbc', [5.6, 6.1, 5.3]],
  ['platelets', [248, 256, 241]],
  ['neutrophils', [3.1, 3.5, 2.9]],
  ['lymphocytes', [1.9, 2, 1.8]],
  ['ferritin', [96, 112, 121]],
  ['iron', [18, undefined, 20]],
  ['transferrin_saturation', [29, undefined, 32]],
  ['vitamin_d', [46, 82, 96]],
  ['vitamin_b12', [352, undefined, 388]],
  ['folate', [17.2, undefined, 19.5]],
  ['magnesium', [0.82, 0.86, 0.88]],
  ['sodium', [140, 141, 140]],
  ['potassium', [4.3, 4.2, 4.4]],
  ['calcium', [2.36, undefined, 2.38]],
  ['alt', [36, 28, 31]],
  ['ast', [31, 27, 34]],
  ['ggt', [24, 21, 20]],
  ['alp', [68, undefined, 66]],
  ['albumin', [45, 46, 46]],
  ['creatinine', [98, 101, 104]],
  ['egfr', [88, 85, 82]],
  ['cystatin_c', [undefined, undefined, 0.84]],
  ['urea', [6.4, 6.9, 7.2]],
  ['uric_acid', [352, 340, 331]],
  ['tsh', [1.92, 2.1, 1.78]],
  ['free_t4', [15.2, undefined, 15.8]],
  ['testosterone', [16.5, 18.2, 19.4]],
  ['shbg', [34, 36, 37]],
  ['estradiol', [undefined, 92, 96]],
  ['cortisol', [412, undefined, 388]],
  ['hs_crp', [1.4, 0.8, 0.6]],
  ['creatine_kinase', [318, 446, 362]],
]

export interface LabsSeed {
  labReports: LabReport[]
  biomarkerResults: BiomarkerResult[]
}

/** Build the lab reports that fall on or before `now`. */
export function buildLabs(options: { rng: Rng; id: () => string; start: Day; days: number; now: Ts }): LabsSeed {
  const { rng, id, start, days, now } = options
  const labReports: LabReport[] = []
  const biomarkerResults: BiomarkerResult[] = []
  const draws = [6, 125, 250]
  const notes = [
    'Baseline before the cut.',
    'Follow-up after starting vitamin D. CK is high: the sample was taken the morning after leg day.',
    undefined,
  ]

  draws.forEach((offset, n) => {
    if (offset >= days) return
    const day = addDays(start, offset)
    const ts = dayAt(day, 8, 10)
    if (ts > now) return
    const report: LabReport = { id: id(), day, lab: 'Demo Lab', source: 'demo', fasting: true, createdAt: ts, updatedAt: ts }
    const note = notes[n]
    if (note) report.note = note
    labReports.push(report)

    for (const [markerId, values] of PANEL) {
      const base = values[n]
      const def = getBiomarker(markerId)
      if (base === undefined || !def) continue
      // A little analytical noise, rounded the way the lab would print it.
      const value = round(base * rng.normal(1, 0.012), def.decimals)
      const result: BiomarkerResult = { id: id(), reportId: report.id, markerId, day, value, unit: def.unit }
      // Reports print their own ranges for some markers; this lab's differ slightly from the catalogue.
      if (markerId === 'wbc') Object.assign(result, { refLow: 3.4, refHigh: 8.2 })
      if (markerId === 'tsh') Object.assign(result, { refLow: 0.5, refHigh: 3.6 })
      if (markerId === 'creatinine') Object.assign(result, { refLow: 60, refHigh: 100 })
      if (markerId === 'vitamin_d') Object.assign(result, { refLow: 50 })
      biomarkerResults.push(result)
    }
  })

  return { labReports, biomarkerResults }
}
