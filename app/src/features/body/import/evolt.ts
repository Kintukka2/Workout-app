/**
 * Reads the text of an Evolt 360 body-scan report (layout v3a: two pages, the
 * results on the first).
 *
 * The first page is a form. Numbered labels sit above their values in three
 * columns, so a value is found by position: it is the first value below its
 * label, inside the label's column. Each value may carry a status word after a
 * slash (`16.3 / High`) and a reference range, a share or a limit in brackets
 * beside it. The segmental block prints a lean and a fat value for each arm,
 * the torso and each leg, read left to right.
 *
 * Reports print masses and fluids in kilograms; fluids are stored in
 * millilitres (a kilogram of water is a litre).
 */
import { dayAt } from '@/domain/dates'
import { lbToKg } from '@/domain/units'
import type { BodySegment, Day, ScanMetricKey } from '@/data/types'
import type { BalanceVerdict, ScanGoal, Span } from '../scan/model'
import { fieldById, rangePath } from '../scan/fields'
import {
  cellsOf,
  createCollector,
  finish,
  NOTE,
  NUMBER,
  readRange,
  readShare,
  readValue,
  toNumber,
  type Cell,
  type Collector,
  type ParsedScan,
} from './cells'
import { PAGE_BREAK } from './pdfLayout'

/** True when the text is an Evolt 360 report. */
export function isEvoltReport(text: string): boolean {
  return /evolt\s*360|evolt360|VOLT 360 BODY SCAN/i.test(text) && /BODY COMPOSITION/i.test(text)
}

type Kind =
  /** A mass in kg (or lb on a device set to pounds). */
  | 'mass'
  /** A fluid printed in kg, stored in ml. */
  | 'fluid'
  | 'plain'

interface MetricSpec {
  key: ScanMetricKey
  /** Words that must be in the label, so a stray number is not taken for one. */
  label: RegExp
  kind: Kind
  /** What the bracket beside the value holds. */
  note?: 'range' | 'share'
  /** The value carries a status word. */
  flagged?: boolean
}

/** The numbered results, by the number printed in front of the label. */
const METRICS: Record<number, MetricSpec> = {
  1: { key: 'leanBodyMassKg', label: /LEAN BODY MASS/i, kind: 'mass', note: 'range', flagged: true },
  2: { key: 'skeletalMuscleMassKg', label: /SKELETAL MUSCLE/i, kind: 'mass', note: 'range', flagged: true },
  3: { key: 'proteinKg', label: /PROTEIN/i, kind: 'mass', note: 'range', flagged: true },
  4: { key: 'mineralKg', label: /MINERAL/i, kind: 'mass', note: 'range', flagged: true },
  5: { key: 'totalBodyWaterMl', label: /BODY WATER/i, kind: 'fluid', note: 'range', flagged: true },
  6: { key: 'fatMassKg', label: /BODY FAT MASS/i, kind: 'mass', note: 'range', flagged: true },
  7: { key: 'subcutaneousFatKg', label: /SUBCUTANEOUS/i, kind: 'mass', note: 'share' },
  8: { key: 'visceralFatKg', label: /VISCERAL FAT MASS/i, kind: 'mass', note: 'share' },
  9: { key: 'visceralFatAreaCm2', label: /VISCERAL FAT AREA/i, kind: 'plain', note: 'range', flagged: true },
  10: { key: 'bodyFatPct', label: /FAT PERCENTAGE/i, kind: 'plain', note: 'range', flagged: true },
  11: { key: 'visceralFatLevel', label: /VISCERAL FAT LEVEL/i, kind: 'plain', flagged: true },
  12: { key: 'intracellularFluidMl', label: /INTRACELLULAR/i, kind: 'fluid', note: 'share' },
  13: { key: 'extracellularFluidMl', label: /EXTRACELLULAR/i, kind: 'fluid', note: 'share' },
  14: { key: 'bmrKcal', label: /BMR|BASAL/i, kind: 'plain' },
  15: { key: 'teeKcal', label: /TEE|ENERGY EXPENDITURE/i, kind: 'plain' },
  16: { key: 'bioAge', label: /BIO AGE/i, kind: 'plain' },
  17: { key: 'wellnessScore', label: /SCORE/i, kind: 'plain' },
  20: { key: 'waistHipRatio', label: /WAIST/i, kind: 'plain', note: 'range', flagged: true },
}

