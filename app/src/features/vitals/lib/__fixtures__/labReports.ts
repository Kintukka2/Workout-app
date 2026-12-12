/**
 * Synthetic pathology reports for the parser tests.
 *
 * Every name, number, date and identifier here is invented. The reports only
 * reproduce how laboratories lay results out, as text with the columns kept:
 *
 * - `AU_CUMULATIVE`  a fixed-width report of the kind Australian laboratories
 *   send to practice software: one panel per page, a patient header on every
 *   page, cumulative date columns, ranges before or after the unit, tables
 *   turned on their side, comments and interpretive legends.
 * - `US_RANGE_THEN_UNIT`  result, flag, reference range, units.
 * - `US_UNIT_THEN_RANGE`  result, flag, units, reference interval, lab code.
 * - `UK_BRACKETS`  value and unit together, range in square brackets.
 * - `NORDIC`  specimen prefixes, decimal commas, one-sided limits in words.
 * - `PLAIN_TEXT`  running text with single spaces, as pasted from a message.
 */

const header = (panel: string, code: string, collected = '04/03/2026'): string => `CITIZEN, ALEX
1 EXAMPLE STREET, SAMPLETOWN. 2000
Phone:      0400000000
Birthdate:  01/01/1990    Sex:  X     Medicare Number:   00000000000
Your Reference:    00000001     Lab Reference:  00-00000001-${code}-0
Laboratory: EXAMPLE CLINICAL LABS
Addressee:  DR SAMPLE DOCTOR        Referred by:     DR SAMPLE DOCTOR

Name of Test:      ${panel}
Requested:  03/03/2026    Collected:   ${collected}     Reported:   05/03/2026
09:30
`

const footer = `
TESTS COMPLETED: HAE, CHE, LIV, AND, IRN, LIP,  TR, B12, VTD, THY,
INCOMPLETE TESTS: GLU,`

const immunity = `${header('IMMUNITY SCREEN', 'IMM')}
 SEROLOGY                         SPECIMEN: SERUM
   IMMUNITY SCREEN

     Rubella IgG antibody [RUBG]                Detected
     Varicella zoster IgG antibody [VZG]        Detected
     Measles IgG antibody [MEAG]                Not Detected

     MEASLES INTERPRETATION
     No measurable antibody. Vaccination may be considered if there is no
     record of two earlier doses.
${footer}`

const respiratory = `${header('RESPIRATORY PCR', 'RPC')}
 MOLECULAR BIOLOGY
  INFLUENZA A BY PCR

  Collection Site                Influenza A

     Nasal swab                   Not Detected


   SARS-CoV-2 RNA :  Not Detected

   A negative result does not rule out infection. Repeat the test in 2 to 3
   days if symptoms continue.
${footer}`

const haematology = `${header('FULL BLOOD EXAMINATION', 'HAE')}
 HAEMATOLOGY                                     SPECIMEN: WHOLE BLOOD

   Date:                                04/03/26      (#Marks the current
   Coll. Time:                           08:05                  result)
   Lab Number:                          #00000001
 -------------------------------------------------------------------------
  HAEMOGLOBIN                                151   (130 - 180)  g/L
   RBC                                       5.02   (4.40 - 6.20)x10 12/L
   HCT                                       0.45   (0.38 - 0.52)
   MCV                                         90   (78 - 98)    fL
   MCH                                       30.1   (26.5 - 33.0)pg
   MCHC                                       334   (305 - 355)  g/L
   RDW                                       12.9   (10.5 - 14.5)%
  WCC                                        6.2   (3.8 - 10.8) x10 9/L
   Neutrophils                                3.4   (1.8 - 7.6)  x10 9/L
   Lymphocytes                                2.1   (0.9 - 3.8)  x10 9/L
   Monocytes                                  0.5   (< 0.9)      x10 9/L
   Eosinophils                                0.2   (< 0.6)      x10 9/L
   Basophils                                < 0.2   (< 0.4)      x10 9/L
  PLATELETS                                  262   (140 - 420)  x10 9/L
   MPV                                        9.8                fL

   #00000001 : Counts are within the expected limits.
${footer}`

