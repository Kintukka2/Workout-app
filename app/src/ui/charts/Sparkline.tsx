import { scaleLinear } from 'd3-scale'
import { area as d3area, curveMonotoneX, line as d3line } from 'd3-shape'
import { useId } from 'react'
import { cn } from '../cn'
import { toneVar, type Tone } from '../tone'
import { MUTED_LINE, useWidth } from './core'

export interface SparklineProps {
  /** Values in order. `null` leaves a gap. */
  data: (number | null)[]
  /** Pixels. Default 36. */
  height?: number
  /** Fixed width in pixels. Default: fills its container. */
  width?: number
  /** Colour of the line. Default: grey, with only the end dot in the accent. */
  tone?: Tone
  /** Soft fill under the line. */
  area?: boolean
  /** Dot on the last value. Default true. */
  endDot?: boolean
  /** Keeps a constant value away from the edges and sets the vertical scale. */
  domain?: [number, number]
  /** Accessible name. Without it the sparkline is decorative and hidden. */
  label?: string
  className?: string
}

/**
 * A trend in the space of a word: the shape of the last weeks beside a stat.
 * No axes and no interaction; the number next to it carries the value.
 */
export function Sparkline({ data, height = 36, width: fixedWidth, tone, area = false, endDot = true, domain, label, className }: SparklineProps) {
  const gradientId = useId()
  const [ref, measured] = useWidth<HTMLDivElement>()
  const width = fixedWidth ?? measured

  const values = data.filter((v): v is number => v != null)
  const lo = domain?.[0] ?? Math.min(...values)
  const hi = domain?.[1] ?? Math.max(...values)
  const pad = 5
  const x = scaleLinear()
    .domain([0, Math.max(1, data.length - 1)])
    .range([pad, Math.max(pad, width - pad)])
  const y = scaleLinear()
    .domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi])
    .range([height - pad, pad])

  const color = tone ? toneVar[tone] : MUTED_LINE
  const dotColor = toneVar[tone ?? 'accent']
  const line = d3line<number | null>()
    .defined((v) => v != null)
    .x((_, i) => x(i))
    .y((v) => y(v as number))
    .curve(curveMonotoneX)
  const fill = d3area<number | null>()
    .defined((v) => v != null)
    .x((_, i) => x(i))
    .y0(height)
    .y1((v) => y(v as number))
    .curve(curveMonotoneX)

  let last = -1
  for (let i = data.length - 1; i >= 0; i--) {
    if (data[i] != null) {
      last = i
      break
    }
  }

  return (
    <div
      ref={ref}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('shrink-0', className)}
      style={{ height, width: fixedWidth ?? '100%' }}
    >
      {width > 0 && values.length > 0 ? (
        <svg width={width} height={height} className="block overflow-visible" aria-hidden>
          {area ? (
            <>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <path d={fill(data) ?? ''} fill={`url(#${gradientId})`} className="animate-fade-in" />
            </>
          ) : null}
          <path
            d={line(data) ?? ''}
            fill="none"
            pathLength={1}
            strokeDasharray={1}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-draw"
            style={{ stroke: color }}
          />
          {endDot && last >= 0 ? (
            <circle
              cx={x(last)}
              cy={y(data[last] as number)}
              r={3}
              className="animate-pop [animation-delay:500ms]"
              style={{ fill: dotColor, stroke: 'var(--color-surface-1)', strokeWidth: 1.5, transformBox: 'fill-box', transformOrigin: 'center' }}
            />
          ) : null}
        </svg>
      ) : null}
    </div>
  )
}
