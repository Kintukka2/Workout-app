/**
 * Matching a test name as printed on a pathology report to the biomarker
 * catalogue.
 *
 * The catalogue's own matcher (`findBiomarker`) compares a name with each
 * marker's name, abbreviation and aliases. Laboratories are more inventive
 * than that: `Total Chol.`, `CHOLESTEROL, TOTAL`, `Testosterone (total)`,
 * `S Ferritin`, `WCC`. This module tries the printed name and a few safe
 * rewrites of it against the catalogue and against the extra aliases below.
 *
 * A qualifier that names a different test (free, corrected, urine, ratio) is
 * never dropped: `Calcium (corrected)` does not match total calcium.
 */
import { findBiomarker, getBiomarker } from '@/data/biomarkers'
import type { BiomarkerDef } from '@/data/types'
import { normalizeMarkerName } from '@/domain/biomarkers'

/** Names laboratories print that the catalogue does not list, by marker id. */
const EXTRA_ALIASES: Readonly<Record<string, readonly string[]>> = {
  total_cholesterol: ['Total Chol', 'T Chol', 'Chol total', 'Cholesterol total', 'Serum cholesterol', 'TChol'],
  ldl_cholesterol: ['LDL Chol', 'LDL-Chol', 'LDL calc', 'LDL calculated', 'Calculated LDL', 'LDL direct', 'LDL Cholesterol calc', 'LDLC'],
  hdl_cholesterol: ['HDL Chol', 'HDL-Chol', 'HDLC'],
  triglycerides: ['Trigs', 'Triglyc', 'Fasting triglycerides'],
  non_hdl_cholesterol: ['Non-HDL Chol', 'Non HDL-C', 'NonHDL', 'Non-HDL-C'],
  tc_hdl_ratio: ['Chol/HDL ratio', 'Cholesterol/HDL ratio', 'Total/HDL ratio', 'TC/HDL ratio', 'Chol:HDL ratio', 'Chol HDL ratio', 'Total chol/HDL', 'Risk ratio'],
  apob: ['Apolipoprotein B100', 'Apo-B'],
  apoa1: ['Apo-A1', 'Apolipoprotein A-1'],
  lpa: ['Lipoprotein little a', 'LP (a)'],
  glucose: ['Glucose fasting', 'Fasting blood glucose', 'Fasting plasma glucose', 'FBG', 'FBS', 'BSL', 'Plasma glucose', 'Serum glucose', 'Glucose random', 'Random glucose'],
  hba1c: ['HbA1c IFCC', 'HbA1c NGSP', 'HbA1c DCCT', 'Haemoglobin A1c', 'Hemoglobin A1c', 'Glycated Hb', 'Glycosylated haemoglobin', 'Glycosylated hemoglobin', 'HbA1c SI'],
  insulin: ['Insulin fasting', 'Serum insulin'],
  hemoglobin: ['Haemoglobin Hb', 'Hemoglobin Hb', 'HGB'],
  hematocrit: ['Packed cell volume', 'Haematocrit HCT', 'Hematocrit HCT'],
  rbc: ['RCC', 'Red cells', 'Red cell count RCC', 'Erythrocyte count', 'RBC count'],
  mcv: ['Mean cell volume MCV'],
  wbc: ['WCC', 'White cells', 'Total white cells', 'White cell count WCC', 'Leucocyte count', 'Leukocyte count', 'WBC count', 'Total WCC'],
  platelets: ['Plt', 'Platelet', 'Plts'],
  neutrophils: ['Neut', 'Neuts', 'Neutrophil', 'Neutrophils abs', 'Neutrophils absolute', 'Abs neutrophils'],
  lymphocytes: ['Lymph', 'Lymphs', 'Lymphocyte', 'Lymphocytes abs', 'Lymphocytes absolute', 'Abs lymphocytes'],
  monocytes: ['Mono', 'Monocyte', 'Monocytes abs', 'Monocytes absolute', 'Abs monocytes'],
  eosinophils: ['Eos', 'Eosinophil', 'Eosinophils abs', 'Eosinophils absolute', 'Abs eosinophils'],
  basophils: ['Baso', 'Basos', 'Basophil', 'Basophils abs', 'Basophils absolute', 'Abs basophils'],
  ferritin: ['Serum ferritin', 'Ferritin level'],
  iron: ['Iron level', 'Fe serum'],
  transferrin_saturation: ['Saturation', 'Trans sat', 'Transferrin sat', 'Tf sat', 'Tf saturation', 'Iron sat', '% Saturation', 'Percent saturation', 'Transferrin saturation %'],
  tibc: ['Total iron binding capacity', 'TIBC calc'],
  vitamin_d: ['25-OH Vit D', '25 OH Vit D', '25OH Vitamin D', '25OHD', '25-OHD', 'Vit D', 'Vitamin D 25OH', 'Vitamin D 25-OH', 'Vitamin D 25 hydroxy', '25-hydroxy Vitamin D', '25 hydroxy vitamin D', 'Vitamin D total', 'Vit D3'],
  vitamin_b12: ['B12', 'Serum B12', 'Total B12', 'Vitamin B12 total', 'Vit B 12'],
  active_b12: ['Holo TC', 'Holotranscobalamin Active B12', 'B12 active'],
  folate: ['Folate serum', 'S Folate'],
  magnesium: ['Mg serum', 'Magnesium serum'],
  zinc: ['Zinc plasma', 'Plasma zinc'],
  sodium: ['Sodium serum', 'Na+'],
  potassium: ['Potassium serum', 'K+'],
  chloride: ['Chloride serum', 'Cl-'],
  calcium: ['Calcium total', 'Ca total'],
  calcium_ionized: ['Ionised Ca', 'Ionized Ca', 'Ca ionised', 'Ca ionized', 'iCa'],
  phosphate: ['Phos', 'PO4', 'Inorganic phosphorus', 'Phosphate inorganic', 'Serum phosphate'],
  alt: ['ALT SGPT', 'Alanine aminotransferase ALT', 'ALT GPT'],
  ast: ['AST SGOT', 'Aspartate aminotransferase AST', 'AST GOT'],
  ggt: ['Gamma glutamyl transferase GGT', 'G-GT', 'GGTP'],
  alp: ['Alk Phosphatase', 'Alkaline phos', 'ALK P', 'Alkaline phosphatase ALP'],
  bilirubin: ['Bili', 'Total bili', 'T Bili', 'T Bilirubin', 'Bilirubin total', 'Bili total', 'Serum bilirubin'],
  bilirubin_direct: ['Direct bili', 'D Bili', 'Bilirubin direct', 'Bilirubin conjugated', 'Conj bilirubin'],
  albumin: ['Alb', 'Albumin serum'],
  total_protein: ['T Protein', 'Protein total', 'Total prot', 'Tot protein', 'Protein serum'],
  creatinine: ['Creat', 'Creatinine serum', 'S Creatinine'],
  egfr: ['eGFR CKD-EPI', 'eGFR MDRD', 'Est GFR', 'eGFR CKD EPI', 'e-GFR'],
  urea: ['Urea serum', 'Urea nitrogen'],
  uric_acid: ['Uric acid serum', 'Serum urate'],
  cystatin_c: ['Cystatin-C'],
  tsh: ['Thyroid stimulating hormone TSH', 'TSH ultrasensitive', 'TSH 3rd generation'],
  free_t4: ['T4 free', 'Free T4 FT4', 'Thyroxine FT4', 'Free thyroxine FT4', 'fT4'],
  free_t3: ['T3 free', 'Free T3 FT3', 'Free triiodothyronine FT3', 'fT3'],
  anti_tpo: ['Thyroid peroxidase Ab', 'TPO Ab', 'Anti-TPO Ab', 'Thyroperoxidase antibodies'],
  testosterone: ['Testosterone serum', 'Serum testosterone', 'Testo'],
  free_testosterone: ['Free testo', 'Calc free testosterone', 'Free testosterone calc', 'Free testosterone calculated', 'cFT', 'FT calc'],
  shbg: ['SHBG serum', 'Sex hormone binding glob'],
  estradiol: ['Oestradiol E2', 'Estradiol E2', 'Oestradiol 17 beta'],
  lh: ['LH serum'],
  fsh: ['FSH serum'],
  cortisol: ['Cortisol am', 'AM cortisol', 'Cortisol 9am', 'Cortisol morning', 'Cortisol total'],
  dhea_s: ['DHEA SO4', 'DHEA-SO4'],
  igf1: ['IGF 1', 'IGF-I', 'Insulin like growth factor 1'],
  psa: ['PSA total', 'PSA ultrasensitive', 'Prostate specific Ag'],
  pth: ['PTH intact', 'Parathyroid hormone intact'],
  hs_crp: ['CRP high sensitivity', 'CRP hs', 'CRP-hs', 'High sens CRP', 'C reactive protein', 'C-reactive protein hs', 'CRP ultrasensitive', 'us-CRP', 'hs CRP'],
  esr: ['ESR Westergren', 'Erythrocyte sed rate'],
  creatine_kinase: ['CK total', 'Creatine kinase CK', 'Total CK'],
  ldh: ['LDH total', 'Lactate dehydrogenase LDH', 'LD total'],
  nt_probnp: ['NT pro BNP', 'NT-pro BNP'],
  homocysteine: ['Homocysteine total', 'Plasma homocysteine'],
}

