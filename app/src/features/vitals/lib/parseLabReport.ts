/**
 * Reads the text of a pathology report into rows of test name, value, unit
 * and reference interval, and matches each row to the biomarker catalogue.
 *
 * The input is the report as lines of text with the columns kept apart by
 * runs of spaces, the way `pdfLayout.ts` rebuilds a page (or the way a report
 * looks when pasted from a fixed-width print-out). Nothing here touches a
 * file or the database: text in, rows out.
 *
 * What it understands
 * - Result rows in the orders laboratories use: `name value (low - high) unit`,
 *   `name value unit (low - high)`, `name value unit low-high`, with flags
 *   (`H`, `L`, `*`), bounds (`< 0.2`, `> 90`), one-sided intervals and decimal
 *   commas.
 * - Cumulative reports: several value columns under a `Date:` line. Each
 *   value gets the date of its column.
 * - Tables turned on their side: a header row naming the test, then one row
 *   per collection that starts with its date.
 * - What is not a result: patient details, comments, interpretive legends,
 *   footers and prose.
 * - Results reported as words (`Not detected`, `Non reactive`), and infection
 *   screening and similar tests. These are returned apart from the numbers
 *   (`kind: 'qualitative'`, `sensitive: true`) so an import can leave them out
 *   unless the owner asks for them.
 */
import type { BiomarkerDef, BiomarkerRange, Day } from '@/data/types'
import { parseLabRange } from '@/domain/biomarkers'
import { isDay, toDay } from '@/domain/dates'
import { cleanTestName, matchMarker } from './match'
import { isKnownUnit, tidyUnit } from './units'

export type RowFlag = 'high' | 'low' | 'abnormal'

export interface ParsedRow {
  /** Stable within one parse. */
  id: string
  kind: 'quantitative' | 'qualitative'
  /** Test name as printed, tidied. */
  name: string
  /** Catalogue marker the name matched, if any. */
  markerId?: string
  value?: number
  comparator?: '<' | '>'
  /** Unit as printed, in its usual spelling. Absent when none was printed. */
  unit?: string
  /** Reference interval as printed, in the printed unit. */
  refLow?: number
  refHigh?: number
  flag?: RowFlag
  /** The result of a qualitative test, as printed. */
  text?: string
  /** Day the sample was collected, when the report says. */
  day?: Day
  /** Heading the row sat under: the panel or department. */
  section?: string
  /** Infection screening and similar: left out of an import unless the owner includes it. */
  sensitive: boolean
  /** From an earlier column or row of a cumulative report, not the collection the page reports. */
  historical: boolean
  /** Printed again elsewhere in the report with the same day and value; keep the other copy. */
  duplicate: boolean
  page: number
  line: number
}

export interface ParsedLabReport {
  /** Laboratory name, when the report states it. */
  lab?: string
  /** Day of the latest collection in the report. */
  day?: Day
  /** Whether the sample was taken fasting, when the report says. */
  fasting?: boolean
  rows: ParsedRow[]
  /** How dates such as 03/04/2025 were read. */
  dateOrder: 'dmy' | 'mdy'
  pages: number
}

export interface ParseOptions {
  /** Resolves two-digit years. Default today. */
  today?: Day
  /** How to read 03/04/2025 when nothing in the report settles it. Default day first. */
  dateOrder?: 'dmy' | 'mdy'
  /** Name matcher. Default: the catalogue with this feature's aliases. */
  match?: (name: string) => BiomarkerDef | undefined
}

/** One page of a report as layout-preserving lines, top to bottom. An empty string is a vertical gap. */
export interface ReportPage {
  lines: readonly string[]
}

// ── Dates ───────────────────────────────────────────────────────────────────

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH_WORD = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?'
const NUMERIC_DATE = /(?<![\d.,/-])(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2})(?![\d/-])/g

interface FoundDate {
  day: Day
  start: number
  end: number
}

function fullYear(year: number, today: Day): number {
  if (year >= 100) return year
  const limit = Number(today.slice(0, 4)) + 1
  return 2000 + year > limit ? 1900 + year : 2000 + year
}

function makeDay(year: number, month: number, day: number): Day | undefined {
  const pad = (n: number): string => (n < 10 ? `0${n}` : String(n))
  const text = `${year}-${pad(month)}-${pad(day)}`
  return isDay(text) ? text : undefined
}