const chemistry = `${header('ELECTROLYTES AND LIVER FUNCTION', 'CHE')}
 GENERAL CHEMISTRY                               SPECIMEN: SERUM

  Date:                                  04/03/26
  Time:                                      08:05
  Request:                                 00000001
 -------------------------------------------------------------------------
  Sodium                                       140   (134 - 146)   mmol/L
  Potassium                                    4.3   (3.4 - 5.3)   mmol/L
  Chloride                                     103   (96 - 109)    mmol/L
  Bicarbonate                                   26   (21 - 31)     mmol/L
  Urea                                   *     8.4   (2.8 - 7.8)   mmol/L
  Creatinine                                    96   (58 - 108)    umol/L
  eGFR                                        > 85   (> 60) mL/min/1.73m2
  Calcium                                     2.38   (2.12 - 2.58) mmol/L
  Adj.Ca                                      2.31   (2.12 - 2.58) mmol/L
  Magnesium                                   0.91   (0.68 - 1.08) mmol/L
  Phosphate                                   1.12   (0.78 - 1.48) mmol/L
  T.Protein                                     72   (62 - 82)     g/L
  Albumin                                       46   (36 - 51)     g/L
  Globulin                                      26   (22 - 38)     g/L
  ALP                                           68   (32 - 112)    U/L
  Bilirubin                                     11   (2 - 21)      umol/L
  GGT                                           21   (6 - 52)      U/L
  AST                                           27   (6 - 36)      U/L
  ALT                                           31   (6 - 42)      U/L

  00000001  ELECTROLYTES
  Urea is slightly above the interval.
${footer}`

const androgens = `${header('TESTOSTERONE', 'AND')}
 ENDOCRINOLOGY
  ANDROGEN STUDIES                                    SPECIMEN: SERUM

   Date:                                   04/03/26
   Time:                                       08:05
   Lab Number:                              00000001
 --------------------------------------------------------------------------
   Testosterone                                 18.4  nmol/L (7.5 - 29.5)

   00000001  No abnormality.

   Method: immunoassay on an automated analyser.
${footer}`

const thyroid = `${header('THYROID FUNCTION TEST', 'THY')}
 ENDOCRINOLOGY
 THYROID FUNCTION TEST                           SPECIMEN: SERUM

  Date:                                    04/03/26
  Coll. Time:                                  08:05
  Lab Number:                               00000001
 -------------------------------------------------------------------------
  TSH                                           1.84 (0.45 - 4.20) mIU/L

  00000001  Expected TSH level.
${footer}`

const iron = `${header('IRON STUDIES', 'IRN')}
 BIOCHEMISTRY
  IRON STUDIES                                       SPECIMEN: SERUM

  Date:                       17/09/25    04/03/26
  Lab Number:                 00000000     00000001
---------------------------------------------------------------------------
  Ferritin                         84          121     (28 - 480)    ug/L

  00000001  Iron stores are adequate.
${footer}`

const lipids = `${header('LIPID STUDIES', 'LIP')}
 BIOCHEMISTRY
   LIPID STUDIES                                  SPECIMEN: SERUM

  Date:                                 04/03/26        Target Range
  Lab Number:                            00000001         (Fasting)
 --------------------------------------------------------------------------
  Fasting status                            Fasting
  Total Chol.                                 4.7         (< 5.2)    mmol/L

  Triglyceride                                0.9         (< 1.9)    mmol/L

  00000001  HDL and LDL cholesterol were not requested with this sample.
${footer}`

const b12 = `${header('VITAMIN B12', 'B12')}
 BIOCHEMISTRY
  VITAMIN B12 AND FOLATE                          SPECIMEN: SERUM/BLOOD

  Date:                                   04/03/26
  Time:                                       08:05
  Lab Number:                              00000001
 --------------------------------------------------------------------------
  Vitamin B12                                   388                pmol/L

   00000001  B12 is sufficient.

    RANGES           B12      Folate (serum)   Folate (red cell)
     Sufficient        > 230         > 11.0            > 950
     Borderline    160 - 230      7.5 - 11.0       700 - 950
            Low        < 160         < 7.5             < 700
${footer}`

