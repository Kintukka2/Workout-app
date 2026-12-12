/**
 * Time chart for body data, composed from the charts kit's own parts so it
 * looks and scrubs like every other chart.
 *
 * It exists because body data needs three things `LineChart` does not do:
 * series that are measured on different days (impedance scans and DEXA
 * scans), a dot on every reading of every series (scans are sparse, so each
 * one should show), and readings drawn as dots under a trend line (the scale
 * weight under its smoothed trend).
 */
import { scaleLinear } from 'd3-scale'
import { area as d3area, curveLinear, curveMonotoneX, line as d3line } from 'd3-shape'
import { useId, useMemo } from 'react'
import { AXIS_PROPS, compactTick, GRID_PROPS, gutterFor, MUTED_LINE, TICK_CLASS, tickWidth, useScrub, useWidth } from '@/ui/charts/core'
import { ChartFrame, DataTable, Legend, Readout } from '@/ui/charts/parts'
import { formatDate, formatNumber } from '@/ui/format'
import { toneTint, toneVar, type Tone } from '@/ui/tone'

export interface TrendPoint {
  /** Epoch milliseconds. */
  x: number
  y: number
}

export interface TrendSeries {
  id: string
  /** Name in the legend and the readout. */
  label: string
  data: TrendPoint[]
  /** Give tones in `SERIES_TONES` order. Default accent. */
  tone?: Tone
  /** Context series: grey. */
  muted?: boolean
  /** Connect the points. Default true. */
  line?: boolean
  /** A dot on every point. Default false. */
  dots?: boolean
  /** Draw the dots as rings: a second way, besides colour, to tell two series apart. */
  hollow?: boolean
  dashed?: boolean
}

export interface TrendChartProps {
  series: TrendSeries[]
  /** Accessible name: what the chart shows, in one sentence. */
  label: string
  height?: number
  /** Fill under the first series. */
  area?: boolean
  curve?: 'smooth' | 'linear'
  unit?: string
  formatY?: (y: number) => string
  /**
   * An axis label. `previous` is the moment of the label drawn before it
   * (none for the first), so a label can leave out what the one before
   * already said: see `monthTick`.
   */
  formatX?: (x: number, previous?: number) => string
  /** The date in the readout and the table, when the axis labels are too short for it. Default `formatX`. */
  formatReadoutX?: (x: number) => string
  /** Shaded reference range. */
  band?: { from: number; to: number; label?: string; tone?: Tone }
  /** Dashed reference line with its name. */
  target?: { value: number; label?: string }
  /** Label the last point of the first series while nothing is scrubbed. Default true. */
  highlightLast?: boolean
  /** Default: shown for two or more series. */
  legend?: boolean
  /** Called while scrubbing with the time under the finger; `null` when it ends. */
  onScrub?: (x: number | null) => void
  className?: string
}

const colorOf = (series: TrendSeries): string => (series.muted ? MUTED_LINE : toneVar[series.tone ?? 'accent'])

/**
 * A month label for a long time axis: `MAR`, `MAY`, with the year on the first
 * label and wherever it changes (`MAR 2026`, `JAN 2027`). A two-digit year
 * after a month reads as a day of the month, so the year is given in full and
 * once. Pass it as `formatX`.
 */
export function monthTick(x: number, previous?: number): string {
  const date = new Date(x)
  // `month` is "March 2026": the name is cut to the three letters every other date in the app uses.
  const month = formatDate(x, 'month').slice(0, 3)
  return previous !== undefined && new Date(previous).getFullYear() === date.getFullYear() ? month : `${month} ${date.getFullYear()}`
}

