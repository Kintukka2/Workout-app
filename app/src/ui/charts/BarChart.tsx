import { scaleLinear } from 'd3-scale'
import { useMemo } from 'react'
import { formatNumber } from '../format'
import { toneVar, type Tone } from '../tone'
import { AXIS_PROPS, GRID_PROPS, MUTED, LABEL_CLASS, TICK_CLASS, capsKeepingUnits, compactTick, gutterFor, tickWidth, useScrub, useWidth } from './core'
import { ChartFrame, DataTable, Legend, Readout } from './parts'
import type { ChartTarget } from './LineChart'

export interface BarDatum {
  /** Category under the bar: "Mon", "W48". */
  label: string
  /** Bar height. Ignored when `parts` is given (the parts are summed). */
  value: number
  /** Stacked parts, keyed by the `stacks` definition. */
  parts?: Readonly<Record<string, number>>
  /** Longer name for the readout and the screen-reader table: "Monday 7 Dec". */
  title?: string
}

export interface BarStack {
  key: string
  label: string
  tone: Tone
}

export interface BarChartProps {
  data: BarDatum[]
  /** Accessible name: what the chart shows, in one sentence. */
  label: string
  /** Total height in pixels, axis included. Default 180. */
  height?: number
  /** The one bar in lime; the rest are muted. Default `last`. */
  highlight?: 'last' | 'max' | number | false
  /** Colour of the highlighted bar. Default accent. */
  tone?: Tone
  /** Turns the bars into stacks: parts in this order, bottom to top, with a legend. */
  stacks?: BarStack[]
  /** Dashed reference line with its name: a weekly goal. */
  target?: ChartTarget
  formatY?: (value: number) => string
  /** Appended to values in the readout. */
  unit?: string
  yTicks?: number
  /** Top of the scale. Default: the largest bar, rounded up. */
  max?: number
  showYAxis?: boolean
  /** Print the highlighted bar's value on its cap. Default true. */
  showValue?: boolean
  /** Called with the index of the bar being scrubbed; `null` when it ends. */
  onScrub?: (index: number | null) => void
  className?: string
}

/** Rounded top, square at the baseline: bars grow from one line. */
function barPath(x: number, y: number, w: number, h: number, r: number): string {
  if (h <= 0) return ''
  const radius = Math.min(r, w / 2, h)
  return `M${x} ${y + h}V${y + radius}a${radius} ${radius} 0 0 1 ${radius} ${-radius}h${w - 2 * radius}a${radius} ${radius} 0 0 1 ${radius} ${radius}V${y + h}Z`
}

/**
 * Magnitude by category. One bar is the point (lime); the rest recede. With
 * `stacks`, each bar splits into parts separated by a 2px gap. Tap or slide
 * across the bars to read them.
 */
