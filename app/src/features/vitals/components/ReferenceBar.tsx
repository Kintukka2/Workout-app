import type { BiomarkerRange, BiomarkerStatus } from '@/data/types'
import { cn } from '@/ui/cn'
import { toneVar, type Tone } from '@/ui/tone'

export interface ReferenceBarProps {
  /** The value to place, in the unit of the ranges and the scale. */
  value: number
  /** Reference range. Either bound may be open. */
  range: BiomarkerRange
  /** Tighter optimal band inside the reference range, drawn as a taller stretch of the track. */
  optimal?: BiomarkerRange
  /** Ends of the bar. */
  scale: { min: number; max: number }
  status: BiomarkerStatus
  /** Formats the boundary values under the bar. */
  format: (value: number) => string
  /** Accessible summary: "Ferritin 121 µg/L, optimal". */
  label: string
  className?: string
}

interface Zone {
  key: 'low' | 'in' | 'high'
  label: string
  tone: Tone
  from: number
  to: number
}

/**
 * Where a result sits against its reference range: low and high in coral,
 * the range in mint, and the optimal band (when the marker has one) as a
 * taller stretch of the range. The zone that holds the value is lit and named;
 * the boundaries are printed underneath.
 *
 * The kit's `RangeBar` draws three equal-rank zones. This one adds the band
 * inside a zone and handles ranges that are open on one side.
 */
export function ReferenceBar({ value, range, optimal, scale, status, format, label, className }: ReferenceBarProps) {
  const span = scale.max - scale.min || 1
  const at = (v: number): number => Math.min(1, Math.max(0, (v - scale.min) / span))

  const zones: Zone[] = []
  if (range.low !== undefined) zones.push({ key: 'low', label: 'Low', tone: 'coral', from: scale.min, to: range.low })
  zones.push({ key: 'in', label: 'In range', tone: 'mint', from: range.low ?? scale.min, to: range.high ?? scale.max })
  if (range.high !== undefined) zones.push({ key: 'high', label: 'High', tone: 'coral', from: range.high, to: scale.max })

  const active: Zone['key'] = status === 'low' ? 'low' : status === 'high' ? 'high' : 'in'
  const activeTone = zones.find((zone) => zone.key === active)?.tone ?? 'mint'

  // The optimal band, clipped to the reference range.
  const inRange = zones.find((zone) => zone.key === 'in') as Zone
  const band =
    optimal && (optimal.low !== undefined || optimal.high !== undefined)
      ? { from: Math.max(inRange.from, optimal.low ?? inRange.from), to: Math.min(inRange.to, optimal.high ?? inRange.to) }
      : undefined
  const showBand = band !== undefined && band.to > band.from && (band.from > inRange.from || band.to < inRange.to)

  const bounds = [range.low, range.high].filter((b): b is number => b !== undefined)

  return (
    <div role="img" aria-label={label} className={className}>
      {/* Low at the left, high at the right, the range between: a narrow zone still gets its name. */}
      <div aria-hidden className="mb-1.5 flex justify-between gap-3">
        {zones.map((zone, index) => (
          <span
            key={zone.key}
            className={cn('tick shrink-0', zone.key === active && 'text-fg', zones.length === 3 && index === 1 && 'flex-1 text-center')}
          >
            {zone.label}
          </span>
        ))}
      </div>

      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1/2 flex h-1.5 -translate-y-1/2 gap-0.5">
          {zones.map((zone) => (
            <span
              key={zone.key}
              className="h-full min-w-0 rounded-[2px] first:rounded-l-full last:rounded-r-full"
              style={{
                flexGrow: Math.max(0.0001, at(zone.to) - at(zone.from)),
                flexBasis: 0,
                background: toneVar[zone.tone],
                opacity: zone.key === active ? (showBand && active === 'in' ? 0.55 : 1) : 0.28,
                transition: 'opacity var(--dur-base) var(--ease-out)',
              }}
            />
          ))}
        </div>
        {showBand && band ? (
          <span
            aria-hidden
            className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-[3px]"
            style={{
              left: `${at(band.from) * 100}%`,
              width: `${(at(band.to) - at(band.from)) * 100}%`,
              background: toneVar.mint,
              opacity: status === 'optimal' ? 1 : active === 'in' ? 0.7 : 0.3,
            }}
          />
        ) : null}
        {/* Marker: a light dot ringed in the ground colour, so it reads on any zone. */}
        <span
          aria-hidden
          className="absolute top-1/2 size-4 -translate-1/2 rounded-full border-[3px] border-ground bg-fg transition-[left] duration-(--dur-draw) ease-emph"
          style={{ left: `${at(value) * 100}%`, boxShadow: `0 0 0 1px ${toneVar[activeTone]}` }}
        />
      </div>

      {bounds.length > 0 ? (
        <div aria-hidden className="relative mt-1 h-3.5">
          {bounds.map((bound) => (
            <span key={bound} className="tick absolute -translate-x-1/2" style={{ left: `${at(bound) * 100}%` }}>
              {format(bound)}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}