/** Every date in a line, left to right, with where it sits. */
function findDates(line: string, order: 'dmy' | 'mdy', today: Day): FoundDate[] {
  const found: FoundDate[] = []
  const add = (day: Day | undefined, start: number, length: number): void => {
    const end = start + length
    if (day && !found.some((f) => start < f.end && end > f.start)) found.push({ day, start, end })
  }

  for (const m of line.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    add(makeDay(Number(m[1]), Number(m[2]), Number(m[3])), m.index, m[0].length)
  }
  for (const m of line.matchAll(new RegExp(`\\b(\\d{1,2})[\\s\\-/.]{0,2}${MONTH_WORD}[\\s\\-/.,]{0,2}(\\d{4}|\\d{2})\\b`, 'gi'))) {
    const month = MONTHS.indexOf((m[2] as string).toLowerCase().slice(0, 3)) + 1
    add(makeDay(fullYear(Number(m[3]), today), month, Number(m[1])), m.index, m[0].length)
  }
  for (const m of line.matchAll(new RegExp(`\\b${MONTH_WORD}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'gi'))) {
    const month = MONTHS.indexOf((m[1] as string).toLowerCase().slice(0, 3)) + 1
    add(makeDay(Number(m[3]), month, Number(m[2])), m.index, m[0].length)
  }
  for (const m of line.matchAll(NUMERIC_DATE)) {
    const a = Number(m[1])
    const b = Number(m[3])
    const year = fullYear(Number(m[4]), today)
    const [d, mo] = order === 'dmy' ? [a, b] : [b, a]
    // A date that cannot be read in the report's order is read in the other one.
    add(makeDay(year, mo, d) ?? makeDay(year, d, mo), m.index, m[0].length)
  }
  return found.sort((x, y) => x.start - y.start)
}

/** Day first or month first, from the dates that can only be read one way. */
function detectDateOrder(lines: readonly string[], fallback: 'dmy' | 'mdy'): 'dmy' | 'mdy' {
  let dmy = 0
  let mdy = 0
  for (const line of lines) {
    for (const m of line.matchAll(NUMERIC_DATE)) {
      const a = Number(m[1])
      const b = Number(m[3])
      if (a > 12 && b <= 12) dmy += 1
      else if (b > 12 && a <= 12) mdy += 1
    }
  }
  if (dmy === mdy) return fallback
  return dmy > mdy ? 'dmy' : 'mdy'
}

/** True when the report writes decimals with a comma (`4,5`), as much of Europe does. */
function detectDecimalComma(lines: readonly string[]): boolean {
  let comma = 0
  let point = 0
  for (const line of lines) {
    const text = line.replace(NUMERIC_DATE, ' ')
    comma += text.match(/(?<![\d.,])\d+,\d{1,2}(?![\d.,])/g)?.length ?? 0
    point += text.match(/(?<![\d.,])\d+\.\d{1,2}(?![\d.,])/g)?.length ?? 0
  }
  return comma > point
}

// ── Tokens ──────────────────────────────────────────────────────────────────

interface Token {
  text: string
  start: number
  end: number
  /** Spaces before the token. */
  gap: number
}

function tokenize(line: string): Token[] {
  const out: Token[] = []
  let last = 0
  for (const m of line.matchAll(/\S+/g)) {
    out.push({ text: m[0], start: m.index, end: m.index + m[0].length, gap: m.index - last })
    last = m.index + m[0].length
  }
  return out
}

interface Segment {
  text: string
  start: number
  end: number
}

/** Cells of a line: runs of text separated by two or more spaces. */
function segments(line: string): Segment[] {
  const out: Segment[] = []
  for (const m of line.matchAll(/\S+(?: \S+)*/g)) out.push({ text: m[0], start: m.index, end: m.index + m[0].length })
  return out
}

/** How numbers are written in this report. */
interface Numerals {
  decimalComma: boolean
}

function readNumber(text: string, numerals: Numerals): number | undefined {
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(text) && !numerals.decimalComma && !text.startsWith('0')) {
    return Number(text.replace(/,/g, ''))
  }
  if (!/^\d+(?:[.,]\d+)?$/.test(text)) return undefined
  const value = Number(text.replace(',', '.'))
  return Number.isFinite(value) ? value : undefined
}

function readComparator(text: string): '<' | '>' | undefined {
  if (/^(?:<|<=|≤)$/.test(text)) return '<'
  if (/^(?:>|>=|≥)$/.test(text)) return '>'
  return undefined
}

function readFlag(text: string): RowFlag | undefined {
  const bare = text.replace(/^[([]|[)\]]$/g, '')
  if (/^(?:H{1,2}|↑)$/.test(bare) || /^high$/i.test(bare)) return 'high'
  if (/^(?:L{1,2}|↓)$/.test(bare) || /^low$/i.test(bare)) return 'low'
  if (/^(?:\*{1,2}|#|\^|A|AB|\+{1,2})$/.test(bare) || /^(?:abn(?:ormal)?|crit(?:ical)?)$/i.test(bare)) return 'abnormal'
  return undefined
}

interface ValueGroup {
  value: number
  comparator?: '<' | '>'
  flag?: RowFlag
  /** Index of the first token after the group. */
  next: number
  start: number
  end: number
}

/** A value at a token position: `4.5`, `< 0.2`, `>90`, `5.9H`. */
function readValueGroup(tokens: readonly Token[], index: number, numerals: Numerals): ValueGroup | undefined {
  const token = tokens[index]
  if (!token) return undefined

  const plain = readNumber(token.text, numerals)
  if (plain !== undefined) return { value: plain, next: index + 1, start: token.start, end: token.end }

  const comparator = readComparator(token.text)
  const following = tokens[index + 1]
  if (comparator && following) {
    const value = readNumber(following.text, numerals)
    if (value !== undefined) return { value, comparator, next: index + 2, start: token.start, end: following.end }
  }

  const glued = /^(<=?|>=?|≤|≥)(\d.*)$/.exec(token.text)
  if (glued) {
    const value = readNumber(glued[2] as string, numerals)
    const sign = readComparator(glued[1] as string)
    if (value !== undefined && sign) return { value, comparator: sign, next: index + 1, start: token.start, end: token.end }
  }

  const flagged = /^(\d[\d.,]*)(\*{1,2}|H{1,2}|L{1,2})$/.exec(token.text)
  if (flagged) {
    const value = readNumber(flagged[1] as string, numerals)
    const flag = readFlag(flagged[2] as string)
    if (value !== undefined && flag) return { value, flag, next: index + 1, start: token.start, end: token.end }
  }
  return undefined
}

// ── Units and ranges ────────────────────────────────────────────────────────

const UNIT_SHAPE =
  /^(?:[fpnuµμmcdk]?(?:mol|g|l|iu|u|kat|eq|osm|m)|cells|copies|units?|au|kua?|miu|uiu|ml|mm)\/(?:[fpnuµμmcdk]?(?:l|mol|g|m)|ml|dl|ul|µl|hr?|min|day|d|24h|hpf|lpf|mm3|kg|mmol)(?:\/[0-9a-z.^²]{1,9})?$/i

function isUnit(text: string): boolean {
  const unit = text.trim()
  if (!unit || unit.length > 20 || /^\d+(?:[.,]\d+)?$/.test(unit)) return false
  return isKnownUnit(unit) || UNIT_SHAPE.test(unit)
}

function readRange(text: string): BiomarkerRange | undefined {
  let clean = text
    .trim()
    .replace(/−/g, '-')
    .replace(/^(?:ref(?:erence)?\.?\s*(?:range|interval)?\s*:?\s*)/i, '')
  const orEqual = /^([<>])\s*or\s*=\s*(.+)$/i.exec(clean)
  if (orEqual) clean = `${orEqual[1]}${orEqual[2]}`
  clean = clean
    .replace(/^(?:up to|less than|below)\s*/i, '<')
    .replace(/^(?:greater than|more than|above|at least)\s*/i, '>')
    .replace(/^(<|>)=\s*/, '$1')
  if (/^\d+(?:[.,]\d+)?$/.test(clean)) return undefined
  return parseLabRange(clean)
}

/** Words after a value that say nothing about it. */
const IGNORABLE = /^(?:calc\.?|calculated|fasting|random|est\.?|estimated|final|corrected|-{1,2}|n\/a|na)$/i

// ── What a line is ──────────────────────────────────────────────────────────

/** Labels of patient and request details. A line that starts with one is never a result. */
const META_NAME =
  /^(?:date|time|coll(?:\.|ection)?(?:\s+(?:time|date))?|collected|reported|requested|received|printed|issued|lab(?:\.|oratory)?(?:\s*(?:number|no\.?|#|reference|ref\.?|id))?|request(?:\s*(?:no\.?|number))?|req\.?\s*no\.?|your\s+reference|reference|ref(?:\.|erence)?\s*(?:no\.?|number)|episode|accession|sample(?:\s+id)?|specimen(?:\s+id)?|phone|tel|fax|mobile|birthdate|d\.?o\.?b\.?|date\s+of\s+birth|age|sex|gender|medicare(?:\s+(?:number|no\.?))?|ur(?:\s*no\.?)?|mrn|nhs(?:\s+(?:number|no\.?))?|patient(?:\s+(?:id|name))?|name(?:\s+of\s+test)?|address|addressee|referred\s+by|referring|doctor|provider|page|copy\s+to|abn|postcode|tests?\s+completed|incomplete\s+tests?|order(?:\s+(?:no\.?|number|id))?|id)\b/i

const FOOTER = /^\s*(?:tests?\s+completed|incomplete\s+tests?|page\s+\d+(?:\s+of\s+\d+)?|end\s+of\s+report|continued\b|printed\b)/i

const NOTE_START =
  /^\s*(?:notes?|comments?|interpretation|interpretive\s+(?:comment|data)|clinical\s+notes?|ranges?|legend|.{0,24}\blegend|guidelines?|targets?|method(?:ology)?|.{0,40}\binterpretation)\b\s*:?/i

/** A title such as "Glucose reference ranges" over a legend. Not a column header, which names other columns too. */
const LEGEND_TITLE = /^.{0,40}\b(?:reference|desirable|target|treatment)\s+(?:ranges?|intervals?|values?|targets?)\s*:?\s*$/i
const COLUMN_HEADER = /\b(?:results?|values?|units?|flags?|tests?)\b/i

/** A comment line: it starts with the laboratory's own number for the sample. */
const COMMENT_LINE = /^\s*#?\d{6,}\s*:?\s+\S/

const RULE = /^[\s\-_=*.~]{8,}$/

const COLUMN_META =
  /^(?:time|coll\.?\s*time|lab\s*#|lab\.?\s*no\.?|lab\s+number|req\.?\s*no\.?|request(?:\s+no\.?)?|collection\s+type|type|specimen|sample|episode|comments?|site|collection\s+site|source)$/i

const QUALITATIVE =
  /^(?:not\s+detected|detected|negative|positive|non[\s-]?reactive|weakly\s+reactive|reactive|normal|abnormal|present|absent|nil|trace|equivocal|indeterminate|borderline|immune|non[\s-]?immune|not\s+immune|not\s+seen|seen|no\s+growth|pending|fasting|non[\s-]?fasting|clear|cloudy|yes|no|low\s+risk|high\s+risk|\+{1,4}|(?:AB|[ABO])\s*(?:rh\s*)?(?:\(d\)\s*)?(?:pos(?:itive)?|neg(?:ative)?))\.?$/i

const STOP_WORD = /^(?:no|a|an|the|this|these|if|please|in|for|results?|note|notes|testing|comment|antibody\s+to|there|it|was|is|are|has|have|not)\b/i

/**
 * Tests whose results stay out of an import unless the owner includes them:
 * infection screening first of all, plus pregnancy tests, drug screens and
 * genetic tests. Matched against the test name and the headings above it.
 */
const SENSITIVE =
  /\b(?:hiv|hepatitis|hep\s?[abc]|hbs\s?ag|hbsab|anti-?hbs|hbc(?:ab|t)?|anti-?hbc|hcv|hbv|hav|syphilis|treponema\w*|t\.?\s?pallidum|rpr|vdrl|tpha|tppa|chlamydia\w*|c\.?\s?trachomatis|gonorrh\w*|n\.?\s?gonorrhoeae|neisseria|trichomonas|mycoplasma|ureaplasma|herpes|hsv|hpv|papilloma\w*|cmv|cytomegalovirus|ebv|epstein|monospot|rubella|measles|mumps|varicella|vzv|toxoplasm\w*|tuberculosis|quantiferon|igra|covid|sars|influenza|dengue|malaria|lyme|borrelia|brucell\w*|helicobacter|h\.?\s?pylori|serology|microbiology|virology|molecular\s+biology|naat|pcr|viral\s+load|culture|pregnan\w*|b?-?hcg|drug\s+screen|drugs\s+of\s+abuse|toxicology|cannab\w*|opiates?|amphetamines?|cocaine|ethanol|karyotype|genetic\w*|genotyp\w*|brca\d?)\b/i

/** Specimens that are not blood. Rows under them are not matched to the catalogue. */
const NON_BLOOD = /\b(urine|urinary|faec\w*|fec\w*|stool|swab|saliva|sputum|csf|semen|seminal|hair|nail)\b/i

interface RowParse {
  name: string
  values: ValueGroup[]
  unit?: string
  range?: BiomarkerRange
  flag?: RowFlag
  leftover: string[]
}

/**
 * Powers of ten that lost their superscript (`x10 9/L`) and units glued to a
 * closing bracket are put back as single, separate tokens. Only text after
 * the first value can change, so value positions stay those of the page.
 */
function prepare(line: string): string {
  return line
    .replace(/([x×])\s?10\s?\^?\s?(\d{1,2})\s?\/\s?(u?l)\b/gi, 'x10^$2/$3')
    .replace(/\b(mL\/min\/1\.73)\s+(m\^?2|m²)/i, '$1$2')
    .replace(/\)(?=[^\s).,;:\]])/g, ') ')
}

/**
 * Read the part of a row after its first value: more value columns, the
 * reference interval, the unit and a flag, in whatever order they come.
 *
 * @param columns value columns the table is known to have; a bound such as
 *   `< 5` is a value until that many have been read, and a range after
 */
function readTail(tokens: readonly Token[], from: number, numerals: Numerals, row: RowParse, columns: number): void {
  let j = from
  while (j < tokens.length) {
    const token = tokens[j] as Token
    const next = tokens[j + 1]
    const after = tokens[j + 2]
    const moreValues = !row.unit && !row.range && row.values.length < columns

    // Bracketed group: a range, a unit, a flag or an aside.
    if (/^[([]/.test(token.text)) {
      let k = j
      let text = token.text
      while (!/[)\]]$/.test(text) && k + 1 < tokens.length && k - j < 6) {
        k += 1
        text += ` ${(tokens[k] as Token).text}`
      }
      if (/[)\]]$/.test(text)) {
        const inner = text.slice(1, -1).trim()
        const range = readRange(inner)
        const flag = readFlag(inner)
        if (range && !row.range) row.range = range
        else if (isUnit(inner) && !row.unit) row.unit = inner
        else if (flag) row.flag ??= flag
        else if (!/^(?:calc\.?|calculated|fasting|est\.?|estimated|[a-z]{1,4}\d?)$/i.test(inner)) row.leftover.push(text)
        j = k + 1
        continue
      }
    }

    // "> OR = 60", "< OR = 5.0"
    if (/^[<>]$/.test(token.text) && next && /^or$/i.test(next.text) && after && !row.range) {
      const split = after.text === '=' && tokens[j + 3]
      const bound = split ? (tokens[j + 3] as Token).text : after.text.replace(/^=/, '')
      const range = readRange(`${token.text}${bound}`)
      if (range) {
        row.range = range
        j += split ? 4 : 3
        continue
      }
    }

    // "3.5 - 5.0", "3.5 to 5.0"
    if (next && after && /^(?:-|–|—|to)$/i.test(next.text) && !row.range) {
      const range = readRange(`${token.text}-${after.text}`)
      if (range) {
        row.range = range
        j += 3
        continue
      }
    }

    // "3.5-5.0"
    if (/\d[-–—]\d/.test(token.text) && !row.range) {
      const range = readRange(token.text)
      if (range) {
        row.range = range
        j += 1
        continue
      }
    }

    // Another value column of a cumulative report.
    if (!row.unit && !row.range) {
      const flag = readFlag(token.text)
      const group =
        (moreValues || !/^[<>≤≥]/.test(token.text) ? readValueGroup(tokens, j, numerals) : undefined) ??
        (flag && moreValues && token.gap >= 2 ? readValueGroup(tokens, j + 1, numerals) : undefined)
      if (group) {
        if (flag && !group.flag) group.flag = flag
        row.values.push(group)
        j = group.next
        continue
      }
    }

    // "<5.0", "< 5.0", ">=60", "up to 5.0", "under 5"
    if (!row.range) {
      const glued = /^[<>≤≥]/.test(token.text) ? readRange(token.text) : undefined
      if (glued) {
        row.range = glued
        j += 1
        continue
      }
      if (next) {
        const two = readComparator(token.text) ? readRange(`${token.text}${next.text}`) : undefined
        if (two) {
          row.range = two
          j += 2
          continue
        }
        if (after && /^(?:up|less|greater|more|at)$/i.test(token.text) && /^(?:to|than|least)$/i.test(next.text)) {
          const worded = readRange(`${token.text} ${next.text} ${after.text}`)
          if (worded) {
            row.range = worded
            j += 3
            continue
          }
        }
        if (/^(?:under|over|below|above|alle|yli)$/i.test(token.text)) {
          const worded = readRange(`${token.text} ${next.text}`)
          if (worded) {
            row.range = worded
            j += 2
            continue
          }
        }
      }
    }

    const flag = readFlag(token.text)
    if (flag) {
      row.flag ??= flag
      j += 1
      continue
    }
    if (isUnit(token.text) && !row.unit) {
      row.unit = token.text
      j += 1
      continue
    }
    if (IGNORABLE.test(token.text)) {
      j += 1
      continue
    }
    row.leftover.push(token.text)
    j += 1
  }
}

function isTestName(name: string): boolean {
  if (name.length < 1 || name.length > 64) return false
  if (!/[a-z]/i.test(name)) return false
  if (META_NAME.test(name)) return false
  const words = name.split(/\s+/).length
  if (words > 7) return false
  // A sentence, not a name.
  if (words > 4 && /[.!?;]\s+[A-Za-z]/.test(name)) return false
  return true
}

/**
 * Read a line as a result row. `undefined` when it does not have the shape of
 * one: a name, then a value where a column would start.
 *
 * @param requireGap the page is laid out in columns, so a value must be
 *   separated from the name by more than one space
 */
function parseResultLine(line: string, numerals: Numerals, requireGap: boolean, columns = 1): RowParse | undefined {
  const prepared = prepare(line)
  const tokens = tokenize(prepared)
  if (tokens.length < 2) return undefined
  const layout = requireGap || tokens.some((t, i) => i > 0 && t.gap >= 2)

  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i] as Token
    // In a laid-out line a value starts a column; in running text any number may.
    if (layout && token.gap < 2) continue
    const flag = readFlag(token.text)
    const direct = readValueGroup(tokens, i, numerals)
    const group = direct ?? (flag && (layout || /^[*#^]+$/.test(token.text)) ? readValueGroup(tokens, i + 1, numerals) : undefined)
    if (!group) continue

    const name = cleanTestName(prepared.slice(0, token.start))
    if (!isTestName(name)) return undefined

    const row: RowParse = { name, values: [group], leftover: [] }
    if (!direct && flag) row.flag = flag
    readTail(tokens, group.next, numerals, row, Math.max(1, columns))
    return row
  }
  return undefined
}

function titleCase(text: string): string {
  if (text !== text.toUpperCase()) return text
  return text.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase())
}

interface DateColumn {
  day: Day
  start: number
  end: number
}

interface Span {
  start: number
  end: number
}

interface Transposed {
  /** Columns that name a test, with where they sit. */
  analytes: (Span & { name: string; unit?: string })[]
  /** Where the "Collection type" column sits, if there is one. */
  typeColumn?: Span
  rows: number
}

interface LegendRange {
  label: string
  range: BiomarkerRange
  unit?: string
}

/** A row as it is collected, before days and matches are settled. */
interface Draft {
  kind: 'quantitative' | 'qualitative'
  name: string
  value?: number
  comparator?: '<' | '>'
  unit?: string
  refLow?: number
  refHigh?: number
  flag?: RowFlag
  text?: string
  day?: Day
  section?: string
  panel?: string
  /** The specimen word, when the row sits under a specimen that is not blood. */
  nonBlood?: string
  /** Collection type of a row of a table on its side ("Fasting"), to pick a range from a legend. */
  collectionType?: string
  /** The day printed in the page header, to tell current from earlier columns. */
  pageDay?: Day
  /** An earlier column that carries no date. */
  undated?: boolean
  page: number
  line: number
}

type DraftInput = Omit<Draft, 'page' | 'nonBlood' | 'section' | 'panel' | 'pageDay'>

function overlaps(a: Span, b: Span, slack = 3): boolean {
  return a.start < b.end + slack && a.end > b.start - slack
}

function toPages(input: string | readonly string[] | readonly ReportPage[]): ReportPage[] {
  if (typeof input === 'string') return input.split('\f').map((page) => ({ lines: page.split(/\r?\n/) }))
  if (input.length === 0) return []
  if (typeof input[0] === 'string') return [{ lines: input as readonly string[] }]
  return input as ReportPage[]
}

/**
 * Parse a pathology report.
 *
 * @param input the report as text (pages separated by form feeds), as lines,
 *   or as pages of lines
 */
export function parseLabReport(input: string | readonly string[] | readonly ReportPage[], options: ParseOptions = {}): ParsedLabReport {
  const pages = toPages(input).map((page) => ({ lines: page.lines.map((line) => line.replace(/[\t ]/g, ' ').replace(/\s+$/, '')) }))
  const today = options.today ?? toDay()
  const match = options.match ?? matchMarker
  const all = pages.flatMap((page) => page.lines)
  const dateOrder = detectDateOrder(all, options.dateOrder ?? 'dmy')
  const numerals: Numerals = { decimalComma: detectDecimalComma(all) }

  const drafts: Draft[] = []
  let lab: string | undefined
  let fasting: boolean | undefined
  let pageDay: Day | undefined

  pages.forEach((page, pageIndex) => {
    let section: string | undefined
    let panel: string | undefined
    let specimen: string | undefined
    let columns: DateColumn[] = []
    let inTable = false
    let notes = false
    let legendMode = false
    let transposed: Transposed | undefined
    let siteHeader: { analyte: string; age: number } | undefined
    const legend: LegendRange[] = []
    const pageDrafts: Draft[] = []
    // A page set out in columns: a value never follows its name after a single space.
    const laidOut = page.lines.filter((line) => /\S {2,}\S/.test(line)).length >= 3

    const push = (draft: DraftInput): void => {
      const row: Draft = { ...draft, page: pageIndex + 1 }
      const other = NON_BLOOD.exec(`${specimen ?? ''} ${section ?? ''}`)
      if (other) row.nonBlood = (other[1] as string).toLowerCase()
      if (section) row.section = section
      if (panel) row.panel = panel
      pageDrafts.push(row)
    }

    page.lines.forEach((line, lineIndex) => {
      if (line.trim() === '') {
        notes = false
        legendMode = false
        if (siteHeader) siteHeader.age += 1
        return
      }
      if (RULE.test(line)) {
        inTable = true
        notes = false
        return
      }
      const dates = findDates(line, dateOrder, today)
      const cells = segments(line)
      const first = cells[0] as Segment

      const specimenTag = /\bspecimen\s*:\s*([A-Za-z][A-Za-z /-]*)/i.exec(line)
      if (specimenTag) specimen = (specimenTag[1] as string).trim()

      // ── Header details ──
      const labLine = /^\s*(?:performing\s+)?laborator(?:y|ies)\s*:\s*(.+?)\s*$/i.exec(line)
      if (labLine) {
        lab ??= titleCase((labLine[1] as string).split(/\s{2,}/)[0] as string)
        return
      }
      const testLine = /^\s*name\s+of\s+test\s*:\s*(.+?)\s*$/i.exec(line)
      if (testLine) {
        panel = testLine[1] as string
        return
      }
      const collected = /(?:^|[^a-z])(?:date\s+)?(?:collected|collection(?:\s+date)?|date\s+of\s+collection|sample\s+(?:date|taken)|drawn|näytteenotto\w*|provtagning\w*|entnahme\w*|abnahme\w*)(?![a-z])\s*(?:on|date)?\s*:?/i.exec(line)
      if (collected && dates.length > 0) {
        const after = dates.find((d) => d.start >= collected.index + collected[0].length - 1)
        if (after) pageDay = after.day
        return
      }
      if (FOOTER.test(line)) return

      // ── Cumulative columns: "Date:  03/08/24  12/02/25" ──
      if (/^\s*date\s*:/i.test(line)) {
        if (dates.length > 0) {
          columns = dates.map((d) => ({ day: d.day, start: d.start, end: d.end }))
          inTable = true
          transposed = undefined
        }
        return
      }
      if (/^\s*(?:(?:coll\.?|collection)\s*)?time\s*:/i.test(line) || /^\s*(?:lab\.?\s*(?:number|no\.?|#)|request|req\.?\s*no\.?)\s*:/i.test(line)) return

      // ── A table on its side: "Date  Time  Lab#  Glucose" ──
      if (/^date$/i.test(first.text) && cells.length >= 2 && dates.length === 0) {
        const above = lineIndex > 0 ? segments(page.lines[lineIndex - 1] ?? '') : []
        const lone = above.length === 1 ? above[0] : undefined
        const analytes = cells
          .slice(1)
          .filter((cell) => !COLUMN_META.test(cell.text))
          // A header may run over two lines: "25-hydroxy" above "Vitamin D".
          .map((cell) => ({ name: cleanTestName(lone && overlaps(lone, cell, 4) ? `${lone.text} ${cell.text}` : cell.text), start: cell.start, end: cell.end }))
        const typeCell = cells.find((cell) => /^(?:collection\s+)?type$/i.test(cell.text))
        if (analytes.length > 0) {
          transposed = { analytes, rows: 0 }
          if (typeCell) transposed.typeColumn = { start: typeCell.start, end: typeCell.end }
          columns = []
          inTable = true
          return
        }
      }
      if (transposed) {
        const table = transposed
        // Units under the header: "(mmol/L)".
        if (table.rows === 0 && dates.length === 0 && cells.every((cell) => /^\(.+\)$/.test(cell.text))) {
          for (const cell of cells) {
            const target = table.analytes.find((a) => overlaps(cell, a, 4)) ?? (table.analytes.length === 1 ? table.analytes[0] : undefined)
            if (target && isUnit(cell.text.slice(1, -1))) target.unit = cell.text.slice(1, -1)
          }
          return
        }
        const rowDate = dates[0]
        if (rowDate && rowDate.start <= first.start + 1) {
          const tokens = tokenize(prepare(line))
          const typeColumn = table.typeColumn
          const typeText = typeColumn ? cells.find((cell) => overlaps(cell, typeColumn))?.text : undefined
          for (const analyte of table.analytes) {
            // The number under the test's column; identifiers and clock times are not values.
            let best: { index: number; group: ValueGroup; distance: number } | undefined
            for (let i = 1; i < tokens.length; i++) {
              const token = tokens[i] as Token
              if (token.start < rowDate.end || /^\d{5,}$/.test(token.text) || token.text.includes(':')) continue
              const group = readValueGroup(tokens, i, numerals)
              if (!group) continue
              const distance = group.start > analyte.end ? group.start - analyte.end : group.end < analyte.start ? analyte.start - group.end : 0
              if (!best || distance < best.distance) best = { index: i, group, distance }
            }
            if (!best || (table.analytes.length > 1 && best.distance > 6)) continue
            const row: RowParse = { name: analyte.name, values: [best.group], leftover: [] }
            const before = tokens[best.index - 1]
            if (before && /^(?:[*#^]+|[HL]{1,2})$/.test(before.text)) {
              const flag = readFlag(before.text)
              if (flag) row.flag = flag
            }
            if (table.analytes.length === 1) readTail(tokens, best.group.next, numerals, row, 1)
            const draft: DraftInput = { kind: 'quantitative', name: analyte.name, value: best.group.value, day: rowDate.day, line: lineIndex + 1 }
            if (best.group.comparator) draft.comparator = best.group.comparator
            const unit = row.unit ?? analyte.unit
            if (unit) draft.unit = tidyUnit(unit)
            if (row.range?.low !== undefined) draft.refLow = row.range.low
            if (row.range?.high !== undefined) draft.refHigh = row.range.high
            if (row.flag) draft.flag = row.flag
            if (typeText) draft.collectionType = typeText
            push(draft)
          }
          if (typeText && /^fasting$/i.test(typeText)) fasting = true
          table.rows += 1
          return
        }
        if (table.rows > 0) transposed = undefined
      }

      // ── Comments and legends ──
      if (COMMENT_LINE.test(line)) {
        notes = true
        legendMode = false
        return
      }
      if (NOTE_START.test(line) || (LEGEND_TITLE.test(line) && !COLUMN_HEADER.test(line))) {
        notes = true
        legendMode = /range|interval|target/i.test(line)
        return
      }
      if (notes) {
        // "Fasting   3.4 - 5.6  mmol/L": a range by collection type.
        const entry = legendMode ? /^\s*(.+?)\s{2,}(\d+(?:[.,]\d+)?)\s*(?:-|–|to)\s*(\d+(?:[.,]\d+)?)\s*(\S+)?\s*$/.exec(line) : undefined
        if (entry) {
          const low = readNumber(entry[2] as string, numerals)
          const high = readNumber(entry[3] as string, numerals)
          if (low !== undefined && high !== undefined) {
            const item: LegendRange = { label: (entry[1] as string).trim(), range: { low, high } }
            if (entry[4] && isUnit(entry[4])) item.unit = entry[4]
            legend.push(item)
          }
        }
        return
      }

      // ── Result rows ──
      const result = parseResultLine(line, numerals, laidOut, columns.length)
      if (result) {
        const matched = match(result.name) !== undefined
        const words = result.name.split(/\s+/).length
        const accepted =
          result.leftover.length <= 3 &&
          (result.unit !== undefined || result.range !== undefined || ((inTable || matched) && result.leftover.length === 0)) &&
          // A bare number after a long phrase is prose unless a table says otherwise.
          (inTable || matched || result.unit !== undefined || words <= 4)
        if (accepted) {
          const paired = result.values.length === columns.length
          result.values.forEach((group, index) => {
            const draft: DraftInput = { kind: 'quantitative', name: result.name, value: group.value, line: lineIndex + 1 }
            if (group.comparator) draft.comparator = group.comparator
            if (result.unit) draft.unit = tidyUnit(result.unit)
            if (result.range?.low !== undefined) draft.refLow = result.range.low
            if (result.range?.high !== undefined) draft.refHigh = result.range.high
            const flag = group.flag ?? (index === result.values.length - 1 ? result.flag : undefined)
            if (flag) draft.flag = flag
            if (columns.length > 0) {
              const column = paired ? columns[index] : columns.reduce((best, c) => (Math.abs(c.end - group.end) < Math.abs(best.end - group.end) ? c : best))
              if (column) draft.day = column.day
            } else if (index < result.values.length - 1) {
              // Several columns and no dates: the last one is the current result.
              draft.undated = true
            }
            push(draft)
          })
          return
        }
      }

      // ── Results reported as words ──
      const last = cells[cells.length - 1] as Segment
      const colon = cells.length === 1 ? /^\s*(.{2,60}?)\s*:\s*(.+?)\s*$/.exec(line) : undefined
      const suffix = cells.length === 1 ? /^\s*(.{2,48}?)\s+((?:not\s+)?detected|negative|positive|non[\s-]?reactive|reactive)\.?\s*$/i.exec(line) : undefined
      const qualitative =
        cells.length >= 2 && QUALITATIVE.test(last.text)
          ? { name: line.slice(0, last.start), text: last.text }
          : colon && QUALITATIVE.test(colon[2] as string)
            ? { name: colon[1] as string, text: colon[2] as string }
            : suffix && !laidOut && (suffix[1] as string).split(/\s+/).length <= 6
              ? { name: suffix[1] as string, text: suffix[2] as string }
              : undefined
      if (qualitative) {
        const name = cleanTestName(qualitative.name)
        const text = qualitative.text.replace(/\.$/, '')
        if (siteHeader && siteHeader.age <= 2 && cells.length === 2) {
          // "Collection site / organism" over "Urine / Not detected".
          push({ kind: 'qualitative', name: `${siteHeader.analyte} (${name.toLowerCase()})`, text, line: lineIndex + 1 })
          siteHeader = undefined
          return
        }
        if (isTestName(name) && !STOP_WORD.test(name) && name.split(/\s+/).length <= 8) {
          if (/^fasting(?:\s+status)?$/i.test(name)) {
            if (/^(?:fasting|yes)$/i.test(text)) fasting = true
            else if (/^(?:non|no)/i.test(text)) fasting = false
            return
          }
          push({ kind: 'qualitative', name, text, line: lineIndex + 1 })
          return
        }
      }

      // ── "Collection site   <organism>" above a result ──
      if (cells.length === 2 && /^(?:collection\s+site|site|source|specimen|sample)$/i.test(first.text)) {
        siteHeader = { analyte: cleanTestName((cells[1] as Segment).text), age: 0 }
        return
      }

      // ── Headings: a line in capitals with nothing after it ──
      const heading = first.text.replace(/\s*\bspecimen\s*:.*$/i, '').trim()
      const letters = heading.replace(/[^A-Za-z]/g, '')
      const words = heading.split(/\s+/)
      // Capitals, a few words, no punctuation and no bare numbers (an address line is not a heading).
      if (cells.length <= 2 && letters.length >= 3 && heading === heading.toUpperCase() && words.length <= 8 && !/[.!?,]/.test(heading) && !words.some((word) => /^\d+$/.test(word))) {
        if (/\b(?:interpretation|comment|note)s?\b/i.test(heading)) {
          notes = true
          return
        }
        section = titleCase(heading)
        columns = []
        inTable = false
        transposed = undefined
      }
    })

    // A range from a legend, for rows of a table on its side that printed none.
    for (const draft of pageDrafts) {
      if (draft.kind !== 'quantitative' || draft.refLow !== undefined || draft.refHigh !== undefined || !draft.collectionType) continue
      const wanted = draft.collectionType.toLowerCase()
      const entry = legend.find((item) => item.label.toLowerCase() === wanted)
      if (!entry || (entry.unit && draft.unit && tidyUnit(entry.unit) !== draft.unit)) continue
      if (entry.range.low !== undefined) draft.refLow = entry.range.low
      if (entry.range.high !== undefined) draft.refHigh = entry.range.high
    }
    for (const draft of pageDrafts) {
      if (pageDay) draft.pageDay = pageDay
      drafts.push(draft)
    }
  })

  // ── Settle days, matches and duplicates ──
  const rows: ParsedRow[] = drafts.map((draft, index) => {
    const day = draft.undated ? undefined : (draft.day ?? draft.pageDay)
    const sensitive = SENSITIVE.test(`${draft.name} ${draft.section ?? ''} ${draft.panel ?? ''}`)
    const def = draft.kind === 'quantitative' && !draft.nonBlood && !sensitive ? match(draft.name) : undefined
    const row: ParsedRow = {
      id: `${draft.page}-${draft.line}-${index}`,
      kind: draft.kind,
      name: draft.nonBlood && !NON_BLOOD.test(draft.name) ? `${draft.name} (${draft.nonBlood})` : draft.name,
      sensitive,
      historical: draft.undated === true || (day !== undefined && draft.pageDay !== undefined && day < draft.pageDay),
      duplicate: false,
      page: draft.page,
      line: draft.line,
    }
    if (def) row.markerId = def.id
    if (draft.value !== undefined) row.value = draft.value
    if (draft.comparator) row.comparator = draft.comparator
    if (draft.unit) row.unit = draft.unit
    if (draft.refLow !== undefined) row.refLow = draft.refLow
    if (draft.refHigh !== undefined) row.refHigh = draft.refHigh
    if (draft.flag) row.flag = draft.flag
    if (draft.text !== undefined) row.text = draft.text
    if (day) row.day = day
    if (draft.section) row.section = draft.section
    return row
  })

  const seen = new Map<string, ParsedRow>()
  for (const row of rows) {
    const key = `${row.kind}|${row.markerId ?? row.name.toLowerCase()}|${row.day ?? ''}|${row.comparator ?? ''}${row.value ?? row.text ?? ''}|${row.unit ?? ''}`
    const earlier = seen.get(key)
    if (!earlier) {
      seen.set(key, row)
      continue
    }
    // Keep the copy that belongs to its page's own collection.
    if (earlier.historical && !row.historical) {
      earlier.duplicate = true
      seen.set(key, row)
    } else {
      row.duplicate = true
    }
  }

  const days = rows.filter((row) => row.day && !row.historical).map((row) => row.day as Day)
  const day = days.length > 0 ? days.reduce((a, b) => (a > b ? a : b)) : pageDay
  const out: ParsedLabReport = { rows, dateOrder, pages: pages.length }
  if (lab) out.lab = lab
  if (day) out.day = day
  if (fasting !== undefined) out.fasting = fasting
  return out
}