export function TrendChart({
  series,
  label,
  height = 200,
  area = false,
  curve = 'smooth',
  unit,
  formatY,
  formatX,
  formatReadoutX,
  band,
  target,
  highlightLast = true,
  legend,
  onScrub,
  className,
}: TrendChartProps) {
  const gradientId = useId()
  const [frameRef, width] = useWidth<HTMLDivElement>()
  const main = series.find((s) => !s.muted && s.data.length > 0) ?? series[0]

  const fmtX: (x: number, previous?: number) => string = formatX ?? ((x: number) => formatDate(x, 'short'))
  const fmtY = formatY ?? ((y: number) => formatNumber(y, { maxDecimals: Math.abs(y) < 100 ? 1 : 0 }))
  const fmtValue = (y: number) => (!unit ? fmtY(y) : unit === '%' ? `${fmtY(y)}%` : `${fmtY(y)} ${unit}`)
  const fmtAt = formatReadoutX ?? ((x: number) => fmtX(x))

  const model = useMemo(() => {
    const ys = series.flatMap((s) => s.data.map((p) => p.y))
    if (band) ys.push(band.from, band.to)
    if (target) ys.push(target.value)
    let lo = ys.length ? Math.min(...ys) : 0
    let hi = ys.length ? Math.max(...ys) : 1
    const span = hi - lo || Math.abs(hi) * 0.1 || 1
    lo -= span * 0.12
    hi += span * 0.12
    const y = scaleLinear().domain([lo, hi]).nice(3)
    const ticks = y.ticks(3)
    const tickLabels = ticks.map((t) => (formatY ? formatY(t) : compactTick(t)))
    // Every moment that has a reading in any series, oldest first.
    const xs = [...new Set(series.flatMap((s) => s.data.map((p) => p.x)))].sort((a, b) => a - b)
    return { y, ticks, tickLabels, xs }
  }, [series, band, target, formatY])

  const margin = { top: 30, right: 12, bottom: 22, left: gutterFor(model.tickLabels) }
  const plotW = Math.max(0, width - margin.left - margin.right)
  const plotH = Math.max(0, height - margin.top - margin.bottom)
  const y = model.y.copy().range([margin.top + plotH, margin.top])
  const { xs } = model
  const xMin = xs[0] ?? 0
  const xMax = xs[xs.length - 1] ?? 1
  const x = scaleLinear()
    .domain(xMin === xMax ? [xMin - 1, xMax + 1] : [xMin, xMax])
    .range([margin.left, margin.left + plotW])

  const shape = curve === 'smooth' ? curveMonotoneX : curveLinear
  const linePath = (s: TrendSeries) =>
    d3line<TrendPoint>()
      .x((p) => x(p.x))
      .y((p) => y(p.y))
      .curve(shape)(s.data) ?? ''
  const areaPath =
    area && main && main.line !== false && main.data.length > 1
      ? (d3area<TrendPoint>()
          .x((p) => x(p.x))
          .y0(margin.top + plotH)
          .y1((p) => y(p.y))
          .curve(shape)(main.data) ?? '')
      : ''

  const scrub = useScrub({
    count: xs.length,
    indexAt: (pointerX) => {
      let best = 0
      let distance = Infinity
      xs.forEach((value, index) => {
        const d = Math.abs(x(value) - pointerX)
        if (d < distance) {
          distance = d
          best = index
        }
      })
      return best
    },
    // The kit reports a change from inside its own state update; hand it on once that update is done.
    onChange: (index) => queueMicrotask(() => onScrub?.(index == null ? null : (xs[index] ?? null))),
  })
  const activeX = scrub.active != null ? xs[scrub.active] : undefined
  const at = (s: TrendSeries, value: number | undefined) => (value === undefined ? undefined : s.data.find((p) => p.x === value))
  const rest = activeX === undefined && highlightLast && main ? main.data[main.data.length - 1] : undefined

  // X labels: as many as fit without touching, always the first and the last.
  const xLabels = useMemo(() => {
    if (xs.length === 0 || plotW <= 0) return []
    const last = xs.length - 1
    // How many fit is judged with each label in its short form (as if the one before it were its own moment).
    const widest = Math.max(...xs.map((value) => tickWidth(fmtX(value, value)))) + 14
    const count = Math.min(Math.max(2, Math.floor(plotW / widest)), xs.length)
    const candidates = new Set<number>()
    for (let k = 0; k < count; k++) candidates.add(Math.round((k * last) / Math.max(1, count - 1)))
    const spanOf = (i: number, text: string): [number, number] => {
      const w = tickWidth(text)
      const px = x(xs[i])
      if (i === 0) return [px, px + w]
      if (i === last) return [px - w, px]
      return [px - w / 2, px + w / 2]
    }
    // The last label is always drawn: its room is kept clear in its longest form.
    const lastSpan = spanOf(last, fmtX(xs[last]))
    const kept: { i: number; text: string }[] = []
    let edge = -Infinity
    for (const i of [...candidates].sort((a, b) => a - b)) {
      const before = kept[kept.length - 1]
      const text = fmtX(xs[i], before ? xs[before.i] : undefined)
      const [from, to] = spanOf(i, text)
      if (from < edge + 8) continue
      if (i !== last && last !== 0 && to > lastSpan[0] - 8) continue
      kept.push({ i, text })
      edge = to
    }
    return kept
    // fmtX and x derive from values that are already dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [xs, plotW, margin.left, formatX])

  const showLegend = legend ?? series.filter((s) => s.data.length > 0).length > 1
  const ready = width > 0 && plotW > 0
  const mainColor = main ? colorOf(main) : toneVar.accent
  const dotCount = series.reduce((sum, s) => sum + (s.dots ? s.data.length : 0), 0)

  return (
    <div className={className}>
      <ChartFrame label={label} height={height} frameRef={frameRef} scrub={scrub.props}>
        {ready ? (
          <svg width={width} height={height} className="absolute inset-0 overflow-visible" aria-hidden>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={mainColor} stopOpacity={0.24} />
                <stop offset="100%" stopColor={mainColor} stopOpacity={0} />
              </linearGradient>
            </defs>

            {band ? (
              <g>
                <rect
                  x={margin.left}
                  y={y(band.to)}
                  width={plotW}
                  height={Math.max(0, y(band.from) - y(band.to))}
                  rx={4}
                  style={{ fill: band.tone && band.tone !== 'neutral' ? toneTint[band.tone] : 'rgb(255 255 255 / 0.05)' }}
                />
                {band.label ? (
                  <text x={margin.left + 8} y={y(band.to) + 13} className={TICK_CLASS}>
                    {band.label}
                  </text>
                ) : null}
              </g>
            ) : null}

            {model.ticks.map((tick, i) => (
              <g key={tick}>
                <line x1={margin.left} x2={margin.left + plotW} y1={y(tick)} y2={y(tick)} {...GRID_PROPS} />
                <text x={margin.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className={TICK_CLASS}>
                  {model.tickLabels[i]}
                </text>
              </g>
            ))}

            {target ? (
              <g>
                <line x1={margin.left} x2={margin.left + plotW} y1={y(target.value)} y2={y(target.value)} stroke="var(--color-fg-2)" strokeWidth={1.5} strokeDasharray="6 4" />
                {target.label ? (
                  <text x={margin.left + plotW} y={y(target.value) - 6} textAnchor="end" className={TICK_CLASS}>
                    {target.label}
                  </text>
                ) : null}
              </g>
            ) : null}

            {areaPath ? <path d={areaPath} fill={`url(#${gradientId})`} className="animate-fade-in [animation-delay:250ms] [animation-duration:500ms]" /> : null}

            {/* Context series first, the main one on top. */}
            {[...series.filter((s) => s !== main), ...(main ? [main] : [])].map((s) => {
              const color = colorOf(s)
              const isMain = s === main
              return (
                <g key={s.id}>
                  {s.line !== false && s.data.length > 1 ? (
                    <path
                      d={linePath(s)}
                      fill="none"
                      strokeWidth={isMain ? 2 : 1.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      pathLength={isMain && !s.dashed ? 1 : undefined}
                      strokeDasharray={s.dashed ? '4 4' : isMain ? 1 : undefined}
                      className={isMain && !s.dashed ? 'animate-draw' : 'animate-fade-in'}
                      style={{ stroke: color }}
                    />
                  ) : null}
                  {s.dots
                    ? s.data.map((p, i) => (
                        <circle
                          key={p.x}
                          cx={x(p.x)}
                          cy={y(p.y)}
                          r={s.line === false ? 2 : s.hollow ? 3.25 : 3.5}
                          className={dotCount <= 60 ? 'animate-pop' : 'animate-fade-in'}
                          style={{
                            // A ring is the surface inside a stroke of the series colour; a dot is the colour inside a rim of surface.
                            fill: s.hollow ? 'var(--color-surface-1)' : color,
                            stroke: s.hollow ? color : s.line === false ? undefined : 'var(--color-surface-1)',
                            strokeWidth: s.hollow ? 1.5 : s.line === false ? 0 : 2,
                            transformBox: 'fill-box',
                            transformOrigin: 'center',
                            animationDelay: dotCount <= 60 ? `${250 + i * 30}ms` : undefined,
                          }}
                        />
                      ))
                    : null}
                </g>
              )
            })}

            <line x1={margin.left} x2={margin.left + plotW} y1={margin.top + plotH} y2={margin.top + plotH} {...AXIS_PROPS} />
            {xLabels.map(({ i, text }) => (
              <text
                key={i}
                x={x(xs[i])}
                y={height - 6}
                textAnchor={i === 0 ? 'start' : i === xs.length - 1 ? 'end' : 'middle'}
                className={TICK_CLASS}
                style={scrub.active === i ? { fill: 'var(--color-fg)' } : undefined}
              >
                {text}
              </text>
            ))}

            {activeX !== undefined ? (
              <g>
                <line x1={x(activeX)} x2={x(activeX)} y1={margin.top - 4} y2={margin.top + plotH} stroke="var(--color-fg-2)" strokeWidth={1} />
                {series.map((s) => {
                  const point = at(s, activeX)
                  return point ? <circle key={s.id} cx={x(point.x)} cy={y(point.y)} r={5} style={{ fill: colorOf(s), stroke: 'var(--color-ground)', strokeWidth: 2.5 }} /> : null
                })}
              </g>
            ) : rest ? (
              <circle
                cx={x(rest.x)}
                cy={y(rest.y)}
                r={main?.hollow ? 4.5 : 5}
                style={main?.hollow ? { fill: 'var(--color-surface-1)', stroke: mainColor, strokeWidth: 2 } : { fill: mainColor, stroke: 'var(--color-ground)', strokeWidth: 2.5 }}
              />
            ) : null}
          </svg>
        ) : null}

        {ready && rest ? (
          <div
            className="pointer-events-none absolute flex h-5 -translate-x-1/2 animate-pop items-center rounded-full px-1.5 font-mono text-micro font-semibold whitespace-nowrap text-ink [animation-delay:500ms]"
            style={{ left: Math.min(Math.max(x(rest.x), 18), width - 18), top: Math.max(0, y(rest.y) - 30), background: mainColor }}
          >
            {fmtY(rest.y)}
          </div>
        ) : null}

        {ready && activeX !== undefined ? (
          <Readout
            x={x(activeX)}
            width={width}
            title={fmtAt(activeX)}
            rows={series
              .map((s) => {
                const point = at(s, activeX)
                return point ? { label: s.label, value: fmtValue(point.y), tone: s.tone ?? ('accent' as Tone), muted: s.muted } : null
              })
              .filter((row): row is NonNullable<typeof row> => row !== null)}
          />
        ) : null}

        <DataTable
          caption={label}
          columns={['Date', ...series.map((s) => s.label)]}
          rows={xs.map((value) => [
            fmtAt(value),
            ...series.map((s) => {
              const point = at(s, value)
              return point ? fmtValue(point.y) : ''
            }),
          ])}
        />
      </ChartFrame>

      {showLegend ? (
        <Legend
          className="mt-3"
          items={series
            .filter((s) => s.data.length > 0)
            .map((s) => ({ label: s.label, tone: s.tone ?? 'accent', muted: s.muted, dashed: s.dashed, mark: s.line === false ? ('dot' as const) : ('line' as const) }))}
        />
      ) : null}
    </div>
  )
}