/** Labels that are read by their own rules. */
const OTHER_LABELS: Record<number, RegExp> = {
  18: /SEGMENTAL/i,
  19: /ABDOMINAL/i,
  21: /CALORIES/i,
  22: /PROTEIN/i,
  23: /CARBOHYDRATE/i,
  24: /FAT/i,
}

const SEGMENTS: readonly BodySegment[] = ['leftArm', 'rightArm', 'torso', 'leftLeg', 'rightLeg']

/** Everything the layout prints, by field id. A report that parses fully has no `missing` entries. */
export const EVOLT_FIELDS: readonly string[] = [
  'day',
  'time',
  'heightCm',
  'weightKg',
  'report.ageYears',
  'report.sex',
  ...Object.values(METRICS).flatMap(({ key, note, flagged }) => [
    key,
    ...(flagged ? [`flag:${key}`] : []),
    ...(note === 'range' ? [`${rangePath(key)}.low`, `${rangePath(key)}.high`] : []),
    ...(note === 'share' ? [`share:${key}`] : []),
  ]),
  'wellnessScoreMax',
  ...(['Lean', 'Fat'] as const).flatMap((tissue) =>
    SEGMENTS.flatMap((segment) => {
      const id = `segmental${tissue}Kg.${segment}`
      return [id, `flag:${id}`, `${rangePath(id)}.low`, `${rangePath(id)}.high`]
    }),
  ),
  'report.balance.upperLower',
  'report.balance.leftRight',
  'abdominalCircumferenceCm',
  'referenceRanges.abdominalCircumferenceCm.high',
  'report.nutrition.kcal.min',
  'report.nutrition.kcal.max',
  'report.nutrition.proteinG.min',
  'report.nutrition.proteinG.max',
  'report.nutrition.proteinPct',
  'report.nutrition.carbsG.min',
  'report.nutrition.carbsG.max',
  'report.nutrition.carbsPct',
  'report.nutrition.fatG.min',
  'report.nutrition.fatG.max',
  'report.nutrition.fatPct',
  'report.goal',
  'report.supplements',
]

/** Columns a value may start to the left of its label and still belong to it. */
const SLACK = 3
/** Lines to look below a label for its value. Laid-out text can carry blank lines. */
const REACH = 12

interface Label {
  n: number
  line: number
  col: number
  /** Column where the next label on the same line starts. */
  bandEnd: number
}

interface Group {
  cell: Cell
  note?: Cell
}

interface Page {
  lines: string[]
  grid: Cell[][]
  labels: Map<number, Label>
}

function readPage(text: string): Page {
  const firstPage = text.split(PAGE_BREAK)[0]
  let lines = firstPage.split('\n').map((line) => line.replace(/\s+$/, ''))
  // Without a page break the explanations follow directly; they repeat every label.
  const explained = lines.findIndex((line) => /STATS EXPLAINED/i.test(line))
  if (explained > 0) lines = lines.slice(0, explained)
  const grid = lines.map((line, index) => cellsOf(line, index))

  const labels = new Map<number, Label>()
  const perLine: Label[][] = lines.map(() => [])
  lines.forEach((line, index) => {
    for (const match of line.matchAll(/(?<![\d.,])(\d{1,2})\.\s+(?=[A-Z])/g)) {
      const n = Number(match[1])
      const rest = line.slice(match.index + match[0].length).split(/\s{2,}/)[0]
      const pattern = METRICS[n]?.label ?? OTHER_LABELS[n]
      if (!pattern?.test(rest)) continue
      const label: Label = { n, line: index, col: match.index, bandEnd: Infinity }
      perLine[index].push(label)
      if (!labels.has(n)) labels.set(n, label)
    }
  })
  for (const row of perLine) {
    row.sort((a, b) => a.col - b.col)
    row.forEach((label, i) => {
      if (row[i + 1]) label.bandEnd = row[i + 1].col
    })
  }
  return { lines, grid, labels }
}

