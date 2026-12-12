/**
 * A synthetic DEXA report for tests and browser checks: a clinic's cover
 * pages followed by a scanner printout, laid out as text. The clinic, the
 * person and every value are invented; the figures are consistent with each
 * other (fat, lean and bone add up to total mass in every region).
 */

export interface DexaSample {
  /** Date on the cover page, written out. */
  coverDate: string
  /** Date in the scanner header, `D/MM/YYYY`. */
  measured: string
  born: string
  heightCm: string
  scaleWeightKg: string
  cover: {
    totalMass: string
    fatPct: string
    /** `Total Lean Mass` or `Total Fat Free Mass`, with its value. */
    lean: [label: string, value: string]
    fatMass: string
    vatArea: string
    android: string
    gynoid: string
    ratio: string
    rsmi: string
  }
}

export const DEXA_SAMPLE: DexaSample = {
  coverDate: 'Wednesday 18th June 2025',
  measured: '18/06/2025',
  born: '14/02/1990',
  heightCm: '165.0',
  scaleWeightKg: '61.2',
  cover: {
    totalMass: '61.5',
    fatPct: '27.5',
    lean: ['Total Lean Mass', '42.91'],
    fatMass: '16.28',
    vatArea: '61',
    android: '27.4',
    gynoid: '33.3',
    ratio: '0.82',
    rsmi: '7.21',
  },
}

function coverPages(sample: DexaSample): string {
  const { cover } = sample
  // Each headline figure sits on a line of its own, with a line of small print under it. The small
  // print carries numbers too (limits, a repeat of the figures), which a parser must not pick up.
  return `          ${sample.coverDate}
DEXA SCAN RESULTS
            NAME: Alex Sample
DOB: ${sample.born} | Height: ${Number(sample.heightCm)}cm | Weight: ${sample.scaleWeightKg}kg
   Scanned at Example Clinic
      BODY COMPOSITION SNAPSHOT
Total Mass                                                        ${cover.totalMass}kg
Everything on the scanner table, in one number.
Total Body Fat Percentage                                         ${cover.fatPct}%
How much of that number is fat.
${cover.lean[0]}                                   ${cover.lean[1]}kg
What is left when the fat is taken away.
Total Fat Mass                                     ${cover.fatMass}kg
All of the fat, in kilograms.
In short: ${cover.fatPct}% body fat, which comes to ${cover.fatMass}kg of fat mass.
\f      BODY COMPOSITION SNAPSHOT
Visceral Adipose Tissue (VAT)                                     ${cover.vatArea}cm2
Fat around the organs. Healthy range <100cm2.
Android Fat Mass                                                  ${cover.android}%
Fat carried at the waist.
Gynoid Fat Mass                                                   ${cover.gynoid}%
Fat carried at the hips.
Android : Gynoid Ratio                                            ${cover.ratio}
The first divided by the second. Guide: women <0.8, men <1.0.
Relative Skeletal Muscle Index (RSMI) ${cover.rsmi}kg/m2
Limb muscle for your height. Guide: men >7.26kg/m2, women >5.45kg/m2.
\f      BONE MINERAL DENSITY (BMD)
Total Body BMD                                                    1.142g/cm2
Bone density of the whole skeleton.
Lumbar Spine BMD                                                  1.208g/cm2
                                                                  Z-Score 0.5
Bone density of the lower spine.
`
}

function clientHeader(sample: DexaSample): string {
  return `                                                   Example Clinic
            Lunar Prodigy                          1 Example Street, Sampletown
Client                        Sex          Ethnicity     Birth Date       Height        Weight       Measured
Sample, Alex                  Female                     ${sample.born}      ${sample.heightCm} cm      ${sample.scaleWeightKg} kg      ${sample.measured}
`
}

