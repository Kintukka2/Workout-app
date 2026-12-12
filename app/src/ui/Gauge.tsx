import type { ReactNode } from 'react'
import { cn } from './cn'
import { toneVar, type Tone } from './tone'

export interface GaugeZone {
  /** Start and end of the zone, in the gauge's own units. */
  from: number
  to: number
  tone: Tone
}

export interface GaugeProps {
  value: number
  min?: number
  max?: number
  /** Colour of the arc and the lit ticks. With `zones`, defaults to the tone of the zone the value is in. */
  tone?: Tone
  /** Thin coloured bands outside the arc: low, optimal, high. */
  zones?: GaugeZone[]
  /** Width in pixels. Default 220. */
  size?: number
  /** Degrees of arc. 240 (default) or 180 for a half dial. */
  sweep?: number
  /** Number of tick marks around the arc. Default 48. */
  ticks?: number
  /** Centred in the dial: the value and its label. */
  children?: ReactNode
  /** Accessible name: "Readiness 87 of 100". */
  label: string
  className?: string
}

const DEG = Math.PI / 180

/**
 * Arc gauge with a tick ruler: a value on a bounded scale where the position
 * matters (readiness, body fat against range, RPE). The ticks up to the value
 * light up; a marker rides the end of the arc.
 */
export function Gauge({
  value,
  min = 0,
  max = 100,
  tone,
  zones,
  size = 220,
  sweep = 240,
  ticks = 48,
  children,
  label,
  className,
}: GaugeProps) {
  const ratio = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0
  const zoneTone = zones?.find((z) => value >= z.from && value <= z.to)?.tone
  const color = toneVar[tone ?? zoneTone ?? 'accent']

  const tickLength = 9
  const pad = tickLength + 6
  const stroke = 4
  const r = size / 2 - pad - stroke / 2
  const cx = size / 2
  const cy = size / 2
  const start = 90 + (360 - sweep) / 2 // degrees, clockwise from 3 o'clock
  const drop = sweep > 180 ? Math.sin(((sweep - 180) / 2) * DEG) : 0
  const height = Math.ceil(cy + (r + pad) * drop + (sweep > 180 ? 4 : stroke))
  const circumference = 2 * Math.PI * r
  const arc = (circumference * sweep) / 360

  const point = (angle: number, radius: number) => [cx + radius * Math.cos(angle * DEG), cy + radius * Math.sin(angle * DEG)]

  const zoneArc = (zone: GaugeZone) => {
    const a = Math.min(1, Math.max(0, (zone.from - min) / (max - min)))
    const b = Math.min(1, Math.max(0, (zone.to - min) / (max - min)))
    const rz = r + stroke / 2 + 3.5
    // 1.2 degrees are taken off each end so neighbouring zones do not touch.
    const a0 = start + sweep * a + 1.2
    const a1 = start + sweep * b - 1.2
    const [x0, y0] = point(a0, rz)
    const [x1, y1] = point(a1, rz)
    return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${rz} ${rz} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
  }

  return (
    <div
      role="img"
      aria-label={label}
      className={cn('relative inline-block shrink-0', className)}
      style={{ width: size, height }}
    >
      <svg width={size} height={height} viewBox={`0 0 ${size} ${height}`} fill="none" className="absolute inset-0">
        {/* Tick ruler. */}
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const t = i / ticks
          const angle = start + sweep * t
          const major = i % 6 === 0
          const inner = r + stroke / 2 + (zones ? 7.5 : 4)
          const [x0, y0] = point(angle, inner)
          const [x1, y1] = point(angle, inner + (major ? tickLength : tickLength - 4))
          const lit = t <= ratio + 1e-6
          return (
            <line
              key={i}
              x1={x0}
              y1={y0}
              x2={x1}
              y2={y1}
              strokeWidth={major ? 1.5 : 1}
              strokeLinecap="round"
              style={{
                stroke: lit ? color : 'var(--color-fg-3)',
                opacity: lit ? (major ? 1 : 0.75) : major ? 0.7 : 0.4,
                transition: 'stroke var(--dur-base) var(--ease-out), opacity var(--dur-base) var(--ease-out)',
                transitionDelay: `${i * 6}ms`,
              }}
            />
          )
        })}

        {zones?.map((zone) => (
          <path
            key={`${zone.from}-${zone.to}`}
            d={zoneArc(zone)}
            strokeWidth={2}
            strokeLinecap="round"
            style={{ stroke: toneVar[zone.tone], opacity: 0.55 }}
          />
        ))}

        {/* Track and value arc share one circle, rotated so the dash starts at the gauge's left end. */}
        <g style={{ transformOrigin: `${cx}px ${cy}px`, transform: `rotate(${start}deg)` }}>
          <circle
            cx={cx}
            cy={cy}
            r={r}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${arc} ${circumference}`}
            style={{ stroke: 'var(--color-surface-4)' }}
          />
          <circle
            cx={cx}
            cy={cy}
            r={r}
            strokeWidth={stroke}
            strokeLinecap="round"
            className="transition-[stroke-dasharray,stroke] duration-(--dur-draw) ease-emph"
            style={{ stroke: color, strokeDasharray: `${Math.max(0.01, arc * ratio)} ${circumference}` }}
          />
          {/* Marker rides the end of the arc. */}
          <g
            className="transition-[rotate] duration-(--dur-draw) ease-emph"
            style={{ transformOrigin: `${cx}px ${cy}px`, rotate: `${sweep * ratio}deg` }}
          >
            <circle cx={cx + r} cy={cy} r={7} style={{ fill: 'var(--color-ground)' }} />
            <circle cx={cx + r} cy={cy} r={4.5} style={{ fill: color }} />
          </g>
        </g>
      </svg>
      {children ? (
        <div
          className="absolute inset-x-0 grid place-items-center text-center"
          style={{ top: sweep > 180 ? cy - r * 0.46 : cy - r * 0.62 }}
        >
          {children}
        </div>
      ) : null}
    </div>
  )
}