const ALIAS_INDEX: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>()
  for (const [id, aliases] of Object.entries(EXTRA_ALIASES)) {
    for (const alias of aliases) {
      const key = normalizeMarkerName(alias)
      if (key && !map.has(key)) map.set(key, id)
    }
  }
  return map
})()

/**
 * Words that say where or how a test was done without changing what it is.
 * Dropping one of these from a printed name is safe.
 */
const BENIGN = new Set([
  'serum',
  'plasma',
  'blood',
  'venous',
  'fasting',
  'random',
  'level',
  'levels',
  'result',
  'calc',
  'calculated',
  'est',
  'estimated',
  'quantitative',
  'quant',
  'ifcc',
  'ngsp',
  'dcct',
  'si',
  'hs',
  'ckdepi',
  'ckd',
  'epi',
  'mdrd',
  'am',
  'morning',
  'absolute',
  'abs',
  'cardiac',
  's',
  'p',
  'b',
  'total',
])

function isBenign(text: string): boolean {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  return words.length > 0 && words.every((word) => BENIGN.has(word))
}

function lookup(name: string): BiomarkerDef | undefined {
  const key = normalizeMarkerName(name)
  if (!key) return undefined
  const extra = ALIAS_INDEX.get(key)
  if (extra) return getBiomarker(extra)
  return findBiomarker(name)
}

