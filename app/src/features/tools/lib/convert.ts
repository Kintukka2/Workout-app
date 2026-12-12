/**
 * The unit converter's table: quantities, their units and the conversions
 * between them. Each unit converts to and from one base unit per quantity, so
 * any pair goes through the base. Constants are the exact definitions (the
 * international pound, inch and mile; the US fluid ounce and cup).
 */

export type QuantityId = 'weight' | 'length' | 'distance' | 'energy' | 'volume' | 'speed'

export interface UnitDef {
  id: string
  /** Short label beside a number: `kg`, `fl oz`, `min/km`. */
  label: string
  /** Name for lists and screen readers: `Kilograms`. */
  name: string
  toBase: (value: number) => number
  fromBase: (base: number) => number
  /** A pace or other derived unit that is shown as a result but not typed in. */
  outputOnly?: boolean
  /** How a value in this unit is written when plain decimals are not the convention (a pace as `5:30`). */
  format?: (value: number) => string
  /** A second reading of a value in this unit: `5 ft 10.9 in` for 5.91 ft. */
  detail?: (value: number) => string | undefined
}

export interface Quantity {
  id: QuantityId
  name: string
  units: readonly UnitDef[]
  /** The unit a new conversion starts from. */
  defaultUnit: string
  /** A sensible starting value in the default unit. */
  defaultValue: number
}

const linear = (id: string, label: string, name: string, perUnit: number, extra: Partial<UnitDef> = {}): UnitDef => ({
  id,
  label,
  name,
  toBase: (value) => value * perUnit,
  fromBase: (base) => base / perUnit,
  ...extra,
})

/** Trim a number to a readable precision: four significant figures or so, no trailing zeros. */
export function formatConverted(value: number): string {
  if (!Number.isFinite(value)) return '–'
  const abs = Math.abs(value)
  const decimals = abs >= 1000 ? 0 : abs >= 100 ? 1 : abs >= 10 ? 2 : abs >= 1 ? 3 : 4
  const rounded = Number(value.toFixed(decimals))
  const text = Math.abs(rounded).toLocaleString('en-US', { maximumFractionDigits: decimals })
  return rounded < 0 ? `−${text}` : text
}

/** Minutes as `m:ss`, for paces. */
export function formatPace(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '–'
  const totalSeconds = Math.round(minutes * 60)
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`
}

function feetAndInches(feet: number): string | undefined {
  if (!(feet > 0)) return undefined
  const totalInches = feet * 12
  const whole = Math.floor(totalInches / 12 + 1e-9)
  const inches = Math.round((totalInches - whole * 12) * 10) / 10
  return inches >= 12 ? `${whole + 1} ft 0 in` : `${whole} ft ${inches} in`
}

function stoneAndPounds(stone: number): string | undefined {
  if (!(stone > 0)) return undefined
  const totalPounds = stone * 14
  const whole = Math.floor(totalPounds / 14 + 1e-9)
  const pounds = Math.round((totalPounds - whole * 14) * 10) / 10
  return pounds >= 14 ? `${whole + 1} st 0 lb` : `${whole} st ${pounds} lb`
}

const M_PER_MI = 1609.344

/** A pace in minutes per `metres`, from and to metres per second. */
const pace = (id: string, label: string, name: string, metres: number): UnitDef => ({
  id,
  label,
  name,
  toBase: (minutes) => (minutes > 0 ? metres / (minutes * 60) : 0),
  fromBase: (mps) => (mps > 0 ? metres / (mps * 60) : Number.POSITIVE_INFINITY),
  outputOnly: true,
  format: formatPace,
})

export const QUANTITIES: readonly Quantity[] = [
  {
    id: 'weight',
    name: 'Weight',
    defaultUnit: 'kg',
    defaultValue: 100,
    units: [
      linear('kg', 'kg', 'Kilograms', 1),
      linear('lb', 'lb', 'Pounds', 0.45359237),
      linear('st', 'st', 'Stone', 6.35029318, { detail: stoneAndPounds }),
      linear('oz', 'oz', 'Ounces', 0.028349523125),
      linear('g', 'g', 'Grams', 0.001),
    ],
  },
  {
    id: 'length',
    name: 'Length',
    defaultUnit: 'cm',
    defaultValue: 180,
    units: [
      linear('cm', 'cm', 'Centimetres', 1),
      linear('in', 'in', 'Inches', 2.54),
      linear('ft', 'ft', 'Feet', 30.48, { detail: feetAndInches }),
      linear('m', 'm', 'Metres', 100),
      linear('mm', 'mm', 'Millimetres', 0.1),
    ],
  },
  {
    id: 'distance',
    name: 'Distance',
    defaultUnit: 'km',
    defaultValue: 5,
    units: [
      linear('km', 'km', 'Kilometres', 1000),
      linear('mi', 'mi', 'Miles', M_PER_MI),
      linear('m', 'm', 'Metres', 1),
      linear('yd', 'yd', 'Yards', 0.9144),
      linear('ft', 'ft', 'Feet', 0.3048),
    ],
  },
  {
    id: 'energy',
    name: 'Energy',
    defaultUnit: 'kcal',
    defaultValue: 2500,
    units: [linear('kcal', 'kcal', 'Kilocalories', 1), linear('kJ', 'kJ', 'Kilojoules', 1 / 4.184)],
  },
  {
    id: 'volume',
    name: 'Volume',
    defaultUnit: 'ml',
    defaultValue: 500,
    units: [
      linear('ml', 'ml', 'Millilitres', 1),
      linear('l', 'L', 'Litres', 1000),
      linear('fl_oz', 'fl oz', 'US fluid ounces', 29.5735295625),
      linear('cup', 'cup', 'US cups', 236.5882365),
    ],
  },
  {
    id: 'speed',
    name: 'Speed',
    defaultUnit: 'kmh',
    defaultValue: 10,
    units: [
      linear('kmh', 'km/h', 'Kilometres per hour', 1 / 3.6),
      linear('mph', 'mph', 'Miles per hour', M_PER_MI / 3600),
      linear('mps', 'm/s', 'Metres per second', 1),
      pace('min_km', 'min/km', 'Pace per kilometre', 1000),
      pace('min_mi', 'min/mi', 'Pace per mile', M_PER_MI),
    ],
  },
]

export function getQuantity(id: QuantityId): Quantity {
  return QUANTITIES.find((quantity) => quantity.id === id) ?? (QUANTITIES[0] as Quantity)
}

export function getUnit(quantity: Quantity, unitId: string): UnitDef {
  return quantity.units.find((unit) => unit.id === unitId) ?? (quantity.units[0] as UnitDef)
}

/** A value from one unit of a quantity to another. */
export function convert(quantity: Quantity, value: number, fromId: string, toId: string): number {
  return getUnit(quantity, toId).fromBase(getUnit(quantity, fromId).toBase(value))
}

export interface Conversion {
  unit: UnitDef
  value: number
  /** The value as it should be shown. */
  text: string
  detail?: string
}

/** A value in one unit, read in every other unit of the quantity. */
export function convertToAll(quantity: Quantity, value: number, fromId: string): Conversion[] {
  const base = getUnit(quantity, fromId).toBase(value)
  return quantity.units
    .filter((unit) => unit.id !== fromId)
    .map((unit) => {
      const converted = unit.fromBase(base)
      const conversion: Conversion = { unit, value: converted, text: unit.format ? unit.format(converted) : formatConverted(converted) }
      const detail = unit.detail?.(converted)
      if (detail) conversion.detail = detail
      return conversion
    })
}
