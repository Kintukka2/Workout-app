/**
 * Reads the text of a DEXA body-composition report.
 *
 * Two layouts are understood, alone or bound into one file:
 *
 * - the scanner's own printout (GE Lunar "enCORE" pages): a client header, a
 *   regional table in grams, visceral fat, android and gynoid fat, resting
 *   metabolic rate, the skeletal muscle index and bone density tables;
 * - a clinic's cover pages that restate the headline figures in a sentence
 *   each (`Total Fat Mass 16.28kg`).
 *
 * The scanner's tables win where both give a value, because cover pages are
 * typed by hand; a cover figure that disagrees with the table is reported as
 * an issue. Everything is best effort: a report that has only some of this
 * still parses, and `missing` lists the headline figures that were not found.
 *
 * Conventions: lean mass is lean soft tissue, as DEXA reports it, with bone
 * mineral kept apart in `dexa.boneMineralContentKg`. Body weight is the total
 * mass the scan measured, so fat, lean and bone add up to it.
 */
import { dayAt } from '@/domain/dates'
import type { BodySegment, Day, DexaRegion } from '@/data/types'
import type { BoneRegion } from '../scan/model'
import { createCollector, finish, NUMBER, toNumber, type Collector, type ParsedScan } from './cells'

/** True when the text is a DEXA body-composition report. */
export function isDexaReport(text: string): boolean {
  const signals = [/DEXA/i, /Lunar|Hologic|enCORE/i, /\bBMC\b|Bone Mineral/i, /Android/i, /Gynoid/i, /Adipose/i]
  return signals.filter((signal) => signal.test(text)).length >= 2
}

/** The headline figures. A report without one of these has it listed as missing. */
export const DEXA_FIELDS: readonly string[] = [
  'day',
  'heightCm',
  'weightKg',
  'bodyFatPct',
  'fatMassKg',
  'leanBodyMassKg',
  'visceralFatAreaCm2',
  'dexa.androidFatPct',
  'dexa.gynoidFatPct',
  'dexa.agRatio',
  'dexa.rsmi',
]

const SEGMENTS: readonly BodySegment[] = ['leftArm', 'rightArm', 'torso', 'leftLeg', 'rightLeg']

/** What a full scanner printout adds to the headline figures. */
export const DEXA_DETAIL_FIELDS: readonly string[] = [
  'bmi',
  'visceralFatKg',
  'report.visceralFatVolumeCm3',
  'bmrKcal',
  'report.ageYears',
  'report.sex',
  'dexa.boneMineralContentKg',
  'dexa.boneDensityGCm2',
  'dexa.tScore',
  'dexa.zScore',
  'dexa.regions',
  ...SEGMENTS.map((segment) => `segmentalLeanKg.${segment}`),
  ...SEGMENTS.map((segment) => `segmentalFatKg.${segment}`),
]

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function toDay(year: number, month: number, dayOfMonth: number): Day | undefined {
  const date = new Date(year, month - 1, dayOfMonth)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== dayOfMonth) return undefined
  return `${year}-${String(month).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')}`
}

/** `18/06/2025` read day first, the convention of the reports this reads. */
function slashDate(text: string | undefined, order: 'dmy' | 'mdy' = 'dmy'): Day | undefined {
  const match = text && /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text)
  if (!match) return undefined
  const [a, b, year] = [Number(match[1]), Number(match[2]), Number(match[3])]
  return order === 'dmy' ? toDay(year, b, a) : toDay(year, a, b)
}

/** `Wednesday 18th June 2025`, with or without the weekday and the ordinal. */
function writtenDate(text: string): Day | undefined {
  for (const match of text.matchAll(/(\d{1,2})\s*(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})/g)) {
    const month = MONTHS.indexOf(match[2].slice(0, 3).toLowerCase())
    if (month < 0) continue
    const day = toDay(Number(match[3]), month + 1, Number(match[1]))
    if (day) return day
  }
  return undefined
}

function wholeYearsBetween(from: Day, to: Day): number {
  const years = Number(to.slice(0, 4)) - Number(from.slice(0, 4))
  return to.slice(5) < from.slice(5) ? years - 1 : years
}

/** The first capture of a pattern, as a number. */
function grab(text: string, pattern: RegExp): number | undefined {
  return toNumber(pattern.exec(text)?.[1])
}

interface Row {
  name: string
  values: number[]
}