function isLabelCell(cell: Cell): boolean {
  return /^\d{1,2}\.\s+[A-Z]/.test(cell.text)
}

/** Value cells of a line, each with the bracketed note that follows it. */
function groupsOn(cells: readonly Cell[]): Group[] {
  const groups: Group[] = []
  cells.forEach((cell, index) => {
    if (isLabelCell(cell) || !readValue(cell.text)) return
    const next = cells[index + 1]
    groups.push(next && NOTE.test(next.text) ? { cell, note: next } : { cell })
  })
  return groups
}

/**
 * The cells below a label that lie in its column, line by line. The column
 * ends where another label takes it over: below, or further right on a line.
 */
function* below(page: Page, label: Label): Generator<Cell[]> {
  const from = label.col - SLACK
  const to = label.bandEnd - SLACK
  for (let index = label.line + 1; index < page.grid.length && index <= label.line + REACH; index++) {
    const inBand = page.grid[index].filter((cell) => cell.col >= from && cell.col < to)
    const next = inBand.findIndex(isLabelCell)
    if (next === 0) return
    const cells = next > 0 ? inBand.slice(0, next) : inBand
    if (cells.length > 0) yield cells
  }
}

/** The first value below a label, inside the label's column. */
function valueBelow(page: Page, label: Label | undefined): Group | undefined {
  if (!label) return undefined
  for (const cells of below(page, label)) {
    const group = groupsOn(cells)[0]
    if (group) return group
  }
  return undefined
}

const FLAG_TEXT = { under: 'Under', optimal: 'Optimal', high: 'High', balanced: 'Balanced', over: 'Over range' } as const

/**
 * A device that could not take a reading prints a zero. For a quantity that
 * cannot be zero (a circumference, a lean mass) the value is left out and the
 * field says why; the report did print the field, so it is not "missing".
 */
function isUnmeasured(out: Collector, id: string, value: number): boolean {
  const field = fieldById(id)
  if (value !== 0 || !field || field.min <= 0) return false
  out.found.add(id)
  out.check(id, 'The report prints 0 here, which is not a measurement. It was left empty.')
  return true
}

/** Store one printed result: value, status word and the bracket beside it. */
function store(
  out: Collector,
  id: string,
  group: Group,
  options: { toStored: (value: number) => number; note?: 'range' | 'share'; flagged?: boolean },
): void {
  const read = readValue(group.cell.text)
  if (!read) return
  if (isUnmeasured(out, id, read.value)) return
  out.set(id, options.toStored(read.value))
  if (options.flagged) {
    out.flag(id, read.flag)
    if (read.flagText) out.check(id, `Status "${read.flagText}" is not one this reader knows.`)
  }
  if (options.note === 'range') {
    const range = readRange(group.note?.text)
    if (range) {
      const base = rangePath(id)
      out.set(`${base}.low`, options.toStored(range.low))
      out.set(`${base}.high`, options.toStored(range.high))
      if (range.low > range.high) out.check(id, 'The reference range reads upside down.')
      const expected = read.value < range.low ? 'under' : read.value > range.high ? 'high' : 'optimal'
      if (read.flag && read.flag !== expected && read.value !== range.low && read.value !== range.high) {
        out.check(id, `Printed as ${FLAG_TEXT[read.flag]}, but the value sits ${expected === 'optimal' ? 'inside' : expected === 'under' ? 'below' : 'above'} the printed range.`)
      }
    }
  } else if (options.note === 'share') {
    out.note(`share:${id}`, readShare(group.note?.text))
  }
}

// ── Header ─────────────────────────────────────────────────────────────────

interface Header {
  /** Multiplier from the printed mass unit to kg. */
  toKg: (value: number) => number
}