export function BarChart({
  data,
  label,
  height = 180,
  highlight = 'last',
  tone = 'accent',
  stacks,
  target,
  formatY,
  unit,
  yTicks = 3,
  max,
  showYAxis = true,
  showValue = true,
  onScrub,
  className,
}: BarChartProps) {
  const [frameRef, width] = useWidth<HTMLDivElement>()
  const fmtY = formatY ?? ((v: number) => formatNumber(v, { maxDecimals: Math.abs(v) < 100 ? 1 : 0 }))
  const fmtValue = (v: number) => (unit ? `${fmtY(v)} ${unit}` : fmtY(v))

  const totals = useMemo(
    () => data.map((d) => (stacks && d.parts ? stacks.reduce((sum, s) => sum + (d.parts?.[s.key] ?? 0), 0) : d.value)),
    [data, stacks],
  )

  const model = useMemo(() => {
    const top = Math.max(max ?? 0, ...totals, target?.value ?? 0, 1e-9)
    const y = scaleLinear().domain([0, max ?? top * 1.08])
    if (max == null) y.nice(yTicks)
    const ticks = y.ticks(yTicks)
    return { y, ticks, tickLabels: ticks.map((t) => (formatY ? formatY(t) : compactTick(t))) }
  }, [totals, max, target, yTicks, formatY])

  const margin = { top: 28, right: 4, bottom: 22, left: showYAxis ? gutterFor(model.tickLabels) : 4 }
  const plotW = Math.max(0, width - margin.left - margin.right)
  const plotH = Math.max(0, height - margin.top - margin.bottom)
  const y = model.y.copy().range([margin.top + plotH, margin.top])
  const baseline = margin.top + plotH

  const count = data.length
  const band = count > 0 ? plotW / count : 0
  const barW = Math.max(2, Math.min(24, band * 0.62))
  const cx = (i: number) => margin.left + band * (i + 0.5)

  const restIndex =
    highlight === false || count === 0
      ? null
      : highlight === 'last'
        ? count - 1
        : highlight === 'max'
          ? totals.indexOf(Math.max(...totals))
          : Math.min(count - 1, Math.max(0, highlight))

  const scrub = useScrub({
    count,
    indexAt: (pointerX) => Math.floor((pointerX - margin.left) / (band || 1)),
    onChange: onScrub,
  })
  const activeIndex = scrub.active ?? restIndex

  // X labels: thin them out when they would collide; the active one always shows.
  const labelStep = useMemo(() => {
    if (count === 0 || band <= 0) return 1
    const widest = Math.max(...data.map((d) => tickWidth(d.label))) + 6
    return Math.max(1, Math.ceil(widest / band))
  }, [data, count, band])

  // Every nth label, plus the active one, which pushes aside any neighbour it would touch.
  const shownLabels = new Set<number>()
  for (let i = 0; i < count; i += labelStep) shownLabels.add(i)
  if (activeIndex != null && labelStep > 1) {
    for (const i of [...shownLabels]) if (i !== activeIndex && Math.abs(i - activeIndex) < labelStep) shownLabels.delete(i)
    shownLabels.add(activeIndex)
  }

  const ready = width > 0 && plotW > 0

  return (
    <div className={className}>
      <ChartFrame label={label} height={height} frameRef={frameRef} scrub={scrub.props}>
        {ready ? (
          <svg width={width} height={height} className="absolute inset-0 overflow-visible" aria-hidden>
            {model.ticks.map((tick, i) =>
              tick === 0 ? null : (
                <g key={tick}>
                  <line x1={margin.left} x2={margin.left + plotW} y1={y(tick)} y2={y(tick)} {...GRID_PROPS} />
                  {showYAxis ? (
                    <text x={margin.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className={TICK_CLASS}>
                      {model.tickLabels[i]}
                    </text>
                  ) : null}
                </g>
              ),
            )}
            {showYAxis ? (
              <text x={margin.left - 8} y={baseline} dy="0.32em" textAnchor="end" className={TICK_CLASS}>
                0
              </text>
            ) : null}

            {data.map((d, i) => {
              const isActive = i === activeIndex
              const x = cx(i) - barW / 2
              const dimmed = scrub.active != null && !isActive
              const style = {
                transformBox: 'fill-box' as const,
                transformOrigin: 'bottom',
                animationDelay: `${i * 24}ms`,
              }
              if (stacks && d.parts) {
                // Parts stack upward with a 2px gap of surface between them.
                let cursor = baseline
                const present = stacks.filter((s) => (d.parts?.[s.key] ?? 0) > 0)
                return (
                  <g key={i} className="animate-grow-y" style={{ ...style, opacity: dimmed ? 0.45 : 1, transition: 'opacity var(--dur-base) var(--ease-out)' }}>
                    {present.map((s, k) => {
                      const h = Math.max(0, baseline - y(d.parts?.[s.key] ?? 0))
                      const gap = k > 0 ? 2 : 0
                      const top = cursor - h
                      const isTop = k === present.length - 1
                      const node = isTop ? (
                        <path key={s.key} d={barPath(x, top, barW, Math.max(0, h - gap), 4)} style={{ fill: toneVar[s.tone] }} />
                      ) : (
                        <rect key={s.key} x={x} y={top} width={barW} height={Math.max(0, h - gap)} style={{ fill: toneVar[s.tone] }} />
                      )
                      cursor = top
                      return node
                    })}
                  </g>
                )
              }
              const h = Math.max(0, baseline - y(d.value))
              return (
                <path
                  key={i}
                  d={barPath(x, baseline - h, barW, h, 4)}
                  className="animate-grow-y"
                  style={{ ...style, fill: isActive ? toneVar[tone] : MUTED, transition: 'fill var(--dur-base) var(--ease-out)' }}
                />
              )
            })}

            {target ? (
              <g>
                <line
                  x1={margin.left}
                  x2={margin.left + plotW}
                  y1={y(target.value)}
                  y2={y(target.value)}
                  stroke="var(--color-fg-2)"
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />
                {target.label ? (
                  <text x={margin.left + plotW} y={y(target.value) - 6} textAnchor="end" className={LABEL_CLASS}>
                    {capsKeepingUnits(target.label)}
                  </text>
                ) : null}
              </g>
            ) : null}

            <line x1={margin.left} x2={margin.left + plotW} y1={baseline} y2={baseline} {...AXIS_PROPS} />
            {data.map((d, i) =>
              shownLabels.has(i) ? (
                <text
                  key={i}
                  x={cx(i)}
                  y={height - 6}
                  textAnchor="middle"
                  className={TICK_CLASS}
                  style={i === activeIndex ? { fill: 'var(--color-fg)' } : undefined}
                >
                  {d.label}
                </text>
              ) : null,
            )}

            {/* Value on the cap of the highlighted bar, at rest. */}
            {showValue && scrub.active == null && restIndex != null ? (
              <text
                x={cx(restIndex)}
                y={y(totals[restIndex]) - 7}
                textAnchor={restIndex === count - 1 && band < 44 ? 'end' : restIndex === 0 && band < 44 ? 'start' : 'middle'}
                dx={restIndex === count - 1 && band < 44 ? barW / 2 : restIndex === 0 && band < 44 ? -barW / 2 : 0}
                className="animate-fade-in fill-fg font-mono text-[11px] font-semibold [animation-delay:450ms]"
              >
                {fmtY(totals[restIndex])}
              </text>
            ) : null}
          </svg>
        ) : null}

        {ready && scrub.active != null && data[scrub.active] ? (
          <Readout
            x={cx(scrub.active)}
            width={width}
            title={data[scrub.active].title ?? data[scrub.active].label}
            rows={
              stacks && data[scrub.active].parts
                ? [
                    ...stacks
                      .map((s) => ({ label: s.label, value: fmtValue(data[scrub.active as number].parts?.[s.key] ?? 0), tone: s.tone }))
                      .reverse(),
                  ]
                : [{ value: fmtValue(totals[scrub.active]) }]
            }
          />
        ) : null}

        <DataTable
          caption={label}
          columns={['', ...(stacks ? stacks.map((s) => s.label) : []), stacks ? 'Total' : 'Value']}
          rows={data.map((d, i) => [
            d.title ?? d.label,
            ...(stacks ? stacks.map((s) => fmtValue(d.parts?.[s.key] ?? 0)) : []),
            fmtValue(totals[i]),
          ])}
        />
      </ChartFrame>

      {stacks ? <Legend className="mt-3" items={stacks.map((s) => ({ label: s.label, tone: s.tone, mark: 'block' as const }))} /> : null}
    </div>
  )
}
