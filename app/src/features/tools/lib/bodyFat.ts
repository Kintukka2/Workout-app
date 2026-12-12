/**
 * Bands for reading a body-fat percentage, by sex. They follow the chart
 * published by the American Council on Exercise, which is the one most
 * calculators quote. A description for orientation, not a diagnosis: the
 * tape formula itself is only an estimate.
 */
import type { Sex } from '@/data/types'
import type { Tone } from '@/ui/tone'

export type BodyFatBandId = 'essential' | 'athletic' | 'fit' | 'average' | 'high'

export interface BodyFatBand {
  id: BodyFatBandId
  label: string
  /** The name on the scale, where the first band is too narrow for its full name. */
  short: string
  /** Lower bound of the band, percent. */
  from: number
  /** Upper bound of the band, percent. The last band's is the end of the scale. */
  to: number
  tone: Tone
}

const BOUNDS: Record<Sex, readonly [essential: number, athletic: number, fit: number, average: number, end: number]> = {
  male: [6, 14, 18, 25, 40],
  female: [14, 21, 25, 32, 45],
}

/** Start of the scale: below this the formula is not describing a living body. */
const SCALE_START: Record<Sex, number> = { male: 2, female: 10 }

export function bodyFatBands(sex: Sex): BodyFatBand[] {
  const [essential, athletic, fit, average, end] = BOUNDS[sex]
  const start = SCALE_START[sex]
  return [
    { id: 'essential', label: 'Essential', short: 'Low', from: start, to: essential, tone: 'amber' },
    { id: 'athletic', label: 'Athletic', short: 'Athletic', from: essential, to: athletic, tone: 'mint' },
    { id: 'fit', label: 'Fit', short: 'Fit', from: athletic, to: fit, tone: 'mint' },
    { id: 'average', label: 'Average', short: 'Average', from: fit, to: average, tone: 'neutral' },
    { id: 'high', label: 'High', short: 'High', from: average, to: end, tone: 'coral' },
  ]
}

/** The band a percentage falls in. Values off either end belong to the first or last band. */
export function bodyFatBand(sex: Sex, percent: number): BodyFatBand {
  const bands = bodyFatBands(sex)
  return bands.find((band) => percent < band.to) ?? (bands.at(-1) as BodyFatBand)
}

/** Start and end of the scale the bands are drawn on. */
export function bodyFatScale(sex: Sex): { min: number; max: number } {
  return { min: SCALE_START[sex], max: BOUNDS[sex][4] }
}