function parseHeader(page: Page, out: Collector): Header {
  const end = page.lines.findIndex((line) => /YOUR BODY COMPOSITION/i.test(line))
  const first = page.labels.get(1)?.line ?? page.lines.length
  const head = page.lines.slice(0, end > 0 ? end : first)
  const text = head.join('\n')

  const date = /(?<!\d)(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([AP])\.?M\.?)?)?/i.exec(text)
  if (date) {
    // Printed day first. A first number above 12 cannot be a month, so trust the order only when it can be told.
    let dayOfMonth = Number(date[1])
    let month = Number(date[2])
    if (month > 12 && dayOfMonth <= 12) [dayOfMonth, month] = [month, dayOfMonth]
    const year = Number(date[3])
    const day: Day = `${year}-${String(month).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')}`
    const real = new Date(year, month - 1, dayOfMonth)
    if (real.getFullYear() === year && real.getMonth() === month - 1 && real.getDate() === dayOfMonth) {
      out.set('day', day)
      let hours = date[4] !== undefined ? Number(date[4]) : 12
      const minutes = date[5] !== undefined ? Number(date[5]) : 0
      const meridiem = date[6]?.toUpperCase()
      if (meridiem === 'P' && hours < 12) hours += 12
      if (meridiem === 'A' && hours === 12) hours = 0
      if (hours < 24 && minutes < 60) {
        out.set('ts', dayAt(day, hours, minutes))
        if (date[4] !== undefined) out.found.add('time')
      } else {
        out.set('ts', dayAt(day, 12))
      }
    }
  }

  const height = /(?<![\d.])(\d{2,3}(?:\.\d+)?)\s*cm\b/i.exec(text)
  if (height) out.set('heightCm', toNumber(height[1]))

  const weight = new RegExp(String.raw`(?<![\d.])(${NUMBER})\s*(kg|lbs?)\b`, 'i').exec(text)
  const pounds = weight ? /^lb/i.test(weight[2]) : false
  const toKg = (value: number) => (pounds ? Math.round(lbToKg(value) * 100) / 100 : value)
  if (weight) {
    const value = toNumber(weight[1])
    if (value !== undefined) out.set('weightKg', toKg(value))
    if (pounds) out.check('weightKg', 'The report is in pounds. Masses were converted to kilograms.')
  }

  const sex = /\b(male|female)\b/i.exec(text)
  if (sex) out.set('report.sex', sex[1].toLowerCase())

  // Age is the bare whole number on the line that carries the weight.
  const row = head.findIndex((line) => weight !== null && line.includes(weight[0]))
  const cells = row >= 0 ? cellsOf(head[row], row) : []
  const age = cells.map((cell) => cell.text).find((cell) => /^\d{1,3}$/.test(cell))
  if (age) out.set('report.ageYears', Number(age))

  return { toKg }
}

// ── Segments ───────────────────────────────────────────────────────────────

interface SegmentRow {
  /** Words that name the row. */
  label: RegExp
  left?: BodySegment
  right?: BodySegment
  /** Where the right-hand block starts: the label of the right segment, or the next numbered label. */
  split: RegExp
}

const SEGMENT_ROWS: SegmentRow[] = [
  { label: /LEFT ARM/i, left: 'leftArm', right: 'rightArm', split: /RIGHT ARM/i },
  { label: /TORSO|TRUNK/i, left: 'torso', split: /19\.\s/ },
  { label: /LEFT LEG/i, left: 'leftLeg', right: 'rightLeg', split: /RIGHT LEG/i },
]

function parseSegments(page: Page, out: Collector, header: Header): void {
  const start = page.labels.get(18)?.line ?? 0
  for (const row of SEGMENT_ROWS) {
    const at = page.lines.findIndex((line, index) => index >= start && row.label.test(line))
    if (at < 0) continue
    // The values are on the first line below that carries two or more of them.
    let groups: Group[] = []
    for (let index = at + 1; index < page.grid.length && index <= at + REACH; index++) {
      groups = groupsOn(page.grid[index])
      if (groups.length >= 2) break
    }
    const split = row.split.exec(page.lines[at])
    let left = groups
    let right: Group[] = []
    if (split) {
      left = groups.filter((group) => group.cell.col < split.index - SLACK)
      right = groups.filter((group) => group.cell.col >= split.index - SLACK)
    }
    // Text without columns: fall back to reading order, lean then fat, left then right.
    if (row.right && (left.length !== 2 || right.length !== 2) && groups.length === 4) {
      left = groups.slice(0, 2)
      right = groups.slice(2)
    } else if (!row.right && left.length < 2 && groups.length >= 2) {
      left = groups.slice(0, 2)
    }
    const put = (segment: BodySegment | undefined, pair: Group[]) => {
      if (!segment) return
      const [lean, fat] = pair
      const options = { toStored: header.toKg, note: 'range' as const, flagged: true }
      if (lean) store(out, `segmentalLeanKg.${segment}`, lean, options)
      if (fat) store(out, `segmentalFatKg.${segment}`, fat, options)
    }
    put(row.left, left)
    put(row.right, right)
  }
}