function compositionPages(sample: DexaSample): string {
  return `${clientHeader(sample)}
Segmental Analysis
                                              %Fat      Total Mass      Fat Mass      Lean Mass       BMC
                          Region               (%)         (kg)            (g)           (g)          (g)
                          Arms Total          25.3          6.7          1,610         4,750          295
                           Right              24.8          3.3            780         2,360          165
                           Left               25.8          3.4            830         2,390          130
                           Difference         -1.0         -0.1            -50           -30           35
                          Legs Total          30.8         22.4          6,630        14,880          870
                           Right              30.5         11.2          3,280         7,460          430
                           Left               31.1         11.2          3,350         7,420          440
                           Difference         -0.6          0.0            -70            40          -10
                          Trunk               26.7         28.1          7,330        20,080          645
                          Android             27.4          4.8          1,300         3,450           55
                          Gynoid              34.1         10.1          3,380         6,530          210
                          Total               27.5         61.5         16,280        42,910        2,310
                                                      BMC = Bone Mineral Content
                                              World Health Organization BMI Classification
                                                          BMI = 22.5 (kg/m²)
                                                   Weight (kg) for height = ${sample.heightCm} cm

Body Composition History (Region: Total)
                    Measure      Age       Tissue                Total Mass     Tissue       Fat       Lean      BMC     Fat Free
                    d Date     (years)     (%Fat)     Centile       (kg)          (g)        (g)        (g)      (g)       (g)
                    18/06/20
                                35.3        27.5        41          61.5        59,190     16,280     42,910    2,310    45,220
                    25
                                                        Page: 1 of 3
\f${clientHeader(sample)}
BODY COMPOSITION: Total Body (Enhanced Analysis)
                          Tissue       Region       Tissue        Fat        Lean        BMC      Total Mass
   Region                 (%Fat)       (%Fat)         (g)         (g)         (g)        (g)         (kg)
   Arms                    25.3         24.2        6,360       1,610       4,750        295          6.7
   Arm Right               24.8         23.6        3,140         780       2,360        165          3.3
   Arm Left                25.8         24.8        3,220         830       2,390        130          3.4
   Arms Diff.              -1.0         -1.2          -80         -50         -30         35         -0.1
   Legs                    30.8         29.6       21,510       6,630      14,880        870         22.4
   Leg Right               30.5         29.4       10,740       3,280       7,460        430         11.2
   Leg Left                31.1         29.9       10,770       3,350       7,420        440         11.2
   Legs Diff.              -0.6         -0.5          -30         -70          40        -10          0.0
   Trunk                   26.7         26.1       27,410       7,330      20,080        645         28.1
   Trunk Right             26.1         25.5       13,390       3,500       9,890        345         13.7
   Trunk Left              27.3         26.7       14,020       3,830      10,190        300         14.3
   Trunk Diff.             -1.2         -1.2         -630        -330        -300         45         -0.6
   Android                 27.4         27.1        4,750       1,300       3,450         55          4.8
   Gynoid                  34.1         33.4        9,910       3,380       6,530        210         10.1
   Total                   27.5         26.5       59,190      16,280      42,910      2,310         61.5
   Total Right             27.2         26.1       29,160       7,920      21,240      1,185         30.3
   Total Left              27.8         26.8       30,030       8,360      21,670      1,125         31.2
   Total Diff.             -0.6         -0.7         -870        -440        -430         60         -0.9

Fat Mass Ratios:
 Trunk Fat Mass/Total Fat Mass      Legs Fat Mass/Total Fat Mass      Limbs Fat Mass/Trunk Fat Mass
             0.46                               0.38                               1.06

Estimated Visceral Adipose Tissue
              Volume                              Mass                              Area
              310 cm³                             292 g                             61 cm²

Estimated Subcutaneous Adipose Tissue
              Volume                              Mass                              Area
              905 cm³                             853 g                             178 cm²

Android : Gynoid
                         Region                Tissue % Fat
                        Android                      27.4
                         Gynoid                      33.3
                       A/G Ratio                     0.82

Resting Metabolic Rate (RMR)
1,402 cal/day                      Harris-Benedict

Relative Skeletal Muscle Index (RSMI)
7.21 kg/m²                         Baumgartner
                                                        Page: 2 of 3
`
}

function bonePage(sample: DexaSample): string {
  return `\f${clientHeader(sample)}
Bone Mineral Density (Region: Total Body)
                                 YA T-score                            AM Z-score
                                  2                                             2
                                  1                                             1
                                  0                                             0
                                   20   30    40   50   60   70   80     90   100
                                                                                                Change        Change
Site               Region                 Measure Date        BMD (g/cm²) T-score Z-score       (baseline)   (previous)
Total Body         Total                    ${sample.measured}              1.142     0.6     0.4         baseline            -

Bone Mineral Density (Region: AP Spine)
Site               Region                 Measure date        BMD (g/cm²) T-score Z-score       (baseline)   (previous)
AP Spine           L1                                               1.101    -0.2     0.1         baseline            -
AP Spine           L2                                               1.188     0.1     0.4         baseline            -
AP Spine           L3                                               1.250     0.5     0.7         baseline            -
AP Spine           L4                                               1.262     0.6     0.8         baseline            -
AP Spine           L1-L4                      ${sample.measured}            1.208     0.3     0.5        baseline             -
                                                        Page: 3 of 3
`
}

/** The bone page in the other layout scanners print: bone density by region, with scores on the total row only. */
function densitometryPage(sample: DexaSample): string {
  return `\f${clientHeader(sample)}
            Total Body Bone Density                    Total Body: Total (BMD)
                                                   Densitometry: Reference population (Enhanced Analysis)
                                                                           BMD         YA         AM
                                               Region                   (g/cm²)    T-score    Z-score
                                               Head                        2.104         -           -
                                               Arms                        0.842         -           -
                                               Legs                        1.215         -           -
                                               Trunk                       0.921         -           -
                                               Ribs                        0.688         -           -
                                               Spine                       1.064         -           -
                                               Pelvis                      1.087         -           -
                                               Total                       1.142       0.6        0.4

                                                                               Densitometry Trend: Total
                                               Measured Date               (years)         (g/cm²)      Previous (%)
                                               ${sample.measured}                     35.3           1.142                  -
`
}

/** Which bone page the printout ends with. */
export type BoneLayout = 'tables' | 'densitometry'

/** The whole report: cover pages, composition pages and a bone page. */
export function dexaText(overrides: Partial<DexaSample> = {}, bone: BoneLayout = 'tables'): string {
  const sample = { ...DEXA_SAMPLE, ...overrides }
  return coverPages(sample) + '\f' + compositionPages(sample) + (bone === 'tables' ? bonePage(sample) : densitometryPage(sample))
}

/** The cover pages on their own, as a clinic might hand them out. */
export function dexaCoverText(overrides: Partial<DexaSample> = {}): string {
  return coverPages({ ...DEXA_SAMPLE, ...overrides })
}

/** The scanner printout on its own. */
export function dexaScannerText(overrides: Partial<DexaSample> = {}): string {
  const sample = { ...DEXA_SAMPLE, ...overrides }
  return compositionPages(sample) + bonePage(sample)
}
