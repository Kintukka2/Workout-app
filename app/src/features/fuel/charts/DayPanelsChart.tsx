/**
 * Daily values over a run of days, in one or more stacked panels that share
 * the day axis. Built from the charts kit's own parts (axis and grid look,
 * scrubbing, readout, legend, table twin), so it reads like every other chart
 * in the app.
 *
 * Why a feature chart: the kit's bar chart takes one target for the whole
 * range, while a day's target can differ from the next (training and rest
 * days, targets changed mid-range). And intake against weight needs two
 * measures on one time axis, which is two panels, never two y-scales on one
 * plot.
 */
import { scaleLinear, type ScaleLinear } from 'd3-scale'
import { area as d3area, curveMonotoneX, line as d3line } from 'd3-shape'
import { useId, useMemo } from 'react'
import type { Day } from '@/data/types'
import { AXIS_PROPS, compactTick, GRID_PROPS, gutterFor, MUTED, MUTED_LINE, TICK_CLASS, tickWidth, useScrub, useWidth } from '@/ui/charts/core'
import { ChartFrame, DataTable, Legend, Readout, type LegendItem, type ReadoutRow } from '@/ui/charts/parts'
import { formatNumber } from '@/ui/format'
import { toneVar, type Tone } from '@/ui/tone'

export interface DaySeries {
  id: string
  /** Name in the legend, the readout and the table. */
  label: string
  /**
   * `bars` a bar per day; `line` a smooth line through the days that have a
   * value; `dots` a small mark per value (raw readings behind a trend);
   * `step` a dashed level per day (a target that can change from day to day).
   */
  kind: 'bars' | 'line' | 'dots' | 'step'
  /** One value per day; `null` where there is none. */
  values: readonly (number | null)[]
  /** Colour of a line, or of the highlighted bar. Default accent. */
  tone?: Tone
  /** A context series: grey. */
  muted?: boolean
  /** Fill under a line, fading out. */
  area?: boolean
}

export interface DayPanel {
  id: string
  /** Mono caption at the top left of the panel. */
  title?: string
  /** Figure at the top right of the panel while nothing is being scrubbed: the latest value, an average. */
  figure?: string
  /** Height of the plot area in pixels. */
  height: number
  series: readonly DaySeries[]
  /** Appended to values in the readout. */
  unit?: string
  formatY?: (value: number) => string
  /** `zero` starts the scale at zero (amounts); `auto` fits the data (levels such as body weight). */
  domain?: 'zero' | 'auto'
  yTicks?: number
}

export interface DayPanelsChartProps {
  days: readonly Day[]
  panels: readonly DayPanel[]
  /** Accessible name: what the chart shows, in one sentence. */
  label: string
  /** Text under a day on the axis: `Mon`, `12 Dec`. */
  formatTick: (day: Day, index: number) => string
  /** The day as the readout's title: `Sat 12 Dec`. */
  formatDay: (day: Day) => string
  /** Names the series under the chart. Default true when there are two or more. */
  legend?: boolean
  className?: string
}

const PANEL_HEAD = 20
const PANEL_GAP = 14
const AXIS_BAND = 22
const TOP = 26

interface PanelModel {
  panel: DayPanel
  y: ScaleLinear<number, number>
  ticks: number[]
  tickLabels: string[]
  top: number
  bottom: number
  format: (value: number) => string
}

/** Rounded top, square at the baseline. */
function barPath(x: number, y: number, w: number, h: number, r: number): string {
  if (h <= 0) return ''
  const radius = Math.min(r, w / 2, h)
  return `M${x} ${y + h}V${y + radius}a${radius} ${radius} 0 0 1 ${radius} ${-radius}h${w - 2 * radius}a${radius} ${radius} 0 0 1 ${radius} ${radius}V${y + h}Z`
}

