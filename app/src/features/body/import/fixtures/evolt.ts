/**
 * A synthetic Evolt 360 report for tests and browser checks.
 *
 * It reproduces the geometry of the printed form (where each label and value
 * sits on the page, in PDF points) with invented values for an invented
 * person. Nothing here comes from a real scan. The second page stands in for
 * the explanations, which repeat every numbered label.
 */
import type { PdfTextRun } from '../pdfLayout'

export type Flag = 'Under' | 'Optimal' | 'High' | 'Balanced' | 'Over Range'

/** A printed result: value, status word, reference range. */
export interface Printed {
  value: number
  flag?: Flag
  range?: [number, number]
}

export interface EvoltSample {
  /** `DD-MM-YYYY HH:MM`, as printed. */
  date: string
  name: string
  height: string
  weight: string
  age: number
  gender: 'Male' | 'Female'
  lean: Printed
  muscle: Printed
  protein: Printed
  mineral: Printed
  water: Printed
  fat: Printed
  subcutaneous: { value: number; share: number }
  visceral: { value: number; share: number }
  visceralArea: Printed
  fatPct: Printed
  visceralLevel: Printed
  icf: { value: number; share: number }
  ecf: { value: number; share: number }
  bmr: number
  tee: number
  bioAge: number
  score: number
  segments: Record<'leftArm' | 'rightArm' | 'torso' | 'leftLeg' | 'rightLeg', { lean: Printed; fat: Printed }>
  balance: { upperLower: 'balanced' | 'unbalanced'; leftRight: 'balanced' | 'unbalanced' }
  abdomen: { value: number; limit: number }
  waistHip: Printed
  kcal: [number, number]
  protein_g: [number, number, number]
  carbs_g: [number, number, number]
  fat_g: [number, number, number]
  goal: 'fat_loss' | 'muscle_gain' | 'optimal_health'
  supplements: string[]
}

/** Invented values. They are consistent with each other: lean and fat add up to weight, and so on. */
export const EVOLT_SAMPLE: EvoltSample = {
  date: '14-05-2025 07:42',
  name: 'sample',
  height: '168 cm',
  weight: '64.2 kg',
  age: 34,
  gender: 'Female',
  lean: { value: 47.6, flag: 'Optimal', range: [43.1, 52.7] },
  muscle: { value: 26.4, flag: 'Optimal', range: [23.9, 29.2] },
  protein: { value: 9.9, flag: 'Optimal', range: [8.6, 10.5] },
  mineral: { value: 3.3, flag: 'Optimal', range: [3.0, 3.6] },
  water: { value: 34.4, flag: 'Optimal', range: [31.4, 38.4] },
  fat: { value: 16.6, flag: 'High', range: [10.1, 16.2] },
  subcutaneous: { value: 14.5, share: 22.6 },
  visceral: { value: 2.1, share: 3.3 },
  visceralArea: { value: 62, flag: 'Optimal', range: [40, 80] },
  fatPct: { value: 25.9, flag: 'Optimal', range: [18, 28] },
  visceralLevel: { value: 6, flag: 'Balanced' },
  icf: { value: 21.5, share: 63 },
  ecf: { value: 12.9, share: 38 },
  bmr: 1398,
  tee: 2153,
  bioAge: 31,
  score: 8.1,
  segments: {
    leftArm: { lean: { value: 2.21, flag: 'Under', range: [2.3, 2.82] }, fat: { value: 1.12, flag: 'High', range: [0.5, 1.0] } },
    rightArm: { lean: { value: 2.36, flag: 'Optimal', range: [2.3, 2.82] }, fat: { value: 1.08, flag: 'High', range: [0.5, 1.0] } },
    torso: { lean: { value: 20.84, flag: 'Optimal', range: [17.62, 21.54] }, fat: { value: 8.4, flag: 'High', range: [4.9, 8.1] } },
    leftLeg: { lean: { value: 7.32, flag: 'Optimal', range: [6.47, 7.91] }, fat: { value: 3.02, flag: 'Optimal', range: [1.6, 3.2] } },
    rightLeg: { lean: { value: 7.25, flag: 'Optimal', range: [6.47, 7.91] }, fat: { value: 2.98, flag: 'Optimal', range: [1.6, 3.2] } },
  },
  balance: { upperLower: 'balanced', leftRight: 'unbalanced' },
  abdomen: { value: 78.4, limit: 88 },
  waistHip: { value: 0.79, flag: 'Optimal', range: [0.7, 0.8] },
  kcal: [1750, 1850],
  protein_g: [131, 139, 30],
  carbs_g: [175, 185, 40],
  fat_g: [58, 62, 30],
  goal: 'muscle_gain',
  supplements: ['Creatine Monohydrate', 'Whey Protein Isolate', 'Omega-3 Fish Oil', 'Magnesium Glycinate', 'Vitamin D3'],
}