function parseBalance(page: Page, out: Collector): void {
  const start = page.labels.get(18)?.line ?? -1
  if (start < 0) return
  const end = page.lines.findIndex((line, index) => index > start && /LEFT ARM/i.test(line))
  const region = page.lines.slice(start, end > start ? end : start + REACH)
  const heading = region.find((line) => /UPPER/i.test(line) && /RIGHT/i.test(line))
  // The upper-lower verdict is printed on the left unless the heading says otherwise.
  const swapped = heading ? heading.search(/LEFT\s*-\s*RIGHT/i) < heading.search(/UPPER\s*-\s*LOWER/i) : false
  const ids = swapped ? (['leftRight', 'upperLower'] as const) : (['upperLower', 'leftRight'] as const)

  for (const line of region) {
    const options = [...line.matchAll(/UNBALANCED|BALANCED/gi)]
    if (options.length === 0) continue
    const verdict: BalanceVerdict = /^UN/i.test(options[0][0]) ? 'unbalanced' : 'balanced'
    for (const mark of line.matchAll(/(?<![A-Za-z])[Xx✓✔](?![A-Za-z])/g)) {
      // A mark belongs to the option it is nearest to.
      let nearest = 0
      let distance = Infinity
      options.forEach((option, index) => {
        const gap = mark.index < option.index ? option.index - mark.index : mark.index - (option.index + option[0].length)
        if (gap < distance) {
          distance = gap
          nearest = index
        }
      })
      const id = options.length === 1 ? ids[mark.index < options[0].index ? 0 : 1] : ids[Math.min(nearest, 1)]
      out.set(`report.balance.${id}`, verdict)
    }
  }
}

// ── Recommendations ────────────────────────────────────────────────────────

/** All the text below a label inside its column, on the first line that has a number there. */
function textBelow(page: Page, label: Label | undefined): string | undefined {
  if (!label) return undefined
  for (const cells of below(page, label)) {
    if (/^\d/.test(cells[0].text)) return cells.map((cell) => cell.text).join(' ')
  }
  return undefined
}

function parseNutrition(page: Page, out: Collector): void {
  const span = (text: string | undefined, unit: string): Span | undefined => {
    const match = text && new RegExp(String.raw`(${NUMBER})\s*${unit}\s*[-–]\s*(${NUMBER})\s*${unit}`, 'i').exec(text)
    if (!match) return undefined
    return { min: toNumber(match[1]), max: toNumber(match[2]) }
  }
  const kcal = span(textBelow(page, page.labels.get(21)), '')
  if (kcal) {
    out.set('report.nutrition.kcal.min', kcal.min)
    out.set('report.nutrition.kcal.max', kcal.max)
  }
  const macros = [
    [22, 'protein'],
    [23, 'carbs'],
    [24, 'fat'],
  ] as const
  for (const [n, name] of macros) {
    const text = textBelow(page, page.labels.get(n))
    const grams = span(text, 'g')
    if (grams) {
      out.set(`report.nutrition.${name}G.min`, grams.min)
      out.set(`report.nutrition.${name}G.max`, grams.max)
    }
    const share = text && new RegExp(String.raw`\(\s*(${NUMBER})\s*%\s*\)`).exec(text)
    if (share) out.set(`report.nutrition.${name}Pct`, toNumber(share[1]))
  }
}

const GOALS: [RegExp, ScanGoal][] = [
  [/FAT LOSS/i, 'fat_loss'],
  [/MUSCLE GAIN/i, 'muscle_gain'],
  [/OPTIMAL HEALTH/i, 'optimal_health'],
]

