/**
 * The scale of a `RangeBar`: where the bar starts and ends, how its width is
 * shared between the zones, which zone holds the value and where the marker
 * sits. Pure, so it can be tested without drawing anything.
 */
import type { Tone } from '../tone'

export interface RangeZone {
  /** Upper bound of the zone. The last zone's `to` is the end of the scale. */
  to: number
  /** Name of the zone: "Low", "Optimal", "High". */
  label: string
  tone: Tone
}

export interface RangeScaleInput {
  value: number
  /** Shorthand: an optimal range with a low side and a high side. */
  low?: number
  high?: number
  /** Or the zones, in order. Wins over `low` and `high`. */
  zones?: readonly RangeZone[]
  /** Start and end of the scale. */
  min?: number
  max?: number
}

export interface RangeBound {
  zone: RangeZone
  from: number
  to: number
  /**
   * The zone's part of the bar, 0 to 1. The shares of a scale add up to 1
   * whatever its unit, so a ratio from 0.70 to 1.10 lays out exactly like a
   * weight from 70 to 110.
   */
  share: number
  /** Where the zone ends along the bar, 0 to 1. */
  end: number
}

export interface RangeScale {
  start: number
  end: number
  bounds: RangeBound[]
  /** Index of the zone that holds the value. A value on a boundary belongs to the zone above it. */
  activeIndex: number
  /** Where the marker sits along the bar, 0 to 1. A value off the scale stops at the nearer end. */
  position: number
}

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)

export function rangeScale({ value, low, high, zones, min, max }: RangeScaleInput): RangeScale {
  const span = low != null && high != null ? high - low : 0
  // Without a start the scale opens half an optimal span below the range, or at zero for spelled-out zones.
  const start = min ?? (low != null ? Math.min(value, low - span * 0.5) : 0)
  const resolved: readonly RangeZone[] =
    zones ??
    (low != null && high != null
      ? [
          { to: low, label: 'Low', tone: 'amber' },
          { to: high, label: 'Optimal', tone: 'mint' },
          { to: max ?? Math.max(value, high + span * 0.5), label: 'High', tone: 'coral' },
        ]
      : [])
  const end = max ?? resolved[resolved.length - 1]?.to ?? start + 1
  const total = end - start

  // Each zone runs from the end of the one before it, and never backwards or past the ends of the scale.
  let from = start
  const pieces = resolved.map((zone, i) => {
    const to = i === resolved.length - 1 ? end : Math.min(end, Math.max(from, zone.to))
    const piece = { zone, from, to, width: Math.max(0, to - from) }
    from = to
    return piece
  })

  // Shares are widths over their own sum, not raw widths: a flex layout only fills its row when the
  // grow factors add up to at least 1, which raw widths of a scale under one unit do not.
  const covered = pieces.reduce((sum, piece) => sum + piece.width, 0)
  let reached = 0
  const bounds: RangeBound[] = pieces.map(({ zone, from: zoneFrom, to, width }) => {
    const share = covered > 0 ? width / covered : 1 / pieces.length
    reached += share
    return { zone, from: zoneFrom, to, share, end: Math.min(1, reached) }
  })

  const found = bounds.findIndex((bound, i) => value < bound.to || i === bounds.length - 1)
  return {
    start,
    end,
    bounds,
    activeIndex: Math.max(0, found),
    position: total > 0 ? clamp01((value - start) / total) : 0,
  }
}

/**
 * Decimals for a number on a scale this wide when the caller gives no
 * formatter: none for large numbers, one for small ones, and two or three
 * once the whole scale is under two units (a waist-to-hip ratio, a pH), where
 * one decimal would print two different bounds as the same number.
 */
export function rangeDecimals(value: number, scaleSpan: number): number {
  const width = Math.abs(scaleSpan)
  if (width > 0 && width < 0.2) return 3
  if (width > 0 && width < 2) return 2
  return Math.abs(value) < 10 ? 1 : 0
}