/** Remove footnote marks, a trailing colon and the dots of abbreviations. */
export function cleanTestName(printed: string): string {
  return printed
    .replace(/\s+/g, ' ')
    .replace(/^[\s*#^†‡:.-]+|[\s*#^†‡:]+$/g, '')
    .trim()
}

/**
 * The printed name and its safe rewrites, most specific first:
 * - as printed
 * - `A, B` read as `B A` (`CHOLESTEROL, TOTAL`)
 * - `A (B)` read as `B A` and `A B`, then as `B` when it is an abbreviation
 *   of `A` (`Alanine aminotransferase (ALT)`), then as `A` when `B` is benign
 * - `[CODE]` suffixes removed
 * - benign leading and trailing words removed (`S Ferritin`, `Glucose fasting`)
 */
export function nameVariants(printed: string): string[] {
  const out: string[] = []
  const add = (value: string): void => {
    const text = cleanTestName(value)
    if (text && !out.includes(text)) out.push(text)
  }
  const base = cleanTestName(printed).replace(/\s*\[[^\]]*\]\s*/g, ' ')
  add(printed)
  add(base)

  // Dots as abbreviations: "T.Protein", "Total Chol.", "Alk. Phos".
  const undotted = base.replace(/\.(?=\S)/g, ' ').replace(/\./g, '')
  add(undotted)

  for (const source of [base, undotted]) {
    const paren = /^(.*?)\s*\(([^)]+)\)\s*(.*)$/.exec(source)
    if (paren) {
      const head = `${paren[1] ?? ''} ${paren[3] ?? ''}`.trim()
      const inner = (paren[2] ?? '').trim()
      add(`${inner} ${head}`)
      add(`${head} ${inner}`)
      if (/^[A-Za-z0-9-]{2,8}$/.test(inner) && !isBenign(inner)) add(inner)
      if (isBenign(inner)) add(head)
    }
    // "CHOLESTEROL, TOTAL", "VITAMIN D, 25-OH, TOTAL": qualifiers after commas.
    const parts = source
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
    if (parts.length >= 2) {
      const head = parts[0] as string
      const qualifiers = parts.slice(1)
      add(`${[...qualifiers].reverse().join(' ')} ${head}`)
      const kept = qualifiers.filter((qualifier) => !isBenign(qualifier))
      add(`${[...kept].reverse().join(' ')} ${head}`)
      add(`${head} ${kept.join(' ')}`)
    }
    // Benign words at either end, one at a time.
    const words = source.split(/\s+/)
    let start = 0
    let end = words.length
    while (end - start > 1) {
      if (isBenign(words[start] as string)) start += 1
      else if (isBenign(words[end - 1] as string)) end -= 1
      else break
      add(words.slice(start, end).join(' '))
    }
  }
  return out
}

/**
 * The catalogue entry for a test name as printed on a report, or `undefined`
 * when nothing matches with confidence.
 */
export function matchMarker(printed: string): BiomarkerDef | undefined {
  for (const variant of nameVariants(printed)) {
    const def = lookup(variant)
    if (def) return def
  }
  return undefined
}