function parseSupplements(page: Page, out: Collector): void {
  const start = page.lines.findIndex((line) => /SUPPLEMENT RECOMMENDATIONS/i.test(line))
  if (start < 0) return
  let end = page.lines.findIndex((line, index) => index > start && /FOR MORE INFORMATION|Note:\s*These/i.test(line))
  if (end < 0) end = page.lines.length

  // The suggested stack: a mark in the box before one of three options.
  let optionsEnd = 0
  for (let index = start; index < end; index++) {
    const line = page.lines[index]
    const options = GOALS.map(([pattern, goal]) => ({ goal, at: line.search(pattern), length: pattern.source.length }))
      .filter((option) => option.at >= 0)
      .sort((a, b) => a.at - b.at)
    if (options.length < 2) continue
    optionsEnd = Math.max(...options.map((option) => option.at + option.length))
    const mark = /(?<![A-Za-z])[Xx✓✔](?![A-Za-z])/.exec(line)
    if (mark) {
      const chosen = options.find((option) => option.at > mark.index) ?? options[options.length - 1]
      out.set('report.goal', chosen.goal)
    }
    break
  }

  // The supplements are a list set to the right of everything else in the block.
  const longest = Math.max(...page.lines.slice(start, end).map((line) => line.length))
  const threshold = optionsEnd > 0 ? optionsEnd : longest / 2
  const names: string[] = []
  for (let index = start; index < end; index++) {
    const cell = page.grid[index][page.grid[index].length - 1]
    if (!cell || cell.col <= threshold) continue
    if (!/^[A-Za-z]/.test(cell.text) || cell.text.length < 3) continue
    if (/^(YOUR |VISIT |Note:|FAT LOSS|MUSCLE GAIN|OPTIMAL HEALTH)/i.test(cell.text)) continue
    names.push(cell.text)
  }
  if (names.length > 0) out.set('report.supplements', names)
}

// ── Report ─────────────────────────────────────────────────────────────────

/**
 * Parse the text of an Evolt 360 report, as laid out by `layoutPages()` (or
 * by `pdftotext -layout`). Never throws: whatever could not be read is listed
 * in `missing`, and whatever looks doubtful in `issues`.
 */
export function parseEvoltReportText(text: string): ParsedScan {
  const page = readPage(text.replace(/ /g, ' '))
  const out = createCollector({ source: 'evolt', device: 'Evolt 360' })
  const header = parseHeader(page, out)

  const plain = (value: number) => value
  const fluid = (value: number) => Math.round(header.toKg(value) * 1000)
  for (const [n, spec] of Object.entries(METRICS)) {
    const group = valueBelow(page, page.labels.get(Number(n)))
    if (!group) continue
    const toStored = spec.kind === 'mass' ? header.toKg : spec.kind === 'fluid' ? fluid : plain
    store(out, spec.key, group, { toStored, note: spec.note, flagged: spec.flagged })
  }

  // The score is printed over the top of its scale, which follows within a line or two.
  const score = page.labels.get(17)
  if (score && out.found.has('wellnessScore')) {
    const groups = [...below(page, score)].flatMap((cells) => groupsOn(cells))
    const at = groups[0]?.cell.line ?? 0
    const scale = groups
      .slice(1)
      .filter((group) => group.cell.line <= at + 3)
      .map((group) => readValue(group.cell.text)?.value)
      .find((value) => value === 10 || value === 100)
    // The index is defined out of ten.
    out.set('wellnessScoreMax', scale ?? 10)
  }

  // Abdominal circumference is printed with a limit instead of a range.
  const abdomen = valueBelow(page, page.labels.get(19))
  if (abdomen) {
    const read = readValue(abdomen.cell.text)
    if (read && !isUnmeasured(out, 'abdominalCircumferenceCm', read.value)) out.set('abdominalCircumferenceCm', read.value)
    const limit = abdomen.note && new RegExp(String.raw`less than\s+(${NUMBER})`, 'i').exec(abdomen.note.text)
    if (limit) out.set('referenceRanges.abdominalCircumferenceCm.high', toNumber(limit[1]))
  }

  parseSegments(page, out, header)
  parseBalance(page, out)
  parseNutrition(page, out)
  parseSupplements(page, out)

  return finish('evolt', out, EVOLT_FIELDS)
}