/** Approximate width of a run in a narrow sans: capitals are wider than digits and lower case. */
function widthOf(text: string, size: number): number {
  let units = 0
  for (const char of text) units += /[A-Z®]/.test(char) ? 0.66 : char === ' ' ? 0.28 : /[.,:;|/()[\]'-]/.test(char) ? 0.3 : 0.5
  return units * size
}

function run(str: string, x: number, y: number, size: number): PdfTextRun {
  return { str, x, y, width: widthOf(str, size), height: size }
}

/** A run that ends at `right`, as the bracketed ranges do. */
function runEndingAt(str: string, right: number, y: number, size: number): PdfTextRun {
  return run(str, right - widthOf(str, size), y, size)
}

const text = (printed: Printed, suffix = ''): string => `${printed.value}${suffix}${printed.flag ? ` / ${printed.flag}` : ''}`
const range = (printed: Printed): string | undefined => (printed.range ? `[${printed.range[0]} - ${printed.range[1]}]` : undefined)

/** The first page: the form with its labels, then the values. */
function resultsPage(sample: EvoltSample): PdfTextRun[] {
  const runs: PdfTextRun[] = []
  const label = (str: string, x: number, y: number, size = 6.5, unit?: string) => {
    const main = run(unit ? `${str} ` : str, x, y, size)
    runs.push(main)
    if (unit) runs.push(run(unit, x + main.width, y + 2.8, 5))
  }

  // Title and header.
  runs.push(run('YOUR', 70.9, 809.2, 30.4), run('VOLT 360 BODY SCAN', 194.2, 809.2, 30.4))
  runs.push(run('DATE', 15.7, 793.6, 9), run('NAME', 158.8, 793.6, 9))
  runs.push(run('HEIGHT', 15.7, 756.7, 9), run('WEIGHT', 158.8, 756.7, 9), run('AGE', 301.9, 756.7, 9), run('GENDER', 445, 756.8, 9))
  runs.push(run(sample.date, 21, 776.5, 10), run(sample.name, 164, 776.5, 10))
  runs.push(run(sample.height, 21, 739.5, 10), run(sample.weight, 164, 739.5, 10), run(String(sample.age), 307, 739.5, 10), run(sample.gender, 450, 739.5, 10))

  // Composition: three columns of five results.
  runs.push(run('YOUR BODY COMPOSITION', 15.7, 695.9, 18))
  const columns = [15.7, 158.8, 301.9]
  const rows = [678.6, 638.4, 598.3, 558.1, 518]
  label('1. LEAN BODY MASS', columns[0], rows[0], 6.5, 'KG/LBS')
  label('2. SKELETAL MUSCLE MASS', columns[0], rows[1], 6.5, 'KG/LBS')
  label('3. PROTEIN', columns[0], rows[2], 6.5, 'KG/LBS')
  label('4. MINERAL', columns[0], rows[3], 6.5, 'KG/LBS')
  label('5. TOTAL BODY WATER', columns[0], rows[4], 6.5, 'KG/LBS')
  label('6. BODY FAT MASS', columns[1], rows[0], 6.5, 'KG/LBS')
  label('7. SUBCUTANEOUS FAT MASS', columns[1], rows[1], 6.5, 'KG/LBS/%')
  label('8. VISCERAL FAT MASS', columns[1], rows[2], 6.5, 'KG/LBS/%')
  label('9. VISCERAL FAT AREA', columns[1], rows[3], 6.5, 'cm2')
  label('10. TOTAL BODY FAT PERCENTAGE', columns[1], rows[4])
  label('11. VISCERAL FAT LEVEL', columns[2], rows[0])
  label('12. INTRACELLULAR FLUID (ICF)', columns[2], rows[1], 6.5, 'KG/LBS')
  label('13. EXTRACELLULAR FLUID (ECF)', columns[2], rows[2], 6.5, 'KG/LBS')
  runs.push(run('14. BMR', columns[2], rows[3], 6.5), run('[BASAL METABOLIC RATE]', 330.9, rows[3] - 0.3, 5))
  runs.push(run('15. TEE', columns[2], rows[4], 6.5), run('(Total Energy Expenditure)', 328.7, rows[4] - 0.4, 5))
  label('16. BIO AGE', 498.1, 662.9)
  label('17. BWI® SCORE', 490.7, 570.9)

  const value = (str: string, column: number, row: number, note?: string) => {
    const y = rows[row] - 18.1
    runs.push(run(str, columns[column] + 5.3, y, 10))
    if (note) runs.push(runEndingAt(note, columns[column] + 133.4, y + 0.7, 8))
  }
  value(text(sample.lean), 0, 0, range(sample.lean))
  value(text(sample.muscle), 0, 1, range(sample.muscle))
  value(text(sample.protein), 0, 2, range(sample.protein))
  value(text(sample.mineral), 0, 3, range(sample.mineral))
  value(text(sample.water), 0, 4, range(sample.water))
  value(text(sample.fat), 1, 0, range(sample.fat))
  value(String(sample.subcutaneous.value), 1, 1, `[ ${sample.subcutaneous.share}% ]`)
  value(String(sample.visceral.value), 1, 2, `[ ${sample.visceral.share}% ]`)
  value(text(sample.visceralArea), 1, 3, range(sample.visceralArea))
  value(text(sample.fatPct, '%'), 1, 4, range(sample.fatPct))
  value(text(sample.visceralLevel), 2, 0)
  value(String(sample.icf.value), 2, 1, `[ ${sample.icf.share}% ]`)
  value(String(sample.ecf.value), 2, 2, `[ ${sample.ecf.share}% ]`)
  value(`${sample.bmr} kCal`, 2, 3)
  value(`${sample.tee} kCal`, 2, 4)
  runs.push(run(String(sample.bioAge), 506.5, 620.9, 18))
  runs.push(run(String(sample.score), 500.4, 538.9, 12), run('10', 521.5, 525.9, 12))

  // Segmental analysis.
  label('18. SEGMENTAL ANALYSIS', 246.4, 463.3)
  runs.push(run('UPPER - LOWER', 219.3, 451, 6.5), run('BODY BALANCE', 275.8, 450.6, 7), run('LEFT - RIGHT', 337.1, 451, 6.5))
  runs.push(run('BALANCED', 238.7, 437.3, 6.5), run('BALANCED', 322.7, 437.3, 6.5))
  runs.push(run('UNBALANCED', 238.8, 420.1, 6.5), run('UNBALANCED', 314.1, 420.1, 6.5))
  runs.push(run('X', 223, sample.balance.upperLower === 'balanced' ? 437.5 : 420.3, 10))
  runs.push(run('X', 365, sample.balance.leftRight === 'balanced' ? 437.5 : 420.3, 10))

  const tissue = (y: number, both: boolean) => {
    const pair = (x: number, name: string) => {
      const main = run(`${name} `, x, y, 6)
      runs.push(main, run('KG/LBS', x + main.width, y + 2, 3.5))
    }
    pair(18.3, 'LEAN MASS')
    pair(133, 'FAT MASS')
    if (both) {
      pair(416.2, 'LEAN MASS')
      pair(536.2, 'FAT MASS')
    }
  }
  const result = (printed: Printed, x: number, right: number, y: number) => {
    runs.push(run(text(printed), x, y, 8))
    const note = range(printed)
    if (note) runs.push(runEndingAt(note, right, y + 0.7, 6))
  }
  const segmentRow = (y: number, left: { lean: Printed; fat: Printed }, right?: { lean: Printed; fat: Printed }) => {
    result(left.lean, 23, 125.1, y)
    result(left.fat, 138, 240.2, y)
    if (right) {
      result(right.lean, 355, 457.1, y)
      result(right.fat, 469, 571.2, y)
    }
  }
  tissue(396, true)
  runs.push(run('LEFT ARM', 211, 396, 6.5), run('RIGHT ARM', 350.6, 396, 6.5))
  segmentRow(378.2, sample.segments.leftArm, sample.segments.rightArm)

  tissue(348.3, false)
  runs.push(run('TORSO', 220, 348.3, 6.5))
  label('19. ABDOMINAL CIRCUMFERENCE', 350.7, 347.3)
  label('20. WAIST TO HIP RATIO', 463.9, 347.3)
  segmentRow(330.2, sample.segments.torso)
  runs.push(run(`${sample.abdomen.value} cm`, 355, 330.2, 8), run(`(Less than ${sample.abdomen.limit} cm)`, 405.5, 330.9, 6))
  result(sample.waistHip, 469, 571.2, 330.2)

  tissue(300.6, true)
  runs.push(run('LEFT LEG', 212.4, 300.6, 6.5), run('RIGHT LEG', 350.6, 300.6, 6.5))
  segmentRow(284.2, sample.segments.leftLeg, sample.segments.rightLeg)

  // Nutrition.
  runs.push(run('YOUR NUTRITION', 15.7, 235.4, 18))
  label('21. CALORIES', 51.7, 217.6)
  runs.push(run('22. PROTEIN', 194.1, 217.6, 6.5), run('(I) (II) (III)', 241.1, 218.3, 4))
  label('23. CARBOHYDRATES', 330.7, 217.6)
  label('24. FAT', 471.6, 217.6)
  const macro = ([from, to, share]: [number, number, number]) => `${from}g - ${to}g (${share}%)`
  runs.push(run(`${sample.kcal[0]} - ${sample.kcal[1]}`, 57, 194.5, 10))
  runs.push(run(macro(sample.protein_g), 201, 194.5, 10), run(macro(sample.carbs_g), 339, 194.5, 10), run(macro(sample.fat_g), 479, 194.5, 10))

  // Supplements: a list on the right, the suggested stack ticked on the left.
  runs.push({ ...run('YOUR SUPPLEMENT RECOMMENDATIONS', 15.7, 147.4, 18), width: 354.7 })
  runs.push(run('YOUR SUGGESTED STACK IS', 15.7, 132.5, 8))
  runs.push(run('FAT LOSS', 65.6, 95.4, 8.5), run('MUSCLE GAIN', 170.3, 95.9, 8.5), run('OPTIMAL HEALTH', 293.4, 95.4, 8.5))
  const box = { fat_loss: 30.1, muscle_gain: 135, optimal_health: 258 }[sample.goal]
  runs.push(run('X', box, 92.9, 18))
  sample.supplements.forEach((name, index) => runs.push(run(name, 397, 149.4 - index * 11, 9)))
  runs.push(run('VISIT THE EVOLT ACTIVE APP FOR MORE INFORMATION.', 15.6, 54.9, 8))
  runs.push(run('Note: These suggestions are general guidance, not medical advice. Ask a professional before', 303.1, 51.5, 4.5))
  runs.push(run('changing what you take.', 305.9, 46.1, 4.5))
  runs.push(run('evolt360.com', 516.2, 18.5, 10))
  return runs
}

/** The second page: explanations that start with the same numbers as the labels. */
function explanationsPage(): PdfTextRun[] {
  const notes = [
    'YOUR EVOLT 360 STATS EXPLAINED',
    '1. LEAN BODY MASS: Everything in the body that is not fat.',
    '2. SKELETAL MUSCLE MASS: The muscle that moves the skeleton.',
    '6. BODY FAT MASS: Body weight less lean body mass.',
    '11. VISCERAL FAT LEVEL: A level from 1 to 20. Up to 5 reads as optimal, 6 to 9 as balanced, 10 and up as over range.',
    '17. BWI® SCORE: A score out of 10 for lean mass against fat mass.',
    '21. CALORIES: Energy from food. 22. PROTEIN: 4 calories per gram.',
  ]
  return notes.map((note, index) => run(note, 16.6, 792.6 - index * 14, index === 0 ? 12 : 6))
}

/** The report as positioned text runs, one list per page. */
export function evoltRuns(overrides: Partial<EvoltSample> = {}): PdfTextRun[][] {
  return [resultsPage({ ...EVOLT_SAMPLE, ...overrides }), explanationsPage()]
}