/** A table row: a name, then numbers only. */
function toRow(line: string): Row | undefined {
  const cells = line.trim().split(/\s{2,}/)
  if (cells.length < 2 || !/^[A-Za-z]/.test(cells[0])) return undefined
  const values = cells.slice(1).map((cell) => toNumber(cell))
  if (values.some((value) => value === undefined)) return undefined
  return { name: cells[0], values: values as number[] }
}

interface Tables {
  /** Regions in report order, without the difference rows. */
  regions: DexaRegion[]
}

const REGION_NAMES: [RegExp, string][] = [
  [/^arms( total)?$/i, 'Arms'],
  [/^arm right$/i, 'Arm Right'],
  [/^arm left$/i, 'Arm Left'],
  [/^legs( total)?$/i, 'Legs'],
  [/^leg right$/i, 'Leg Right'],
  [/^leg left$/i, 'Leg Left'],
  [/^trunk$/i, 'Trunk'],
  [/^trunk right$/i, 'Trunk Right'],
  [/^trunk left$/i, 'Trunk Left'],
  [/^android$/i, 'Android'],
  [/^gynoid$/i, 'Gynoid'],
  [/^total$/i, 'Total'],
  [/^total right$/i, 'Total Right'],
  [/^total left$/i, 'Total Left'],
]

function regionName(name: string): string | undefined {
  return REGION_NAMES.find(([pattern]) => pattern.test(name.trim()))?.[1]
}

const kg = (grams: number) => Math.round(grams) / 1000

/**
 * The regional tables. The full table has seven columns (tissue %fat, region
 * %fat, tissue g, fat g, lean g, BMC g, total kg); the short "segmental
 * analysis" has five (%fat, total kg, fat g, lean g, BMC g) and names the
 * sides of a limb only as "Right" and "Left" under its total.
 */
function readTables(lines: readonly string[]): Tables {
  const full: DexaRegion[] = []
  const short: DexaRegion[] = []
  let mode: 'full' | 'short' | undefined
  let limb = ''
  for (const line of lines) {
    if (/BODY COMPOSITION:\s*Total Body/i.test(line)) mode = 'full'
    else if (/^\s*Segmental Analysis\b/i.test(line)) mode = 'short'
    else if (/Fat Mass Ratios|BMC\s*=|World Health|Page:\s*\d/i.test(line)) mode = undefined
    if (!mode) continue
    const row = toRow(line)
    if (!row) continue
    if (mode === 'full' && row.values.length === 7) {
      const name = regionName(row.name)
      if (!name) continue
      const [fatPct, , , fat, lean, bmc, total] = row.values
      full.push({ region: name, fatPct, totalMassKg: total, fatMassKg: kg(fat), leanMassKg: kg(lean), bmcKg: kg(bmc) })
    } else if (mode === 'short' && row.values.length === 5) {
      const total = /^(arm|leg)s total$/i.exec(row.name.trim())
      if (total) limb = total[1][0].toUpperCase() + total[1].slice(1).toLowerCase()
      const side = /^(right|left)$/i.exec(row.name.trim())
      const name = side && limb ? `${limb} ${side[1][0].toUpperCase()}${side[1].slice(1).toLowerCase()}` : regionName(row.name)
      if (!name) continue
      const [fatPct, totalKg, fat, lean, bmc] = row.values
      short.push({ region: name, fatPct, totalMassKg: totalKg, fatMassKg: kg(fat), leanMassKg: kg(lean), bmcKg: kg(bmc) })
    }
  }
  return { regions: full.length > 0 ? full : short }
}

const SEGMENT_REGIONS: Record<BodySegment, string> = {
  leftArm: 'Arm Left',
  rightArm: 'Arm Right',
  torso: 'Trunk',
  leftLeg: 'Leg Left',
  rightLeg: 'Leg Right',
}

/** The line after a heading, skipping the column titles of a small table. */
function lineAfter(lines: readonly string[], heading: RegExp, wanted: RegExp, reach = 4): string | undefined {
  const at = lines.findIndex((line) => heading.test(line))
  if (at < 0) return undefined
  return lines.slice(at, at + reach + 1).find((line) => wanted.test(line))
}

const fmt = (value: number, decimals = 2): string => String(Math.round(value * 10 ** decimals) / 10 ** decimals)

/** Compare a hand-typed cover figure with the scanner's; report a real difference. */
function crossCheck(out: Collector, field: string, label: string, cover: number | undefined, table: number | undefined, tolerance: number, unit: string): void {
  if (cover === undefined || table === undefined) return
  if (Math.abs(cover - table) <= tolerance) return
  out.check(field, `The cover page gives ${label} as ${fmt(cover)} ${unit}; the scanner's table gives ${fmt(table)} ${unit}. The table was used.`)
}

