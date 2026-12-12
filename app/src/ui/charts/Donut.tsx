import { arc as d3arc, pie as d3pie } from 'd3-shape'
import { useState, type ReactNode } from 'react'
import { cn } from '../cn'
import { formatNumber } from '../format'
import { haptics } from '../haptics'
import { toneVar, type Tone } from '../tone'
import { DataTable } from './parts'

export interface DonutSegment {
  key: string
  label: string
  value: number
  tone: Tone
}

export interface DonutProps {
  /** The parts of one whole. Six at most; fold the rest into "Other". */
  segments: DonutSegment[]
  /** Accessible name: "Macros today". */
  label: string
  /** Diameter in pixels. Default 168. */
  size?: number
  /** Ring width in pixels. Default 16. */
  thickness?: number
  /**
   * Centre content. A function receives the segment that is selected (tap a
   * segment or its legend row), or `null`, so the centre can switch from the
   * total to that part.
   */
  children?: ReactNode | ((active: DonutSegment | null) => ReactNode)
  formatValue?: (value: number) => string
  /** List of parts with value and share beside the ring. Default true. */
  legend?: boolean
  className?: string
}

/**
 * Part-to-whole at a glance, for a few parts (macros, time in zones). Parts
 * are separated by a gap of surface, never an outline. To compare parts with
 * each other, ranked bars read more exactly.
 */
export function Donut({ segments, label, size = 168, thickness = 16, children, formatValue, legend = true, className }: DonutProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const fmt = formatValue ?? ((v: number) => formatNumber(v, { maxDecimals: 1 }))
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0)
  const active = segments.find((s) => s.key === activeKey) ?? null

  const outer = size / 2
  const inner = outer - thickness
  const arcs = d3pie<DonutSegment>()
    .value((s) => Math.max(0, s.value))
    .sort(null)
    .padAngle(segments.length > 1 ? 3 / (outer - thickness / 2) : 0)(segments)
  const path = d3arc<(typeof arcs)[number]>()
    .innerRadius(inner)
    .outerRadius(outer)
    .cornerRadius(Math.min(4, thickness / 2))

  const toggle = (key: string) => {
    haptics.select()
    setActiveKey((current) => (current === key ? null : key))
  }

  return (
    <div className={cn('flex items-center gap-5', className)}>
      <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
        <svg width={size} height={size} viewBox={`${-outer} ${-outer} ${size} ${size}`} className="animate-scale-in [animation-duration:420ms]" aria-hidden>
          {total > 0 ? (
            arcs.map((a) => (
              <path
                key={a.data.key}
                d={path(a) ?? ''}
                onClick={() => toggle(a.data.key)}
                style={{
                  fill: toneVar[a.data.tone],
                  opacity: activeKey && activeKey !== a.data.key ? 0.3 : 1,
                  transition: 'opacity var(--dur-base) var(--ease-out)',
                  cursor: 'pointer',
                }}
              />
            ))
          ) : (
            <circle r={outer - thickness / 2} fill="none" stroke="var(--color-surface-4)" strokeWidth={thickness} />
          )}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>{typeof children === 'function' ? children(active) : children}</div>
        </div>
      </div>

      {legend ? (
        <ul className="flex min-w-0 flex-1 flex-col">
          {segments.map((segment) => {
            const share = total > 0 ? (segment.value / total) * 100 : 0
            const dimmed = activeKey != null && activeKey !== segment.key
            return (
              <li key={segment.key}>
                <button
                  type="button"
                  aria-pressed={activeKey === segment.key}
                  onClick={() => toggle(segment.key)}
                  className={cn(
                    'flex min-h-11 w-full items-center gap-2 rounded-sm px-1.5 py-1 text-left transition-opacity duration-(--dur-base) ease-out active:bg-white/6',
                    dimmed && 'opacity-45',
                  )}
                >
                  <span aria-hidden className="size-2 shrink-0 self-start rounded-[2px] mt-1.5" style={{ background: toneVar[segment.tone] }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-fg-2">{segment.label}</span>
                    <span className="flex items-baseline gap-1.5">
                      <span className="text-sm font-semibold text-fg tabular-nums">{fmt(segment.value)}</span>
                      <span className="tick">{formatNumber(share)}%</span>
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}

      <DataTable
        caption={label}
        columns={['Part', 'Value', 'Share']}
        rows={segments.map((s) => [s.label, fmt(s.value), `${formatNumber(total > 0 ? (s.value / total) * 100 : 0)}%`])}
      />
    </div>
  )
}
