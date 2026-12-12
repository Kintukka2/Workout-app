import { cn } from '../cn'
import { formatNumber } from '../format'
import { toneVar, type Tone } from '../tone'

export interface RangeZone {
  /** Upper bound of the zone. The last zone's `to` is the end of the scale. */
  to: number
  /** Name of the zone: "Low", "Optimal", "High". */
  label: string
  tone: Tone
}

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
 * springs to its place.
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
  const fmt = formatValue ?? ((v: number) => formatNumber(v, { maxDecimals: Math.abs(v) < 10 ? 1 : 0 }))

  const span = high != null && low != null ? high - low : 0
  const start = min ?? (low != null ? Math.min(value, low - span * 0.5) : 0)
  const resolved: RangeZone[] =
    zones ??
    (low != null && high != null
      ? [
          { to: low, label: 'Low', tone: 'amber' },
          { to: high, label: 'Optimal', tone: 'mint' },
          { to: max ?? Math.max(value, high + span * 0.5), label: 'High', tone: 'coral' },
        ]
      : [])
  const end = max ?? resolved[resolved.length - 1]?.to ?? 1
  const total = end - start || 1

  const bounds = resolved.map((zone, i) => ({
    zone,
    from: i === 0 ? start : resolved[i - 1].to,
    to: i === resolved.length - 1 ? end : zone.to,
  }))
  const activeIndex = Math.max(
    0,
    bounds.findIndex((b, i) => value < b.to || i === bounds.length - 1),
  )
  const active = bounds[activeIndex]
  const position = Math.min(1, Math.max(0, (value - start) / total))
  const description = `${label}: ${fmt(value)}${unit ? ` ${unit}` : ''}, ${active?.zone.label ?? ''}`

  return (
    <div role="img" aria-label={description} className={className}>
      {showLabels ? (
        <div aria-hidden className="mb-1.5 flex gap-0.5">
          {bounds.map((b, i) => (
            <span
              key={b.zone.label}
              className={cn('tick min-w-0 truncate', i === activeIndex && 'text-fg')}
              style={{ flexGrow: b.to - b.from, flexBasis: 0 }}
            >
              {b.zone.label}
            </span>
          ))}
        </div>
      ) : null}

      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1/2 flex h-1.5 -translate-y-1/2 gap-0.5">
          {bounds.map((b, i) => (
            <span
              key={b.zone.label}
              className="h-full min-w-0 rounded-[2px] first:rounded-l-full last:rounded-r-full"
              style={{
                flexGrow: b.to - b.from,
                flexBasis: 0,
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
          {bounds.slice(0, -1).map((b) => (
            <span key={b.to} className="tick absolute -translate-x-1/2" style={{ left: `${((b.to - start) / total) * 100}%` }}>
              {fmt(b.to)}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}