/**
 * Parse the text of a DEXA report, as laid out by `layoutPages()` (or by
 * `pdftotext -layout`). Never throws.
 */
export function parseDexaReportText(text: string): ParsedScan {
  const clean = text
    .replace(/ /g, ' ')
    .replace(/²/g, '2')
    .replace(/³/g, '3')
  const lines = clean.split(/[\n\f]/).map((line) => line.replace(/\s+$/, ''))
  const out = createCollector({ source: 'dexa' })

  const device = /\b(Lunar (?:Prodigy(?: Advance| Pro| Primo)?|iDXA|DPX[\w-]*)|Hologic \w+)\b/.exec(clean)
  if (device) out.set('device', device[1])

  // ── When, and who ────────────────────────────────────────────────────────
  const headerAt = lines.findIndex((line) => /^\s*Client\b.*\bMeasured\b/i.test(line))
  const client = headerAt >= 0 ? lines.slice(headerAt + 1, headerAt + 4).find((line) => line.trim() !== '') : undefined
  const clientDates = client ? [...client.matchAll(/\d{1,2}\/\d{1,2}\/\d{4}/g)].map((match) => match[0]) : []
  const coverDay = writtenDate(lines.slice(0, headerAt >= 0 ? headerAt : 40).join('\n'))
  const born = /\bDOB:?\s*(\d{1,2}\/\d{1,2}\/\d{4})/i.exec(clean)?.[1] ?? (clientDates.length >= 2 ? clientDates[0] : undefined)
  const measured = clientDates.length >= 1 ? clientDates[clientDates.length - 1] : undefined

  // Slash dates are read day first unless the written date on the cover says otherwise.
  let order: 'dmy' | 'mdy' = 'dmy'
  if (coverDay && measured && slashDate(measured, 'dmy') !== coverDay && slashDate(measured, 'mdy') === coverDay) order = 'mdy'
  const scannerDay = slashDate(measured, order)
  const day = scannerDay ?? coverDay
  if (day) {
    out.set('day', day)
    out.set('ts', dayAt(day, 12))
    if (scannerDay && coverDay && scannerDay !== coverDay) {
      out.check('day', 'The cover page and the scanner page give different dates. The scanner date was used.')
    }
    const birth = slashDate(born, order)
    if (birth && birth < day) {
      const age = wholeYearsBetween(birth, day)
      if (age > 4 && age < 120) out.set('report.ageYears', age)
    }
  }
  const sex = /\b(male|female)\b/i.exec(client ?? '')
  if (sex) out.set('report.sex', sex[1].toLowerCase())

  const height = grab(client ?? '', /(\d{2,3}(?:\.\d+)?)\s*cm\b/i) ?? grab(clean, /Height:?\s*(\d{2,3}(?:\.\d+)?)\s*cm/i)
  out.set('heightCm', height)
  const scaleWeight = grab(client ?? '', new RegExp(String.raw`(${NUMBER})\s*kg\b`, 'i')) ?? grab(clean, new RegExp(String.raw`Weight:?\s*(${NUMBER})\s*kg`, 'i'))

  // ── Cover figures ────────────────────────────────────────────────────────
  const cover = {
    total: grab(clean, new RegExp(String.raw`Total Mass\s+(${NUMBER})\s*kg`, 'i')),
    fatPct: grab(clean, new RegExp(String.raw`Total Body Fat Percentage\s+(${NUMBER})\s*%`, 'i')),
    lean: grab(clean, new RegExp(String.raw`Total Lean Mass\s+(${NUMBER})\s*kg`, 'i')),
    fatFree: grab(clean, new RegExp(String.raw`Total Fat Free Mass\s+(${NUMBER})\s*kg`, 'i')),
    fat: grab(clean, new RegExp(String.raw`Total Fat Mass\s+(${NUMBER})\s*kg`, 'i')),
    vatArea: grab(clean, new RegExp(String.raw`Visceral Adipose Tissue(?:\s*\(VAT\))?\s+(${NUMBER})\s*cm\s*2`, 'i')),
    android: grab(clean, new RegExp(String.raw`Android Fat Mass\s*%?\s+(${NUMBER})\s*%`, 'i')),
    gynoid: grab(clean, new RegExp(String.raw`Gynoid Fat Mass\s*%?\s+(${NUMBER})\s*%`, 'i')),
    ratio: grab(clean, new RegExp(String.raw`Android\s*:\s*Gynoid Ratio\s+(${NUMBER})`, 'i')),
    rsmi: grab(clean, new RegExp(String.raw`Relative Skeletal Muscle Index\s*\(RSMI\)\s+(${NUMBER})\s*kg\/m`, 'i')),
    bmd: grab(clean, new RegExp(String.raw`Total Body BMD\s+(${NUMBER})\s*g\/cm`, 'i')),
    spineBmd: grab(clean, new RegExp(String.raw`Lumbar Spine BMD\s+(${NUMBER})\s*g\/cm`, 'i')),
    spineZ: toNumber(lineAfter(lines, /Lumbar Spine BMD/i, /Z-Score\s+-?\d/i, 2)?.match(new RegExp(String.raw`Z-Score\s+(${NUMBER})`, 'i'))?.[1]),
  }

  // ── Scanner tables ───────────────────────────────────────────────────────
  const { regions } = readTables(lines)
  const region = (name: string) => regions.find((row) => row.region === name)
  const total = region('Total')
  if (regions.length > 0) out.set('dexa.regions', regions)

  out.set('weightKg', total?.totalMassKg ?? cover.total ?? scaleWeight)
  out.set('bodyFatPct', total?.fatPct ?? cover.fatPct)
  out.set('fatMassKg', total?.fatMassKg ?? cover.fat)
  out.set('dexa.boneMineralContentKg', total?.bmcKg)
  if (total?.leanMassKg !== undefined) {
    out.set('leanBodyMassKg', total.leanMassKg)
  } else if (cover.lean !== undefined) {
    out.set('leanBodyMassKg', cover.lean)
  } else if (cover.fatFree !== undefined) {
    out.set('leanBodyMassKg', cover.fatFree)
    out.check('leanBodyMassKg', 'The report gives fat-free mass, which includes bone. Lean tissue is a few kilograms less.')
  }
  crossCheck(out, 'weightKg', 'total mass', cover.total, total?.totalMassKg, 0.06, 'kg')
  crossCheck(out, 'bodyFatPct', 'body fat', cover.fatPct, total?.fatPct, 0.06, '%')
  crossCheck(out, 'fatMassKg', 'fat mass', cover.fat, total?.fatMassKg, 0.006, 'kg')
  crossCheck(out, 'leanBodyMassKg', 'lean mass', cover.lean, total?.leanMassKg, 0.006, 'kg')
  if (total?.leanMassKg !== undefined && total.bmcKg !== undefined) {
    crossCheck(out, 'leanBodyMassKg', 'fat-free mass', cover.fatFree, total.leanMassKg + total.bmcKg, 0.006, 'kg')
  }

  for (const segment of SEGMENTS) {
    const row = region(SEGMENT_REGIONS[segment])
    out.set(`segmentalLeanKg.${segment}`, row?.leanMassKg)
    out.set(`segmentalFatKg.${segment}`, row?.fatMassKg)
  }

  out.set('bmi', grab(clean, new RegExp(String.raw`BMI\s*=\s*(${NUMBER})`, 'i')))

  // ── Visceral, android and gynoid fat ─────────────────────────────────────
  const vat = lineAfter(lines, /Estimated Visceral Adipose Tissue/i, /\d\s*cm\s*3/i)
  const vatArea = vat ? grab(vat, new RegExp(String.raw`(${NUMBER})\s*cm\s*2`, 'i')) : undefined
  if (vat) {
    out.set('report.visceralFatVolumeCm3', grab(vat, new RegExp(String.raw`(${NUMBER})\s*cm\s*3`, 'i')))
    const grams = grab(vat, new RegExp(String.raw`(${NUMBER})\s*g\b`, 'i'))
    if (grams !== undefined) out.set('visceralFatKg', kg(grams))
  }
  out.set('visceralFatAreaCm2', vatArea ?? cover.vatArea)
  crossCheck(out, 'visceralFatAreaCm2', 'visceral fat area', cover.vatArea, vatArea, 0.5, 'cm2')
  const healthy = new RegExp(String.raw`Healthy range\s*<\s*(${NUMBER})\s*cm\s*2`, 'i').exec(clean)
  if (healthy && out.found.has('visceralFatAreaCm2')) out.set('referenceRanges.visceralFatAreaCm2.high', toNumber(healthy[1]))

  const agAt = lines.findIndex((line) => /^\s*Android\s*:\s*Gynoid\s*$/i.test(line))
  const agBlock = agAt >= 0 ? lines.slice(agAt + 1, agAt + 6).join('\n') : ''
  const android = grab(agBlock, new RegExp(String.raw`^\s*Android\s+(${NUMBER})\s*$`, 'im'))
  const gynoid = grab(agBlock, new RegExp(String.raw`^\s*Gynoid\s+(${NUMBER})\s*$`, 'im'))
  const ratio = grab(agBlock, new RegExp(String.raw`A\/G Ratio\s+(${NUMBER})`, 'i'))
  out.set('dexa.androidFatPct', android ?? cover.android)
  out.set('dexa.gynoidFatPct', gynoid ?? cover.gynoid)
  out.set('dexa.agRatio', ratio ?? cover.ratio)
  crossCheck(out, 'dexa.androidFatPct', 'android fat', cover.android, android, 0.06, '%')
  crossCheck(out, 'dexa.gynoidFatPct', 'gynoid fat', cover.gynoid, gynoid, 0.06, '%')
  crossCheck(out, 'dexa.agRatio', 'the android to gynoid ratio', cover.ratio, ratio, 0.006, '')

  // ── Metabolic rate and muscle index ──────────────────────────────────────
  const rmr = lineAfter(lines, /Resting Metabolic Rate/i, /cal\/day/i, 2)
  if (rmr) out.set('bmrKcal', grab(rmr, new RegExp(String.raw`(${NUMBER})\s*k?cal\/day`, 'i')))
  const rsmiLine = lineAfter(lines, /^\s*Relative Skeletal Muscle Index \(RSMI\)\s*$/i, /^\s*-?\d[\d.]*\s*kg\/m/i, 2)
  const rsmi = rsmiLine ? grab(rsmiLine, new RegExp(String.raw`(${NUMBER})\s*kg\/m`, 'i')) : undefined
  out.set('dexa.rsmi', rsmi ?? cover.rsmi)
  crossCheck(out, 'dexa.rsmi', 'the skeletal muscle index', cover.rsmi, rsmi, 0.006, 'kg/m2')

  // ── Bone ─────────────────────────────────────────────────────────────────
  const score = String.raw`(-?\d+(?:\.\d+)?)`
  const bodyRow = new RegExp(String.raw`Total Body\s+Total\s+(?:\d{1,2}\/\d{1,2}\/\d{4}\s+)?(\d+\.\d+)\s+${score}\s+${score}`, 'i').exec(clean)
  let bmd = toNumber(bodyRow?.[1])
  let tScore = toNumber(bodyRow?.[2])
  let zScore = toNumber(bodyRow?.[3])

  // A densitometry table lists bone density by region, with scores on the total row only.
  const densityAt = lines.findIndex((line) => /Densitometry:/i.test(line))
  const boneRegions: BoneRegion[] = []
  if (densityAt >= 0) {
    for (const line of lines.slice(densityAt + 1, densityAt + 16)) {
      if (/Densitometry Trend/i.test(line)) break
      const match = /^\s*([A-Z][a-z]+)\s+(\d+\.\d+)\s+(-|-?\d+(?:\.\d+)?)\s+(-|-?\d+(?:\.\d+)?)\s*$/.exec(line)
      if (!match) continue
      const value = toNumber(match[2])
      if (value === undefined) continue
      boneRegions.push({ region: match[1], bmdGCm2: value })
      if (/^total$/i.test(match[1])) {
        bmd ??= value
        tScore ??= toNumber(match[3])
        zScore ??= toNumber(match[4])
      }
    }
  }
  if (boneRegions.length > 0) out.set('report.boneRegions', boneRegions)
  out.set('dexa.boneDensityGCm2', bmd ?? cover.bmd)
  out.set('dexa.tScore', tScore)
  out.set('dexa.zScore', zScore)
  crossCheck(out, 'dexa.boneDensityGCm2', 'total body bone density', cover.bmd, bmd, 0.0006, 'g/cm2')

  const spineRow = new RegExp(String.raw`AP Spine\s+L1-L4\s+(?:\d{1,2}\/\d{1,2}\/\d{4}\s+)?(\d+\.\d+)\s+${score}\s+${score}`, 'i').exec(clean)
  const spineBmd = toNumber(spineRow?.[1])
  out.set('report.spine.bmdGCm2', spineBmd ?? cover.spineBmd)
  out.set('report.spine.tScore', toNumber(spineRow?.[2]))
  out.set('report.spine.zScore', toNumber(spineRow?.[3]) ?? cover.spineZ)
  crossCheck(out, 'report.spine.bmdGCm2', 'lumbar spine bone density', cover.spineBmd, spineBmd, 0.0006, 'g/cm2')

  return finish('dexa', out, DEXA_FIELDS)
}
