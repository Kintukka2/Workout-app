/**
 * Data for the five-segment body figure: lean or fat mass of each arm, the
 * torso and each leg of one scan, or the change of each between two scans.
 */
import { BODY_SEGMENTS, type BodySegment, type Segmental, type UnitPrefs } from '@/data/types'
import type { SegmentDatum, SegmentId } from '@/ui/body'
import { formatNumber } from '@/ui/format'
import type { Tone } from '@/ui/tone'
import { FIGURE_SEGMENT, flagOf, flagTone } from './derive'
import { formatFieldWithUnit, toDisplay, unitText } from './fields'
import { SCAN_FLAG_LABELS, type ScanDoc, type StoredScan } from './model'

export type Tissue = 'lean' | 'fat'

const PAIR: Partial<Record<BodySegment, BodySegment>> = { leftArm: 'rightArm', rightArm: 'leftArm', leftLeg: 'rightLeg', rightLeg: 'leftLeg' }
const FIELD = { unit: 'kg', decimals: 2 } as const

type Units = Pick<UnitPrefs, 'weight' | 'length'>

/** Figure data for one scan. With reference ranges the fill follows the status; without, it shows which side is ahead. */
export function scanSegments(scan: ScanDoc | StoredScan, tissue: Tissue, units: Units): Partial<Record<SegmentId, SegmentDatum>> {
  const values: Segmental = (tissue === 'lean' ? scan.segmentalLeanKg : scan.segmentalFatKg) ?? {}
  const out: Partial<Record<SegmentId, SegmentDatum>> = {}
  for (const segment of BODY_SEGMENTS) {
    const value = values[segment]
    if (value === undefined) continue
    const id = `segmental${tissue === 'lean' ? 'Lean' : 'Fat'}Kg.${segment}`
    const flag = flagOf(scan, id)
    const datum: SegmentDatum = { value: formatFieldWithUnit(FIELD, value, units) }
    if (flag) {
      const tone = flagTone(flag, tissue === 'lean' ? 'higher' : 'lower')
      // In range and "good side of the range" stay in the figure's own lime; only what needs a look changes hue.
      if (tone !== 'mint' && tone !== 'neutral') datum.tone = tone
      datum.detail = SCAN_FLAG_LABELS[flag]
      datum.intensity = flag === 'under' ? 0.3 : flag === 'optimal' || flag === 'balanced' ? 0.55 : 0.85
    } else {
      // No ranges: both sides at mid strength, the side that trails its pair a step dimmer.
      const other = PAIR[segment] ? values[PAIR[segment]] : undefined
      const trailing = other !== undefined && other > 0 ? Math.max(0, (other - value) / other) : 0
      datum.intensity = Math.max(0.25, 0.6 - trailing * 5)
    }
    out[FIGURE_SEGMENT[segment]] = datum
  }
  return out
}

/** Figure data for the change between two scans: mint where it went the good way, coral where it did not. */
export function changeSegments(change: Segmental, tissue: Tissue, units: Units): Partial<Record<SegmentId, SegmentDatum>> {
  const largest = Math.max(0.0001, ...Object.values(change).map((value) => Math.abs(value)))
  const out: Partial<Record<SegmentId, SegmentDatum>> = {}
  for (const segment of BODY_SEGMENTS) {
    const value = change[segment]
    if (value === undefined) continue
    const shown = toDisplay('kg', value, units)
    const flat = Math.abs(value) < 0.005
    const good = tissue === 'lean' ? value > 0 : value < 0
    const tone: Tone = flat ? 'neutral' : good ? 'mint' : 'coral'
    out[FIGURE_SEGMENT[segment]] = {
      value: `${formatNumber(shown, { decimals: 2, sign: true })} ${unitText('kg', units)}`,
      tone,
      intensity: flat ? 0.15 : 0.3 + 0.7 * (Math.abs(value) / largest),
    }
  }
  return out
}
