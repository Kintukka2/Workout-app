/**
 * The parts of one whole as a ring, all in one hue and told apart by strength.
 *
 * The kit's `Donut` gives every part a tone of its own, which suits parts
 * that differ in kind. The macronutrients do not: all three are nutrition,
 * so they share amber, the nutrition hue, and step from strong to faint.
 * Lime (the accent) and violet (sleep) would each say something untrue here.
 */
import { arc as d3arc, pie as d3pie } from 'd3-shape'
import { useState, type ReactNode } from 'react'
import { DataTable } from '@/ui/charts/parts'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'
import { toneVar, type Tone } from '@/ui/tone'

export interface ShareRingPart {
  key: string
  label: string
  value: number
  /** How strong the hue is drawn, 0 to 100. Give the parts clearly different steps. */
  strength: number
}

/** The colour of a part: the hue mixed into the control surface by its strength. */
export function shareColor(tone: Tone, strength: number): string {
  return `color-mix(in oklab, ${toneVar[tone]} ${strength}%, var(--color-surface-3))`
}

export interface ShareRingProps {
  parts: ShareRingPart[]
  /** The one hue of every part. */
  tone: Tone
  /** Accessible name: "Share of the day's energy from each macro". */
  label: string
  /** Diameter in pixels. */
  size?: number
  /** Ring width in pixels. */
  thickness?: number
  /** Centre content: receives the part that is selected (tap a part), or `null`. */
  children?: (active: ShareRingPart | null) => ReactNode
  formatValue: (value: number) => string
  className?: string
}

export function ShareRing({ parts, tone, label, size = 132, thickness = 14, children, formatValue, className }: ShareRingProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const total = parts.reduce((sum, part) => sum + Math.max(0, part.value), 0)
  const active = parts.find((part) => part.key === activeKey) ?? null

  const outer = size / 2
  const arcs = d3pie<ShareRingPart>()
    .value((part) => Math.max(0, part.value))
    .sort(null)
    .padAngle(parts.length > 1 ? 3 / (outer - thickness / 2) : 0)(parts)
  const path = d3arc<(typeof arcs)[number]>()
    .innerRadius(outer - thickness)
    .outerRadius(outer)
    .cornerRadius(Math.min(4, thickness / 2))

  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`${-outer} ${-outer} ${size} ${size}`} className="animate-scale-in [animation-duration:420ms]" aria-hidden>
        {total > 0 ? (
          arcs.map((slice) => (
            <path
              key={slice.data.key}
              d={path(slice) ?? ''}
              data-part={slice.data.key}
              onClick={() => {
                haptics.select()
                setActiveKey((current) => (current === slice.data.key ? null : slice.data.key))
              }}
              style={{
                fill: shareColor(tone, slice.data.strength),
                opacity: activeKey && activeKey !== slice.data.key ? 0.3 : 1,
                transition: 'opacity var(--dur-base) var(--ease-out)',
                cursor: 'pointer',
              }}
            />
          ))
        ) : (
          <circle r={outer - thickness / 2} fill="none" stroke="var(--color-surface-4)" strokeWidth={thickness} />
        )}
      </svg>
      {children ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>{children(active)}</div>
        </div>
      ) : null}
      <DataTable
        caption={label}
        columns={['Part', 'Value', 'Share']}
        rows={parts.map((part) => [part.label, formatValue(part.value), `${total > 0 ? Math.round((part.value / total) * 100) : 0}%`])}
      />
    </div>
  )
}
