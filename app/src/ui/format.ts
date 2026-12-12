/**
 * Formatting for every number, weight, duration and date the app shows.
 *
 * Storage is SI (kg, cm, m, kcal, ml, seconds, epoch ms, `YYYY-MM-DD` days).
 * Formatters take the stored value and an explicit display unit and convert at
 * the edge, so nothing here reads settings:
 *
 *   formatWeight(82.5, 'kg')        "82.5 kg"
 *   formatWeight(82.5, 'lb')        "181.9 lb"
 *   formatDuration(3909)            "1h 5m"
 *   formatDuration(95, 'clock')     "1:35"
 *   formatDate('2026-12-12')        "12 Dec"
 *   formatRelativeDay(ts)           "Yesterday"
 *
 * Output is deterministic (fixed English month names, fixed number grouping)
 * so screens look the same on every device and tests can assert on strings.
 * Missing values (`null`, `undefined`, `NaN`) format as an en dash.
 */
import { differenceInCalendarDays, format as formatWith, isSameMonth, isSameYear } from 'date-fns'

export type WeightUnit = 'kg' | 'lb'
export type LengthUnit = 'cm' | 'in'
export type DistanceUnit = 'km' | 'mi'
export type EnergyUnit = 'kcal' | 'kJ'
export type VolumeUnit = 'ml' | 'fl_oz'

/** What a missing value looks like. */
export const EMPTY = '–'
/** A real minus sign, not a hyphen. */
export const MINUS = '−'

const KG_PER_LB = 0.45359237
const CM_PER_IN = 2.54
const M_PER_MI = 1609.344
const KJ_PER_KCAL = 4.184
const ML_PER_FL_OZ = 29.5735295625

type Maybe<T> = T | null | undefined

function missing(value: Maybe<number>): value is null | undefined {
  return value == null || !Number.isFinite(value)
}

// ── Numbers ────────────────────────────────────────────────────────────────

export interface NumberOptions {
  /** Exact number of decimals. Overrides `maxDecimals` and `minDecimals`. */
  decimals?: number
  /** Upper bound; trailing zeros are dropped. Default 0. */
  maxDecimals?: number
  minDecimals?: number
  /** Show `+` on positive values. Negative values always carry a minus sign. */
  sign?: boolean
  /** Thousands separators. Default true. */
  group?: boolean
  /** Shown for a missing value. Default en dash. */
  fallback?: string
}

/** `1,284` · `82.5` · `+2.4` */
export function formatNumber(value: Maybe<number>, options: NumberOptions = {}): string {
  if (missing(value)) return options.fallback ?? EMPTY
  const max = options.decimals ?? options.maxDecimals ?? 0
  const min = options.decimals ?? Math.min(options.minDecimals ?? 0, max)
  // Round first so that -0.04 at one decimal reads "0", not "−0".
  const factor = 10 ** max
  const rounded = Math.round(value * factor) / factor
  const body = Math.abs(rounded).toLocaleString('en-US', {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
    useGrouping: options.group ?? true,
  })
  if (rounded < 0) return MINUS + body
  if (options.sign && rounded > 0) return '+' + body
  return body
}

/** `948` · `12.9K` · `4.2M`. Whole numbers below 10,000 stay in full. */
export function formatCompact(value: Maybe<number>, fallback = EMPTY): string {
  if (missing(value)) return fallback
  const abs = Math.abs(value)
  const sign = value < 0 ? MINUS : ''
  if (abs < 10_000) return formatNumber(value, { maxDecimals: abs < 100 ? 1 : 0 })
  const units: [number, string][] = [
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ]
  for (const [size, suffix] of units) {
    if (abs >= size) {
      const scaled = abs / size
      const text = scaled >= 100 ? Math.round(scaled).toString() : (Math.round(scaled * 10) / 10).toString()
      return sign + text + suffix
    }
  }
  return formatNumber(value)
}

