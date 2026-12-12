import type { ReactNode } from 'react'
import { cn } from './cn'
import { toneVar, type Tone } from './tone'

export interface RingProps {
  /** Current value. */
  value: number
  /** Value at a full turn. Default 1. */
  max?: number
  tone?: Tone
  /** Outer diameter in pixels. Default 96. */
  size?: number
  /** Stroke width in pixels. Default: about a tenth of the size. */
  thickness?: number
  /** Centred inside the ring: the value, an icon. */
  children?: ReactNode
  /** Accessible name: "Protein, 142 of 180 grams". */
  label: string
  className?: string
}

/**
 * Progress ring with round caps. The track is the same hue at low strength.
 * Starts at twelve o'clock and fills clockwise; the arc springs to its value.
 */
export function Ring({ value, max = 1, tone = 'accent', size = 96, thickness, children, label, className }: RingProps) {
  const stroke = thickness ?? Math.max(4, Math.round(size / 10))
  return (
    <div
      role="img"
      aria-label={label}
      className={cn('relative inline-grid shrink-0 place-items-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" fill="none">
        <RingArc size={size} radius={(size - stroke) / 2} stroke={stroke} ratio={max > 0 ? value / max : 0} tone={tone} />
      </svg>
      {children ? <div className="relative grid place-items-center text-center">{children}</div> : null}
    </div>
  )
}

interface RingArcProps {
  size: number
  radius: number
  stroke: number
  ratio: number
  tone: Tone
}

function RingArc({ size, radius, stroke, ratio, tone }: RingArcProps) {
  const circumference = 2 * Math.PI * radius
  const clamped = Math.min(1, Math.max(0, ratio))
  const color = toneVar[tone]
  const center = size / 2
  return (
    <>
      <circle
        cx={center}
        cy={center}
        r={radius}
        strokeWidth={stroke}
        style={{ stroke: `color-mix(in oklab, ${color} 16%, var(--color-surface-3))` }}
      />
      <circle
        cx={center}
        cy={center}
        r={radius}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        // At zero a round cap would still draw a dot, so the arc is hidden instead.
        strokeDashoffset={circumference * (1 - clamped)}
        className="transition-[stroke-dashoffset,opacity] duration-(--dur-draw) ease-emph"
        style={{ stroke: color, opacity: clamped === 0 ? 0 : 1 }}
      />
    </>
  )
}

export interface MultiRingItem {
  value: number
  max?: number
  tone: Tone
  /** Name of the ring, for the accessible summary: "Protein". */
  label: string
}

export interface MultiRingProps {
  /** Outermost first. Two to four rings. */
  rings: MultiRingItem[]
  size?: number
  thickness?: number
  /** Gap between rings in pixels. Default 4. */
  gap?: number
  children?: ReactNode
  className?: string
}

/** Concentric rings: several ratios that belong together (protein, carbs, fat; move, train, sleep). */
export function MultiRing({ rings, size = 140, thickness, gap = 4, children, className }: MultiRingProps) {
  const stroke = thickness ?? Math.max(6, Math.round(size / 14))
  const summary = rings.map((r) => `${r.label} ${Math.round((r.max ? r.value / r.max : r.value) * 100)}%`).join(', ')
  return (
    <div
      role="img"
      aria-label={summary}
      className={cn('relative inline-grid shrink-0 place-items-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" fill="none">
        {rings.map((ring, i) => (
          <RingArc
            key={ring.label}
            size={size}
            radius={(size - stroke) / 2 - i * (stroke + gap)}
            stroke={stroke}
            ratio={ring.max ? ring.value / ring.max : ring.value}
            tone={ring.tone}
          />
        ))}
      </svg>
      {children ? <div className="relative grid place-items-center text-center">{children}</div> : null}
    </div>
  )
}
