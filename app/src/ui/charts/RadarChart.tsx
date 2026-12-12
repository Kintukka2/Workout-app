import { formatNumber } from '../format'
import { toneVar, type Tone } from '../tone'
import { MUTED_LINE, TICK_CLASS, useScrub, useWidth } from './core'
import { ChartFrame, DataTable, Legend, Readout } from './parts'

export interface RadarAxis {
  key: string
  /** Short label at the tip of the spoke: "Chest", "Legs". */
  label: string
}

export interface RadarSeries {
  id: string
  label: string
  /** Value per axis key. Missing keys count as zero. */
  values: Readonly<Record<string, number>>
  tone?: Tone
  /** A context shape (previous period): grey outline, no fill. */
  muted?: boolean
}

export interface RadarChartProps {
  /** Three to eight axes, clockwise from the top. */
  axes: RadarAxis[]
  /** The first non-muted series is the one that is filled. */
  series: RadarSeries[]
  /** Accessible name. */
  label: string
  /** Value at the outer ring. Default: the largest value, rounded up. */
  max?: number
  /** Number of rings. Default 4. */
  levels?: number
  /** Height in pixels; the chart is as wide as its container. Default 260. */
  height?: number
  formatValue?: (value: number) => string
  /** Default true when there are two or more series. */
  legend?: boolean
  className?: string
}

const TAU = Math.PI * 2

/**
 * Balance across a handful of categories that share one scale: sets per
 * muscle group, this period against the last. Slide around the chart to read
 * each axis.
 */
export function RadarChart({ axes, series, label, max, levels = 4, height = 260, formatValue, legend, className }: RadarChartProps) {
  const [frameRef, width] = useWidth<HTMLDivElement>()
  const fmt = formatValue ?? ((v: number) => formatNumber(v, { maxDecimals: 1 }))
  const n = axes.length

  const top = max ?? niceCeil(Math.max(1e-9, ...series.flatMap((s) => axes.map((a) => s.values[a.key] ?? 0))))
  const cx = width / 2
  const cy = height / 2
  const radius = Math.max(0, Math.min(width / 2 - 52, height / 2 - 26))
  const angle = (i: number) => (i / n) * TAU - Math.PI / 2
  const point = (i: number, value: number) => {
    const r = (Math.min(top, Math.max(0, value)) / top) * radius
    return [cx + r * Math.cos(angle(i)), cy + r * Math.sin(angle(i))] as const
  }
  const polygon = (values: (i: number) => number) =>
    axes.map((_, i) => point(i, values(i)).map((v) => v.toFixed(2)).join(',')).join(' ')

  const main = series.find((s) => !s.muted) ?? series[0]

  const scrub = useScrub({
    count: n,
    indexAt: (px, py) => {
      const a = Math.atan2(py - cy, px - cx) + Math.PI / 2
      return Math.round((((a % TAU) + TAU) % TAU) / (TAU / n)) % n
    },
  })
  const active = scrub.active
  const ready = width > 0 && radius > 0

  return (
    <div className={className}>
      <ChartFrame label={label} height={height} frameRef={frameRef} scrub={scrub.props}>
        {ready ? (
          <svg width={width} height={height} className="absolute inset-0 overflow-visible" aria-hidden>
            {/* Rings: dotted, the outer one solid. */}
            {Array.from({ length: levels }, (_, l) => {
              const value = (top * (l + 1)) / levels
              const outer = l === levels - 1
              return (
                <polygon
                  key={l}
                  points={polygon(() => value)}
                  fill="none"
                  stroke="var(--color-line-strong)"
                  strokeWidth={1}
                  strokeDasharray={outer ? undefined : '1 4'}
                  strokeLinecap="round"
                />
              )
            })}
            {/* Spokes. */}
            {axes.map((axis, i) => {
              const [x, y] = point(i, top)
              return <line key={axis.key} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--color-line)" strokeWidth={1} />
            })}

            {/* Context shapes first, the main one on top. */}
            {series
              .filter((s) => s !== main)
              .map((s) => (
                <polygon
                  key={s.id}
                  points={polygon((i) => s.values[axes[i].key] ?? 0)}
                  fill="none"
                  strokeWidth={1.5}
                  strokeLinejoin="round"
                  strokeDasharray={s.muted ? '3 3' : undefined}
                  className="animate-fade-in"
                  style={{ stroke: s.muted ? MUTED_LINE : toneVar[s.tone ?? 'violet'] }}
                />
              ))}
            {main ? (
              <g className="animate-scale-in [animation-duration:500ms]" style={{ transformOrigin: `${cx}px ${cy}px` }}>
                <polygon
                  points={polygon((i) => main.values[axes[i].key] ?? 0)}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  style={{
                    stroke: toneVar[main.tone ?? 'accent'],
                    fill: `color-mix(in oklab, ${toneVar[main.tone ?? 'accent']} 16%, transparent)`,
                  }}
                />
                {axes.map((axis, i) => {
                  const [x, y] = point(i, main.values[axis.key] ?? 0)
                  return (
                    <circle
                      key={axis.key}
                      cx={x}
                      cy={y}
                      r={active === i ? 5 : 3}
                      style={{ fill: toneVar[main.tone ?? 'accent'], stroke: 'var(--color-ground)', strokeWidth: active === i ? 2.5 : 1.5, transition: 'r var(--dur-base) var(--ease-out)' }}
                    />
                  )
                })}
              </g>
            ) : null}

            {/* Axis labels, anchored away from the centre. */}
            {axes.map((axis, i) => {
              const a = angle(i)
              const x = cx + (radius + 12) * Math.cos(a)
              const y = cy + (radius + 12) * Math.sin(a)
              const cos = Math.cos(a)
              const anchor = Math.abs(cos) < 0.3 ? 'middle' : cos > 0 ? 'start' : 'end'
              return (
                <text
                  key={axis.key}
                  x={x}
                  y={y}
                  dy={Math.sin(a) > 0.3 ? '0.8em' : Math.sin(a) < -0.3 ? '0em' : '0.32em'}
                  textAnchor={anchor}
                  className={TICK_CLASS}
                  style={active === i ? { fill: 'var(--color-fg)' } : undefined}
                >
                  {axis.label}
                </text>
              )
            })}
          </svg>
        ) : null}

        {ready && active != null && main ? (
          <Readout
            x={point(active, main.values[axes[active].key] ?? 0)[0]}
            width={width}
            top={Math.max(0, point(active, main.values[axes[active].key] ?? 0)[1] - 40)}
            title={axes[active].label}
            rows={series.map((s) => ({ label: s.label, value: fmt(s.values[axes[active].key] ?? 0), tone: s.tone ?? 'accent', muted: s.muted }))}
          />
        ) : null}

        <DataTable
          caption={label}
          columns={['', ...series.map((s) => s.label)]}
          rows={axes.map((axis) => [axis.label, ...series.map((s) => fmt(s.values[axis.key] ?? 0))])}
        />
      </ChartFrame>

      {(legend ?? series.length > 1) ? (
        <Legend
          className="mt-2 justify-center"
          items={series.map((s) => ({ label: s.label, tone: s.tone ?? 'accent', muted: s.muted, dashed: s.muted, mark: 'line' as const }))}
        />
      ) : null}
    </div>
  )
}

/** Round up to 1, 2 or 5 times a power of ten. */
function niceCeil(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value))
  const scaled = value / power
  return (scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10) * power
}