export function DayPanelsChart({ days, panels, label, formatTick, formatDay, legend, className }: DayPanelsChartProps) {
  const gradientId = useId()
  const [frameRef, width] = useWidth<HTMLDivElement>()
  const count = days.length

  // ── Scales: one per panel, stacked top to bottom ────────────────────────
  const models = useMemo<PanelModel[]>(() => {
    let cursor = TOP
    return panels.map((panel) => {
      const values = panel.series.flatMap((s) => s.values.filter((v): v is number => v != null && Number.isFinite(v)))
      const format = panel.formatY ?? ((v: number) => formatNumber(v, { maxDecimals: Math.abs(v) < 100 ? 1 : 0 }))
      let lo = values.length ? Math.min(...values) : 0
      let hi = values.length ? Math.max(...values) : 1
      if (panel.domain === 'auto') {
        const span = hi - lo || Math.abs(hi) * 0.02 || 1
        lo -= span * 0.15
        hi += span * 0.15
      } else {
        lo = 0
        hi = hi * 1.08 || 1
      }
      const y = scaleLinear().domain([lo, hi]).nice(panel.yTicks ?? 3)
      const ticks = y.ticks(panel.yTicks ?? 3)
      // A panel with a caption or a figure needs a line above its plot for them.
      const top = cursor + (panel.title || panel.figure ? PANEL_HEAD : 0)
      const bottom = top + panel.height
      cursor = bottom + PANEL_GAP
      y.range([bottom, top])
      return { panel, y, ticks, tickLabels: ticks.map((t) => (panel.formatY ? panel.formatY(t) : compactTick(t))), top, bottom, format }
    })
  }, [panels])

  const last = models[models.length - 1]
  const height = (last ? last.bottom : TOP) + AXIS_BAND
  const left = gutterFor(models.flatMap((m) => m.tickLabels))
  const right = 6
  const plotW = Math.max(0, width - left - right)
  const band = count > 0 ? plotW / count : 0
  const barW = Math.max(2, Math.min(22, band * 0.62))
  const cx = (i: number) => left + band * (i + 0.5)

  // The bar that carries the highlight at rest: the latest day with a bar.
  const restIndex = useMemo(() => {
    const bars = panels.flatMap((p) => p.series).find((s) => s.kind === 'bars')
    if (!bars) return null
    for (let i = bars.values.length - 1; i >= 0; i--) if (bars.values[i] != null) return i
    return null
  }, [panels])

  const scrub = useScrub({ count, indexAt: (x) => Math.floor((x - left) / (band || 1)) })
  const active = scrub.active
  const highlighted = active ?? restIndex

  // X labels: as many as fit, the first of every nth day; the active one always shows.
  const labels = useMemo(() => days.map((day, i) => formatTick(day, i)), [days, formatTick])
  const labelStep = useMemo(() => {
    if (count === 0 || band <= 0) return 1
    const widest = Math.max(...labels.map(tickWidth)) + 8
    return Math.max(1, Math.ceil(widest / band))
  }, [labels, count, band])
  const shown = new Set<number>()
  // Count back from the last day so the most recent label is always there.
  for (let i = count - 1; i >= 0; i -= labelStep) shown.add(i)
  if (active != null && labelStep > 1) {
    for (const i of [...shown]) if (i !== active && Math.abs(i - active) < labelStep) shown.delete(i)
    shown.add(active)
  }

  const ready = width > 0 && plotW > 0
  const allSeries = panels.flatMap((panel) => panel.series)
  const showLegend = legend ?? allSeries.length > 1

  const readoutRows: ReadoutRow[] =
    active == null
      ? []
      : models.flatMap((m) =>
          m.panel.series.flatMap((s) => {
            const value = s.values[active]
            if (value == null) return []
            const row: ReadoutRow = { label: s.label, value: m.panel.unit ? `${m.format(value)} ${m.panel.unit}` : m.format(value), tone: s.tone ?? 'accent' }
            if (s.muted || s.kind === 'step' || s.kind === 'dots') row.muted = true
            return [row]
          }),
        )

  return (
    <div className={className}>
      <ChartFrame label={label} height={height} frameRef={frameRef} scrub={scrub.props}>
        {ready ? (
          <svg width={width} height={height} className="absolute inset-0 overflow-visible" aria-hidden>
            <defs>
              {models.flatMap((m) =>
                m.panel.series
                  .filter((s) => s.kind === 'line' && s.area)
                  .map((s) => (
                    <linearGradient key={s.id} id={`${gradientId}-${s.id}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={s.muted ? MUTED_LINE : toneVar[s.tone ?? 'accent']} stopOpacity={0.24} />
                      <stop offset="100%" stopColor={s.muted ? MUTED_LINE : toneVar[s.tone ?? 'accent']} stopOpacity={0} />
                    </linearGradient>
                  )),
              )}
            </defs>

            {models.map((m) => {
              const zeroBased = m.panel.domain !== 'auto'
              return (
                <g key={m.panel.id} data-panel={m.panel.id}>
                  {/* Caption and resting figure. */}
                  {m.panel.title ? (
                    <text x={left} y={m.top - 8} className={TICK_CLASS}>
                      {m.panel.title}
                    </text>
                  ) : null}
                  {m.panel.figure && active == null ? (
                    <text x={left + plotW} y={m.top - 8} textAnchor="end" className="fill-fg font-mono text-[11px] font-semibold">
                      {m.panel.figure}
                    </text>
                  ) : null}

                  {/* Grid and y labels. */}
                  {m.ticks.map((tick, i) =>
                    zeroBased && tick === 0 ? null : (
                      <g key={tick}>
                        <line x1={left} x2={left + plotW} y1={m.y(tick)} y2={m.y(tick)} {...GRID_PROPS} />
                        <text x={left - 8} y={m.y(tick)} dy="0.32em" textAnchor="end" className={TICK_CLASS}>
                          {m.tickLabels[i]}
                        </text>
                      </g>
                    ),
                  )}
                  {zeroBased ? (
                    <text x={left - 8} y={m.bottom} dy="0.32em" textAnchor="end" className={TICK_CLASS}>
                      0
                    </text>
                  ) : null}

                  {m.panel.series.map((s) => {
                    // Raw readings behind a trend are context: always grey.
                    const color = s.muted || s.kind === 'dots' ? MUTED_LINE : toneVar[s.tone ?? 'accent']

                    if (s.kind === 'bars') {
                      return (
                        <g key={s.id}>
                          {s.values.map((value, i) => {
                            if (value == null) return null
                            const h = Math.max(0, m.bottom - m.y(value))
                            const isOn = i === highlighted
                            return (
                              <path
                                key={i}
                                d={barPath(cx(i) - barW / 2, m.bottom - h, barW, h, 4)}
                                className="animate-grow-y"
                                style={{
                                  fill: isOn && !s.muted ? toneVar[s.tone ?? 'accent'] : MUTED,
                                  transformBox: 'fill-box',
                                  transformOrigin: 'bottom',
                                  animationDelay: `${Math.round((i / Math.max(1, count)) * 280)}ms`,
                                  transition: 'fill var(--dur-base) var(--ease-out)',
                                }}
                              />
                            )
                          })}
                        </g>
                      )
                    }

                    if (s.kind === 'step') {
                      // A level across each day's band, joined where consecutive days both have one.
                      let d = ''
                      let open = false
                      s.values.forEach((value, i) => {
                        if (value == null) {
                          open = false
                          return
                        }
                        const x0 = left + band * i
                        const x1 = left + band * (i + 1)
                        d += open ? `V${m.y(value)}H${x1}` : `M${x0} ${m.y(value)}H${x1}`
                        open = true
                      })
                      return (
                        <path
                          key={s.id}
                          d={d}
                          fill="none"
                          stroke="var(--color-fg-2)"
                          strokeWidth={1.5}
                          strokeDasharray="6 4"
                          className="animate-fade-in [animation-delay:300ms]"
                        />
                      )
                    }

                    if (s.kind === 'dots') {
                      return (
                        <g key={s.id} className="animate-fade-in [animation-delay:200ms]">
                          {s.values.map((value, i) => (value == null ? null : <circle key={i} cx={cx(i)} cy={m.y(value)} r={2} style={{ fill: color }} />))}
                        </g>
                      )
                    }

                    const points = s.values.map((value, i) => ({ i, value }))
                    const path =
                      d3line<{ i: number; value: number | null }>()
                        .defined((p) => p.value != null)
                        .x((p) => cx(p.i))
                        .y((p) => m.y(p.value as number))
                        .curve(curveMonotoneX)(points) ?? ''
                    const fill = s.area
                      ? (d3area<{ i: number; value: number | null }>()
                          .defined((p) => p.value != null)
                          .x((p) => cx(p.i))
                          .y0(m.bottom)
                          .y1((p) => m.y(p.value as number))
                          .curve(curveMonotoneX)(points) ?? '')
                      : ''
                    const end = [...points].reverse().find((p) => p.value != null)
                    const marker = active != null && s.values[active] != null ? { i: active, value: s.values[active] as number } : active == null ? end : undefined
                    return (
                      <g key={s.id}>
                        {fill ? <path d={fill} fill={`url(#${gradientId}-${s.id})`} className="animate-fade-in [animation-delay:250ms] [animation-duration:500ms]" /> : null}
                        <path
                          d={path}
                          fill="none"
                          strokeWidth={s.muted ? 1.5 : 2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          pathLength={1}
                          strokeDasharray={1}
                          className="animate-draw"
                          style={{ stroke: color }}
                        />
                        {marker && marker.value != null && !s.muted ? (
                          <circle cx={cx(marker.i)} cy={m.y(marker.value)} r={4.5} style={{ fill: color, stroke: 'var(--color-surface-1)', strokeWidth: 2.5 }} />
                        ) : null}
                      </g>
                    )
                  })}

                  {/* Baseline. */}
                  <line x1={left} x2={left + plotW} y1={m.bottom} y2={m.bottom} {...AXIS_PROPS} />
                </g>
              )
            })}

            {/* Day labels under the last panel. */}
            {labels.map((text, i) =>
              shown.has(i) ? (
                <text key={i} x={cx(i)} y={height - 6} textAnchor="middle" className={TICK_CLASS} style={i === active ? { fill: 'var(--color-fg)' } : undefined}>
                  {text}
                </text>
              ) : null,
            )}

            {/* Crosshair through every panel while scrubbing. */}
            {active != null && last ? <line x1={cx(active)} x2={cx(active)} y1={TOP} y2={last.bottom} stroke="var(--color-fg-2)" strokeWidth={1} /> : null}
          </svg>
        ) : null}

        {ready && active != null && days[active] ? <Readout x={cx(active)} width={width} title={formatDay(days[active] as Day)} rows={readoutRows.length > 0 ? readoutRows : [{ value: 'Nothing logged' }]} /> : null}

        <DataTable
          caption={label}
          columns={['Day', ...allSeries.map((s) => s.label)]}
          rows={days.map((day, i) => [
            formatDay(day),
            ...models.flatMap((m) =>
              m.panel.series.map((s) => {
                const value = s.values[i]
                return value == null ? '' : m.panel.unit ? `${m.format(value)} ${m.panel.unit}` : m.format(value)
              }),
            ),
          ])}
        />
      </ChartFrame>

      {showLegend ? (
        <Legend
          className="mt-3"
          items={allSeries.map((s): LegendItem => {
            const item: LegendItem = { label: s.label, mark: s.kind === 'bars' ? 'block' : s.kind === 'dots' ? 'dot' : 'line' }
            if (s.kind === 'step') {
              item.muted = true
              item.dashed = true
            } else if (s.muted || s.kind === 'dots') item.muted = true
            else item.tone = s.tone ?? 'accent'
            return item
          })}
        />
      ) : null}
    </div>
  )
}
