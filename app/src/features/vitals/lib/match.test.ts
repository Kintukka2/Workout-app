import { describe, expect, it } from 'vitest'
import { BIOMARKERS } from '@/data/biomarkers'
import { cleanTestName, matchMarker, nameVariants } from './match'

const id = (printed: string): string | undefined => matchMarker(printed)?.id

describe('matchMarker', () => {
  it('matches catalogue names, abbreviations and aliases as printed', () => {
    expect(id('Ferritin')).toBe('ferritin')
    expect(id('HAEMOGLOBIN')).toBe('hemoglobin')
    expect(id('LDL-C')).toBe('ldl_cholesterol')
    expect(id('fP-Kol-LDL')).toBe('ldl_cholesterol')
    expect(id('eGFR')).toBe('egfr')
  })

  it('matches every catalogue marker by its own name and abbreviation', () => {
    for (const def of BIOMARKERS) {
      expect(id(def.name), def.name).toBe(def.id)
      if (def.short) expect(id(def.short), def.short).toBe(def.id)
    }
  })

  it('matches the abbreviations laboratories use', () => {
    expect(id('WCC')).toBe('wbc')
    expect(id('RCC')).toBe('rbc')
    expect(id('Total Chol.')).toBe('total_cholesterol')
    expect(id('T.Protein')).toBe('total_protein')
    expect(id('Alk. Phos')).toBe('alp')
    expect(id('Trigs')).toBe('triglycerides')
    expect(id('Vit D')).toBe('vitamin_d')
    expect(id('B12')).toBe('vitamin_b12')
    expect(id('Tf sat')).toBe('transferrin_saturation')
    expect(id('Creat')).toBe('creatinine')
  })

  it('reads qualifiers after a comma', () => {
    expect(id('CHOLESTEROL, TOTAL')).toBe('total_cholesterol')
    expect(id('PROTEIN, TOTAL')).toBe('total_protein')
    expect(id('BILIRUBIN, DIRECT')).toBe('bilirubin_direct')
    expect(id('T4, FREE')).toBe('free_t4')
    expect(id('TESTOSTERONE, FREE')).toBe('free_testosterone')
    expect(id('TESTOSTERONE, TOTAL')).toBe('testosterone')
    expect(id('VITAMIN D, 25-OH, TOTAL')).toBe('vitamin_d')
    expect(id('IRON, TOTAL')).toBe('iron')
  })

  it('reads qualifiers in brackets', () => {
    expect(id('Alanine aminotransferase (ALT)')).toBe('alt')
    expect(id('Haemoglobin (Hb)')).toBe('hemoglobin')
    expect(id('Testosterone (total)')).toBe('testosterone')
    expect(id('Glucose (fasting)')).toBe('glucose')
    expect(id('eGFR (CKD-EPI)')).toBe('egfr')
    expect(id('Bilirubin (direct)')).toBe('bilirubin_direct')
    expect(id('Calcium (ionised)')).toBe('calcium_ionized')
    expect(id('Neutrophils (Absolute)')).toBe('neutrophils')
    expect(id('Hepatitis A antibody [HAVAB]')).toBeUndefined()
  })

  it('drops words that only say where the sample came from', () => {
    expect(id('S Ferritin')).toBe('ferritin')
    expect(id('Serum sodium')).toBe('sodium')
    expect(id('Serum total bilirubin')).toBe('bilirubin')
    expect(id('Plasma glucose fasting')).toBe('glucose')
    expect(id('Creatinine serum')).toBe('creatinine')
  })

  it('never drops a qualifier that names a different test', () => {
    expect(id('Calcium (corrected)')).toBeUndefined()
    expect(id('Adj.Ca')).toBeUndefined()
    expect(id('Red cell folate')).toBeUndefined()
    expect(id('Protein (urine)')).toBeUndefined()
    expect(id('Neutrophils %')).toBe('neutrophils')
    expect(id('Total T4')).toBeUndefined()
    expect(id('Bicarbonate')).toBeUndefined()
    expect(id('Globulin')).toBeUndefined()
    expect(id('Vitamin D deficiency')).toBeUndefined()
  })

  it('returns nothing for empty or meaningless names', () => {
    expect(id('')).toBeUndefined()
    expect(id('   ')).toBeUndefined()
    expect(id('12')).toBeUndefined()
  })
})

describe('name helpers', () => {
  it('cleans footnote marks and colons', () => {
    expect(cleanTestName('  Sodium: ')).toBe('Sodium')
    expect(cleanTestName('* Ferritin #')).toBe('Ferritin')
    expect(cleanTestName('Total   Chol.')).toBe('Total Chol.')
  })

  it('lists the printed name first', () => {
    expect(nameVariants('CHOLESTEROL, TOTAL')[0]).toBe('CHOLESTEROL, TOTAL')
    expect(nameVariants('S Ferritin')).toContain('Ferritin')
  })
})
