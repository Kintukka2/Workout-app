import { cn } from '../cn'
import { formatNumber } from '../format'
import { toneVar } from '../tone'
import { rangeDecimals, rangeScale, type RangeZone } from './rangeScale'

export type { RangeZone } from './rangeScale'

export interface RangeBarProps {
  value: number
  /**
   * Shorthand for the common case: an optimal range with a low side and a
   * high side. Gives three zones (amber, mint, coral).
   */
  low?: number
  high?: number
  /** Or spell the zones out, in order, for scales with more or fewer than three. */
  zones?: RangeZone[]
  /** Start and end of the scale. Default: half the optimal span beyond each bound. */
  min?: number
  max?: number
  /** Print the boundary values under the bar. Default true. */
  showScale?: boolean
  /** Print the zone names over the bar. Default true. */
  showLabels?: boolean
  formatValue?: (value: number) => string
  /** For the accessible description: "ng/mL". */
  unit?: string
  /** Accessible name: "Ferritin". */
  label: string
  className?: string
}

/**
 * Where a value sits between low, optimal and high: biomarkers, body fat,
 * blood pressure. The zone that holds the value is lit and named; the marker
 * springs to its place. Works for a scale of any size, a ratio from 0.70 to
 * 1.10 as well as a weight from 70 to 110 (the maths is in `rangeScale.ts`).
 */
export function RangeBar({
  value,
  low,
  high,
  zones,
  min,
  max,
  showScale = true,
  showLabels = true,
  formatValue,
  unit,
  label,
  className,
}: RangeBarProps) {
  const { start, end, bounds, activeIndex, position } = rangeScale({ value, low, high, zones, min, max })
  const fmt = formatValue ?? ((v: number) => formatNumber(v, { maxDecimals: rangeDecimals(v, end - start) }))
  const active = bounds[activeIndex]
  const description = `${label}: ${fmt(value)}${unit ? ` ${unit}` : ''}, ${active?.zone.label ?? ''}`
  // Grow factors as percentages: they add up to 100, so the zones always fill the bar.
  const grow = (share: number) => ({ flexGrow: share * 100, flexBasis: 0 })

  return (
    <div role="img" aria-label={description} className={className}>
      {showLabels ? (
        <div aria-hidden className="mb-1.5 flex gap-0.5">
          {bounds.map((b, i) => (
            <span key={i} className={cn('tick min-w-0 truncate', i === activeIndex && 'text-fg')} style={grow(b.share)}>
              {b.zone.label}
            </span>
          ))}
        </div>
      ) : null}

      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1/2 flex h-1.5 -translate-y-1/2 gap-0.5">
          {bounds.map((b, i) => (
            <span
              key={i}
              className="h-full min-w-0 rounded-[2px] first:rounded-l-full last:rounded-r-full"
              style={{
                ...grow(b.share),
                background: toneVar[b.zone.tone],
                opacity: i === activeIndex ? 1 : 0.28,
                transition: 'opacity var(--dur-base) var(--ease-out)',
              }}
            />
          ))}
        </div>
        {/* Marker: a light dot ringed in the ground colour, so it reads on any zone. */}
        <span
          aria-hidden
          className="absolute top-1/2 size-4 -translate-1/2 rounded-full border-[3px] border-ground bg-fg transition-[left] duration-(--dur-draw) ease-emph"
          style={{ left: `${position * 100}%`, boxShadow: `0 0 0 1px ${active ? toneVar[active.zone.tone] : 'transparent'}` }}
        />
      </div>

      {showScale && bounds.length > 1 ? (
        <div aria-hidden className="relative mt-1 h-3.5">
          {bounds.slice(0, -1).map((b, i) => (
            <span key={i} className="tick absolute -translate-x-1/2" style={{ left: `${b.end * 100}%` }}>
              {fmt(b.to)}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}