const vitaminD = `${header('VITAMIN D', 'VTD')}
 ENDOCRINOLOGY
  VITAMIN D                                    SPECIMEN: SERUM
                            25-hydroxy
   Date      Req. No.       Vitamin D
 --------------------------------------------------------------------------
  04/03/26  00000001             96             (55 - 150)    nmol/L

   00000001  No abnormality.

   Interpretation:
   Mild deficiency      <55 nmol/L
   Marked deficiency    <25 nmol/L

   COMMENT: A level of 55 nmol/L or more at the end of winter is taken as
   sufficient. It may need to be 15-25 nmol/L higher at the end of summer.
${footer}`

const glucoseFirst = `${header('GLUCOSE', 'GLU', '04/03/2026')}
 BIOCHEMISTRY
   GLUCOSE

   Date     Time       Lab#      Collection Type    Specimen      Glucose
                                                                  (mmol/L)
 --------------------------------------------------------------------------
  04/03/26 08:05      00000001  Fasting             serum   *        3.2

    00000001  NOTE: The sample was not preserved, so the true value may be
    higher. A repeat in a preserved tube is suggested.

    Glucose Reference Ranges
    Random                   3.4 - 7.9  mmol/L
    Fasting                  3.4 - 5.6  mmol/L
    1 hour after a meal      3.4 - 10.9 mmol/L
    2 hours after a meal     3.4 - 7.9  mmol/L
    Tube legend:
    Fl-ox = fluoride oxalate tube, serum = plain tube
${footer}`

const glucoseRepeat = `${header('GLUCOSE', 'GLU', '09/03/2026')}
 BIOCHEMISTRY
   GLUCOSE

   Date     Time       Lab#      Collection Type    Specimen      Glucose
                                                                  (mmol/L)
 --------------------------------------------------------------------------
   04/03/26 08:05      00000001  Fasting             serum   *        3.2
  09/03/26 07:50      00000002  Fasting             Fl-ox            4.9

    00000002  Fasting glucose is within the interval.

    Glucose Reference Ranges
    Random                   3.4 - 7.9  mmol/L
    Fasting                  3.4 - 5.6  mmol/L
    1 hour after a meal      3.4 - 10.9 mmol/L
    2 hours after a meal     3.4 - 7.9  mmol/L
    Tube legend:
    Fl-ox = fluoride oxalate tube, serum = plain tube

TESTS COMPLETED: GLU,`

/** A multi-page fixed-width report, pages separated by form feeds. */
export const AU_CUMULATIVE = [
  immunity,
  respiratory,
  haematology,
  glucoseFirst,
  androgens,
  chemistry,
  b12,
  thyroid,
  iron,
  lipids,
  vitaminD,
  glucoseRepeat,
].join('\f')

/** One page of the same report, for tests that look at a single layout. */
export const AU_PAGES = { immunity, respiratory, haematology, chemistry, androgens, thyroid, iron, lipids, b12, vitaminD, glucoseFirst, glucoseRepeat }

