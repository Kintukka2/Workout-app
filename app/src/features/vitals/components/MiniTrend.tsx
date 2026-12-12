import type { BiomarkerRange } from '@/data/types'
import { useWidth } from '@/ui/charts/core'
import { cn } from '@/ui/cn'
import { toneTint, toneVar, type Tone } from '@/ui/tone'
import { rangeBand } from '../lib/markers'

export interface MiniTrendProps {
  /** Results oldest first, in the unit of `range` and `scale`. */
  values: readonly number[]
  /** Reference range, drawn as a band. */
  range?: BiomarkerRange
  /** Vertical extent that fits the values and the range. */
  scale: { min: number; max: number }
  /** Tone of the latest point: its status. */
  tone: Tone
  height?: number
  className?: string
}

/**
 * The history of a marker in the space of a tile: its results as a quiet line
 * over the reference band, the latest one lit in the colour of its status.
 * Decorative: the tile states the value and the status in words.
 */
export function MiniTrend({ values, range, scale, tone, height = 44, className }: MiniTrendProps) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const padX = 7
  const padY = 6
  const span = scale.max - scale.min || 1
  const y = (value: number): number => padY + (1 - (Math.min(scale.max, Math.max(scale.min, value)) - scale.min) / span) * (height - padY * 2)
  const x = (index: number): number => (values.length <= 1 ? width - padX - 3 : padX + (index / (values.length - 1)) * (width - padX * 2))

  const band = rangeBand(range, scale)
  const last = values.length - 1
  const path = values.map((value, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(value).toFixed(1)}`).join('')
  const lastColor = tone === 'neutral' ? 'var(--color-fg)' : toneVar[tone]

  return (
    <div ref={ref} aria-hidden className={cn('w-full shrink-0', className)} style={{ height }}>
      {width > 0 ? (
        <svg width={width} height={height} className="block overflow-visible">
          {band ? (
            <rect
              x={0}
              y={y(band.to)}
              width={width}
              height={Math.max(2, y(band.from) - y(band.to))}
              rx={4}
              style={{ fill: toneTint.mint }}
            />
          ) : (
            <line x1={0} x2={width} y1={height / 2} y2={height / 2} stroke="var(--color-line-strong)" strokeWidth={1} strokeDasharray="1 4" strokeLinecap="round" />
          )}

          {values.length > 1 ? (
            <path
              d={path}
              fill="none"
              pathLength={1}
              strokeDasharray={1}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-draw"
              style={{ stroke: 'var(--color-fg-2)' }}
            />
          ) : last === 0 ? (
            // A single result: a dotted lead-in says there is no history yet.
            <line
              x1={padX}
              x2={x(0) - 7}
              y1={y(values[0] as number)}
              y2={y(values[0] as number)}
              stroke="var(--color-fg-3)"
              strokeWidth={1.5}
              strokeDasharray="1 5"
              strokeLinecap="round"
            />
          ) : null}

          {values.slice(0, -1).map((value, i) => (
            <circle key={i} cx={x(i)} cy={y(value)} r={2} style={{ fill: 'var(--color-fg-2)' }} />
          ))}
          {last >= 0 ? (
            <circle
              cx={x(last)}
              cy={y(values[last] as number)}
              r={4}
              className="animate-pop [animation-delay:420ms]"
              style={{ fill: lastColor, stroke: 'var(--color-surface-1)', strokeWidth: 2, transformBox: 'fill-box', transformOrigin: 'center' }}
            />
          ) : null}
        </svg>
      ) : null}
    </div>
  )
}