/** `42%`. Takes 0 to 100. */
export function formatPercent(value: Maybe<number>, options: NumberOptions = {}): string {
  if (missing(value)) return options.fallback ?? EMPTY
  return formatNumber(value, options) + '%'
}

/** Signed change: `+2.4` · `−1` · `0`. */
export function formatDelta(value: Maybe<number>, options: Omit<NumberOptions, 'sign'> = {}): string {
  return formatNumber(value, { maxDecimals: 1, ...options, sign: true })
}

/** `3 sets` · `1 set`. Pass the plural when it is irregular. */
export function formatCount(count: Maybe<number>, singular: string, plural = singular + 's'): string {
  if (missing(count)) return EMPTY
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`
}

// ── Units ──────────────────────────────────────────────────────────────────

/** Short label for a unit: `kg`, `lb`, `fl oz`. */
export function unitLabel(unit: WeightUnit | LengthUnit | DistanceUnit | EnergyUnit | VolumeUnit): string {
  return unit === 'fl_oz' ? 'fl oz' : unit
}

export interface UnitOptions extends NumberOptions {
  /** Append the unit label. Default true. */
  unit?: boolean
}

function withUnit(text: string, label: string, options: UnitOptions): string {
  return options.unit === false || text === (options.fallback ?? EMPTY) ? text : `${text} ${label}`
}

/** Stored kilograms to the display unit. */
export function convertWeight(kg: number, unit: WeightUnit): number {
  return unit === 'lb' ? kg / KG_PER_LB : kg
}

/** A value typed in the display unit back to kilograms. */
export function weightToKg(value: number, unit: WeightUnit): number {
  return unit === 'lb' ? value * KG_PER_LB : value
}

/**
 * `82.5 kg` · `181.9 lb`. Kilograms keep up to two decimals (1.25 kg plates),
 * pounds one. Pass `{ unit: false }` for the bare number.
 */
export function formatWeight(kg: Maybe<number>, unit: WeightUnit, options: UnitOptions = {}): string {
  if (missing(kg)) return options.fallback ?? EMPTY
  const text = formatNumber(convertWeight(kg, unit), { maxDecimals: unit === 'kg' ? 2 : 1, ...options })
  return withUnit(text, unit, options)
}

/** Stored centimetres to the display unit. */
export function convertLength(cm: number, unit: LengthUnit): number {
  return unit === 'in' ? cm / CM_PER_IN : cm
}

export function lengthToCm(value: number, unit: LengthUnit): number {
  return unit === 'in' ? value * CM_PER_IN : value
}

/** Tape measurements: `94.5 cm` · `37.2 in`. */
export function formatLength(cm: Maybe<number>, unit: LengthUnit, options: UnitOptions = {}): string {
  if (missing(cm)) return options.fallback ?? EMPTY
  return withUnit(formatNumber(convertLength(cm, unit), { maxDecimals: 1, ...options }), unit, options)
}

/** Body height: `178 cm` · `5′10″`. */
export function formatHeight(cm: Maybe<number>, unit: LengthUnit, fallback = EMPTY): string {
  if (missing(cm)) return fallback
  if (unit === 'cm') return `${formatNumber(cm)} cm`
  const totalInches = Math.round(cm / CM_PER_IN)
  return `${Math.floor(totalInches / 12)}′${totalInches % 12}″`
}

/** Stored metres to kilometres or miles. */
export function convertDistance(metres: number, unit: DistanceUnit): number {
  return unit === 'mi' ? metres / M_PER_MI : metres / 1000
}

/** `5.24 km` · `3.26 mi`. */
export function formatDistance(metres: Maybe<number>, unit: DistanceUnit, options: UnitOptions = {}): string {
  if (missing(metres)) return options.fallback ?? EMPTY
  return withUnit(formatNumber(convertDistance(metres, unit), { maxDecimals: 2, ...options }), unit, options)
}

/** `2,340 kcal` · `9,791 kJ`. */
export function formatEnergy(kcal: Maybe<number>, unit: EnergyUnit = 'kcal', options: UnitOptions = {}): string {
  if (missing(kcal)) return options.fallback ?? EMPTY
  const value = unit === 'kJ' ? kcal * KJ_PER_KCAL : kcal
  return withUnit(formatNumber(value, options), unit, options)
}

/** `750 ml` · `2.5 L` · `25 fl oz`. Millilitres switch to litres from 1,000. */
export function formatVolume(ml: Maybe<number>, unit: VolumeUnit = 'ml', options: UnitOptions = {}): string {
  if (missing(ml)) return options.fallback ?? EMPTY
  if (unit === 'fl_oz') return withUnit(formatNumber(ml / ML_PER_FL_OZ, { maxDecimals: 1, ...options }), 'fl oz', options)
  if (Math.abs(ml) >= 1000) return withUnit(formatNumber(ml / 1000, { maxDecimals: 2, ...options }), 'L', options)
  return withUnit(formatNumber(ml, options), 'ml', options)
}

/** Macros and supplements: `142 g` · `0.5 g`. */
export function formatGrams(grams: Maybe<number>, options: UnitOptions = {}): string {
  if (missing(grams)) return options.fallback ?? EMPTY
  const max = Math.abs(grams) < 10 && !Number.isInteger(grams) ? 1 : 0
  return withUnit(formatNumber(grams, { maxDecimals: max, ...options }), 'g', options)
}

// ── Durations ──────────────────────────────────────────────────────────────

export type DurationStyle =
  /** `1h 5m` · `45m` · `30s`: the default for summaries. */
  | 'short'
  /** `1h 5m 9s` · `1m 30s`: never drops the seconds. */
  | 'full'
  /** `1:05:09` · `5:09`: timers. */
  | 'clock'
  /** `1 hr 5 min` · `45 min`: sentences. */
  | 'long'

/** Seconds to text. See `DurationStyle`. */
export function formatDuration(seconds: Maybe<number>, style: DurationStyle = 'short', fallback = EMPTY): string {
  if (missing(seconds)) return fallback
  const total = Math.max(0, Math.round(seconds))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => n.toString().padStart(2, '0')

  if (style === 'clock') return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`

  if (style === 'full') {
    if (h > 0) return `${h}h ${m}m ${s}s`
    if (m > 0) return s > 0 ? `${m}m ${s}s` : `${m}m`
    return `${s}s`
  }

  if (style === 'long') {
    if (h > 0) return m > 0 ? `${h} hr ${m} min` : `${h} hr`
    if (m > 0) return `${m} min`
    return `${s} sec`
  }

  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`
  if (m > 0) return `${m}m`
  return `${s}s`
}

/** Rest and interval timers: always `m:ss`, hours appear only when needed. */
export function formatTimer(seconds: Maybe<number>): string {
  return formatDuration(seconds, 'clock', '0:00')
}

// ── Dates ──────────────────────────────────────────────────────────────────

/** An instant (epoch ms), a local day (`YYYY-MM-DD`) or a Date. */
export type DateInput = number | string | Date

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

/** Read any accepted input as a local Date. A day string becomes local midnight. */
export function toDate(input: DateInput): Date {
  if (input instanceof Date) return input
  if (typeof input === 'number') return new Date(input)
  const match = DAY_PATTERN.exec(input)
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return new Date(input)
}

/** Local calendar day of an input, as `YYYY-MM-DD`. */
export function toDayString(input: DateInput): string {
  return formatWith(toDate(input), 'yyyy-MM-dd')
}

function valid(input: Maybe<DateInput>): input is DateInput {
  if (input == null || input === '') return false
  return !Number.isNaN(toDate(input).getTime())
}

export type DateStyle =
  /** `12 Dec` */
  | 'short'
  /** `12 Dec 2026` */
  | 'medium'
  /** `12 Dec`, with the year added only when it is not the current year. */
  | 'auto'
  /** `Sat 12 Dec` */
  | 'weekday'
  /** `Saturday 12 December` */
  | 'long'
  /** `December 2026` */
  | 'month'
  /** `Dec 26` */
  | 'monthShort'
  /** `12/12/26`: tight table columns. */
  | 'numeric'

const DATE_PATTERNS: Record<Exclude<DateStyle, 'auto'>, string> = {
  short: 'd MMM',
  medium: 'd MMM yyyy',
  weekday: 'EEE d MMM',
  long: 'EEEE d MMMM',
  month: 'MMMM yyyy',
  monthShort: 'MMM yy',
  numeric: 'd/M/yy',
}

/** A calendar date. See `DateStyle`. */
export function formatDate(input: Maybe<DateInput>, style: DateStyle = 'short', now: DateInput = Date.now()): string {
  if (!valid(input)) return EMPTY
  const date = toDate(input)
  if (style === 'auto') return formatWith(date, isSameYear(date, toDate(now)) ? 'd MMM' : 'd MMM yyyy')
  return formatWith(date, DATE_PATTERNS[style])
}

/** Time of day: `07:42`, or `7:42 am` with `hour12`. */
export function formatTime(input: Maybe<DateInput>, hour12 = false): string {
  if (!valid(input)) return EMPTY
  return formatWith(toDate(input), hour12 ? 'h:mm a' : 'HH:mm').toLowerCase()
}

/** `Sat 12 Dec · 07:42` */
export function formatDateTime(input: Maybe<DateInput>, hour12 = false): string {
  if (!valid(input)) return EMPTY
  return `${formatDate(input, 'weekday')} · ${formatTime(input, hour12)}`
}

/**
 * A day relative to today: `Today` · `Yesterday` · `Tomorrow` · `3d ago` ·
 * `in 3d`. Beyond a week it falls back to the date (`12 Dec`, with the year
 * when it differs).
 */
export function formatRelativeDay(input: Maybe<DateInput>, now: DateInput = Date.now()): string {
  if (!valid(input)) return EMPTY
  const diff = differenceInCalendarDays(toDate(input), toDate(now))
  if (diff === 0) return 'Today'
  if (diff === -1) return 'Yesterday'
  if (diff === 1) return 'Tomorrow'
  if (diff < 0 && diff >= -7) return `${-diff}d ago`
  if (diff > 0 && diff <= 7) return `in ${diff}d`
  return formatDate(input, 'auto', now)
}

/**
 * An instant relative to now: `Just now` · `5m ago` · `2h ago` · `Yesterday`
 * · `3d ago` · `2w ago`, then the date.
 */
export function formatRelativeTime(input: Maybe<DateInput>, now: DateInput = Date.now()): string {
  if (!valid(input)) return EMPTY
  const then = toDate(input)
  const current = toDate(now)
  const seconds = Math.round((current.getTime() - then.getTime()) / 1000)
  if (seconds < 0) return formatRelativeDay(input, now)
  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  const days = differenceInCalendarDays(current, then)
  if (days === 0) return `${Math.floor(seconds / 3600)}h ago`
  if (days === 1) return 'Yesterday'
  if (days < 14) return `${days}d ago`
  if (days < 60) return `${Math.floor(days / 7)}w ago`
  return formatDate(input, 'auto', now)
}

/** `6–12 Dec` · `28 Nov – 4 Dec` · `28 Dec 2025 – 3 Jan 2026` */
export function formatDayRange(from: Maybe<DateInput>, to: Maybe<DateInput>): string {
  if (!valid(from) || !valid(to)) return EMPTY
  const a = toDate(from)
  const b = toDate(to)
  if (!isSameYear(a, b)) return `${formatWith(a, 'd MMM yyyy')} – ${formatWith(b, 'd MMM yyyy')}`
  if (isSameMonth(a, b)) return `${formatWith(a, 'd')}–${formatWith(b, 'd MMM')}`
  return `${formatWith(a, 'd MMM')} – ${formatWith(b, 'd MMM')}`
}