export const US_RANGE_THEN_UNIT = `Patient Name: DOE, PAT                 Collected: 03/14/2026 08:12
DOB: 01/31/1988  Sex: X                 Reported: 03/15/2026

COMPREHENSIVE METABOLIC PANEL
Test Name                 Result  Flag  Reference Range   Units
GLUCOSE                   92            65-99             mg/dL
UREA NITROGEN (BUN)       18            7-25              mg/dL
CREATININE                1.02          0.60-1.35         mg/dL
eGFR                      96            > OR = 60         mL/min/1.73m2
SODIUM                    140           135-146           mmol/L
POTASSIUM                 4.3           3.5-5.3           mmol/L
CALCIUM                   9.6           8.6-10.3          mg/dL
PROTEIN, TOTAL            7.1           6.1-8.1           g/dL
ALBUMIN                   4.6           3.6-5.1           g/dL
BILIRUBIN, TOTAL          0.7           0.2-1.2           mg/dL
ALKALINE PHOSPHATASE      64            36-130            U/L
AST                       24            10-40             U/L
ALT                       51      H     9-46              U/L

LIPID PANEL
CHOLESTEROL, TOTAL        212     H     <200              mg/dL
HDL CHOLESTEROL           58            > OR = 40         mg/dL
TRIGLYCERIDES             96            <150              mg/dL
LDL-CHOLESTEROL           131     H     <100              mg/dL (calc)
HEMOGLOBIN A1c            5.4           <5.7              % of total Hgb
TSH                       1.72          0.40-4.50         mIU/L
VITAMIN D, 25-OH, TOTAL   38            30-100            ng/mL
TESTOSTERONE, TOTAL       612           250-1100          ng/dL
`

export const US_UNIT_THEN_RANGE = `Specimen ID: 000-000-0000-0             Date Collected: 02/19/2026
TESTS                        RESULT   FLAG   UNITS        REFERENCE INTERVAL   LAB
CBC With Differential/Platelet
 WBC                         5.6             x10E3/uL     3.4-10.8             01
 RBC                         5.12            x10E6/uL     4.14-5.80            01
 Hemoglobin                  15.3            g/dL         13.0-17.7            01
 Hematocrit                  45.6            %            37.5-51.0            01
 MCV                         89              fL           79-97                01
 Platelets                   254             x10E3/uL     140-415              01
 Neutrophils (Absolute)      3.1             x10E3/uL     1.4-7.0              01
 Lymphs (Absolute)           2.2             x10E3/uL     0.7-3.1              01
Ferritin                     24       Low    ng/mL        30-400               01
Vitamin B12                  412             pg/mL        232-1245             01
Hemoglobin A1c               5.2             %            4.8-5.6              01
C-Reactive Protein, Cardiac  0.62            mg/L         0.00-3.00            01
`

export const UK_BRACKETS = `Sample collected: 12 Jan 2026 09:14
Serum sodium              141 mmol/L    [133 - 146]
Serum potassium           4.4 mmol/L    [3.5 - 5.3]
Serum creatinine          82 umol/L     [59 - 104]
eGFR (CKD-EPI)            >60 mL/min/1.73m2
Serum total bilirubin     9 umol/L      [0 - 21]
Serum ALT                 27 U/L        [10 - 50]
Serum ferritin            96 ug/L       [30 - 400]
Serum TSH                 1.6 mU/L      [0.27 - 4.2]
HbA1c (IFCC)              36 mmol/mol   [20 - 41]
Serum cholesterol         4.9 mmol/L
Serum HDL cholesterol     1.5 mmol/L
`

export const NORDIC = `Näytteenotto 03.02.2026 07:45
Tutkimus            Tulos    Yksikkö    Viitearvot
fP-Kol              4,9      mmol/l     alle 5,0
fP-Kol-LDL          2,7      mmol/l     alle 3,0
fP-Kol-HDL          1,46     mmol/l     yli 1,0
fP-Trigly           0,9      mmol/l     alle 1,7
B -Hb               151      g/l        134 - 167
P -Krea             98       µmol/l     60 - 100
P -ALAT             31       U/l        alle 50
S -D-25             96       nmol/l     yli 50
P -TSH              1,78     mU/l       0,5 - 4,5
fP-Gluk             5,1      mmol/l     4,0 - 6,0
B -HbA1c            34       mmol/mol   20 - 42
P -Ferrit           121      µg/l       30 - 400
`

export const PLAIN_TEXT = `Collected 5 March 2026
Sodium 140 mmol/L (134-146)
Potassium 4.2 mmol/L (3.4-5.3)
Creatinine 88 umol/L (58-108)
LDL Cholesterol 2.6 mmol/L (<3.0)
Vitamin D 78 nmol/L (>50)
CRP <1 mg/L (<5)
Please repeat in 12 weeks.
Result discussed on 6 March.
`
