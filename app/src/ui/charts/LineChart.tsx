import { scaleLinear } from 'd3-scale'
import { area as d3area, curveLinear, curveMonotoneX, curveStepAfter, line as d3line } from 'd3-shape'
import { useId, useMemo } from 'react'
import { formatDate, formatNumber } from '../format'
import { toneTint, toneVar, type Tone } from '../tone'
import { AXIS_PROPS, GRID_PROPS, MUTED_LINE, LABEL_CLASS, TICK_CLASS, capsKeepingUnits, compactTick, gutterFor, tickWidth, useScrub, useWidth } from './core'
import { ChartFrame, DataTable, Legend, Readout } from './parts'

export interface LinePoint {
  /** Position on the x-axis: epoch milliseconds for time series, any number otherwise. */
  x: number
  /** `null` leaves a gap in the line. */
  y: number | null
}

export interface LineSeries {
  id: string
  /** Name shown in the legend and the readout. */
  label: string
  data: LinePoint[]
  /** Colour. Give series tones in `SERIES_TONES` order. Default accent. */
  tone?: Tone
  /** A context series (last period, average): thin grey line, no fill. */
  muted?: boolean
  dashed?: boolean
}

export interface ChartBand {
  from: number
  to: number
  /** Printed inside the band: "Typical", "Target". */
  label?: string
  /** Default neutral. Use mint for an in-range band. */
  tone?: Tone
}

export interface ChartTarget {
  value: number
  /** Printed at the end of the line: "Goal 80". */
  label?: string
}

export interface LineChartProps {
  /** One series. Use `series` for several. */
  data?: LinePoint[]
  series?: LineSeries[]
  /** Accessible name: what the chart shows, in one sentence. */
  label: string
  /** Total height in pixels, axis included. Default 180. */
  height?: number
  /** Fill under the first series, fading to transparent. `AreaChart` sets this. */
  area?: boolean
  /** Colour of the single series. Default accent. */
  tone?: Tone
  curve?: 'smooth' | 'linear' | 'step'
  /** How x is spaced: `time` and `linear` by value, `index` evenly. Default: `time` for epoch values. */
  xType?: 'time' | 'linear' | 'index'
  /** `auto` pads the data's extent, `zero` starts at zero, or give `[min, max]`. */
  yDomain?: 'auto' | 'zero' | [number, number]
  /** Shaded reference range: typical, target, optimal. */
  band?: ChartBand
  /** Dashed reference line with its name. */
  target?: ChartTarget
  /** Point that carries a value label while nothing is being scrubbed. Default `last`. */
  highlight?: 'last' | 'max' | 'min' | number | false
  /** Draw a dot on every datum. Good for sparse data such as lab tests. */
  points?: boolean
  formatX?: (x: number) => string
  formatY?: (y: number) => string
  /** Appended to values in the readout: "kg". */
  unit?: string
  yTicks?: number
  showYAxis?: boolean
  showXAxis?: boolean
  /** Legend for several series. Default true when there are two or more. */
  legend?: boolean
  /** Called while scrubbing with the active point of the first series; `null` when it ends. */
  onScrub?: (point: LinePoint | null) => void
  className?: string
}

const CURVES = { smooth: curveMonotoneX, linear: curveLinear, step: curveStepAfter }

/**
 * Trend over time. One series is the point (lime, 2px, optional area); others
 * are context (thin grey). Press and slide to read values; the highlighted
 * point shows its value at rest.
 */
export function LineChart({
  data,
  series,
  label,
  height = 180,
  area = false,
  tone = 'accent',
  curve = 'smooth',
  xType,
  yDomain = 'auto',
  band,
  target,
  highlight = 'last',
  points = false,
  formatX,
  formatY,
  unit,
  yTicks = 3,
  showYAxis = true,
  showXAxis = true,
  legend,
  onScrub,
  className,
}: LineChartProps) {
  const gradientId = useId()
  const [frameRef, width] = useWidth<HTMLDivElement>()

  const all = useMemo<LineSeries[]>(
    () => series ?? [{ id: 'series', label, data: data ?? [], tone }],
    [series, data, label, tone],
  )
  const main = all.find((s) => !s.muted) ?? all[0]
  const mainData = main?.data ?? []

  const kind = xType ?? ((mainData[0]?.x ?? 0) > 1e11 ? 'time' : 'linear')
  const fmtX = formatX ?? (kind === 'time' ? (x: number) => formatDate(x, 'short') : (x: number) => formatNumber(x, { maxDecimals: 1 }))
  const fmtY = formatY ?? ((y: number) => formatNumber(y, { maxDecimals: Math.abs(y) < 100 ? 1 : 0 }))
  const fmtValue = (y: number) => (unit ? `${fmtY(y)} ${unit}` : fmtY(y))

  // ── Scales ───────────────────────────────────────────────────────────────
  const model = useMemo(() => {
    const ys = all.flatMap((s) => s.data.map((p) => p.y).filter((y): y is number => y != null))
    if (band) ys.push(band.from, band.to)
    if (target) ys.push(target.value)
    let lo = ys.length ? Math.min(...ys) : 0
    let hi = ys.length ? Math.max(...ys) : 1
    if (Array.isArray(yDomain)) [lo, hi] = yDomain
    else {
      if (yDomain === 'zero') lo = Math.min(0, lo)
      const span = hi - lo || Math.abs(hi) || 1
      hi += span * 0.1
      if (yDomain !== 'zero') lo -= span * 0.1
    }
    const y = scaleLinear().domain([lo, hi])
    if (!Array.isArray(yDomain)) y.nice(yTicks)
    const ticks = y.ticks(yTicks)
    const tickLabels = ticks.map((t) => (formatY ? formatY(t) : compactTick(t)))
    return { y, ticks, tickLabels }
  }, [all, band, target, yDomain, yTicks, formatY])

  const margin = {
    top: 30,
    right: 10,
    bottom: showXAxis ? 22 : 6,
    left: showYAxis ? gutterFor(model.tickLabels) : 6,
  }
  const plotW = Math.max(0, width - margin.left - margin.right)
  const plotH = Math.max(0, height - margin.top - margin.bottom)
  const y = model.y.copy().range([margin.top + plotH, margin.top])

  const xs = mainData.map((p) => p.x)
  const xMin = xs.length ? Math.min(...xs) : 0
  const xMax = xs.length ? Math.max(...xs) : 1
  const xScale = scaleLinear()
    .domain(kind === 'index' ? [0, Math.max(1, mainData.length - 1)] : xMin === xMax ? [xMin - 1, xMax + 1] : [xMin, xMax])
    .range([margin.left, margin.left + plotW])
  const px = (point: LinePoint, index: number) => xScale(kind === 'index' ? index : point.x)

  const linePath = (s: LineSeries) =>
    d3line<LinePoint>()
      .defined((p) => p.y != null)
      .x((p, i) => px(p, i))
      .y((p) => y(p.y as number))
      .curve(CURVES[curve])(s.data) ?? ''

  const areaPath =
    area && main
      ? (d3area<LinePoint>()
          .defined((p) => p.y != null)
          .x((p, i) => px(p, i))
          .y0(margin.top + plotH)
          .y1((p) => y(p.y as number))
          .curve(CURVES[curve])(main.data) ?? '')
      : ''

  // ── Highlight and scrub ──────────────────────────────────────────────────
  const defined = mainData.map((p, i) => ({ p, i })).filter(({ p }) => p.y != null)
  const restIndex = (() => {
    if (highlight === false || defined.length === 0) return null
    if (typeof highlight === 'number') return mainData[highlight]?.y != null ? highlight : null
    if (highlight === 'last') return defined[defined.length - 1].i
    const pick = defined.reduce((best, d) =>
      highlight === 'max' ? ((d.p.y as number) > (best.p.y as number) ? d : best) : (d.p.y as number) < (best.p.y as number) ? d : best,
    )
    return pick.i
  })()

  const scrub = useScrub({
    count: mainData.length,
    indexAt: (pointerX) => {
      let best = 0
      let distance = Infinity
      mainData.forEach((p, i) => {
        if (p.y == null) return
        const d = Math.abs(px(p, i) - pointerX)
        if (d < distance) {
          distance = d
          best = i
        }
      })
      return best
    },
    onChange: (index) => onScrub?.(index == null ? null : (mainData[index] ?? null)),
  })

  const activeIndex = scrub.active != null && mainData[scrub.active]?.y != null ? scrub.active : null
  const active = activeIndex != null ? mainData[activeIndex] : null
  const rest = activeIndex == null && restIndex != null ? mainData[restIndex] : null

  // ── X labels: as many as fit without touching, always the first and the last ──
  const xLabels = useMemo(() => {
    if (!showXAxis || mainData.length === 0 || plotW <= 0) return []
    const labels = mainData.map((p) => fmtX(p.x))
    const widest = Math.max(...labels.map(tickWidth)) + 14
    const count = Math.min(Math.max(2, Math.floor(plotW / widest)), mainData.length)
    const lastIndex = mainData.length - 1
    const candidates = new Set<number>()
    for (let k = 0; k < count; k++) candidates.add(Math.round((k * lastIndex) / Math.max(1, count - 1)))

    // Points can bunch up in time, so check real pixel positions: the first
    // label is left-aligned, the last right-aligned, the rest centred.
    const span = (i: number): [number, number] => {
      const w = tickWidth(labels[i])
      const at = px(mainData[i], i)
      if (i === 0) return [at, at + w]
      if (i === lastIndex) return [at - w, at]
      return [at - w / 2, at + w / 2]
    }
    const lastSpan = span(lastIndex)
    const kept: number[] = []
    let edge = -Infinity
    for (const i of [...candidates].sort((a, b) => a - b)) {
      const [from, to] = span(i)
      if (from < edge + 8) continue
      if (i !== lastIndex && lastIndex !== 0 && to > lastSpan[0] - 8) continue
      kept.push(i)
      edge = to
    }
    return kept.map((i) => ({ i, text: labels[i] }))
    // fmtX and px derive from values that are already dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showXAxis, mainData, plotW, margin.left, formatX, kind])

  const showLegend = legend ?? all.length > 1
  const ready = width > 0 && plotW > 0
  const mainColor = main?.muted ? MUTED_LINE : toneVar[main?.tone ?? tone]

  return (
    <div className={className}>
      <ChartFrame label={label} height={height} frameRef={frameRef} scrub={scrub.props}>
        {ready ? (
          <svg width={width} height={height} className="absolute inset-0 overflow-visible" aria-hidden>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={mainColor} stopOpacity={0.26} />
                <stop offset="100%" stopColor={mainColor} stopOpacity={0} />
              </linearGradient>
            </defs>

            {/* Reference band. */}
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
                  <text x={margin.left + 8} y={y(band.to) + 13} className={LABEL_CLASS}>
                    {capsKeepingUnits(band.label)}
                  </text>
                ) : null}
              </g>
            ) : null}

            {/* Grid and y labels. */}
            {model.ticks.map((tick, i) => (
              <g key={tick}>
                <line x1={margin.left} x2={margin.left + plotW} y1={y(tick)} y2={y(tick)} {...GRID_PROPS} />
                {showYAxis ? (
                  <text x={margin.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className={TICK_CLASS}>
                    {model.tickLabels[i]}
                  </text>
                ) : null}
              </g>
            ))}

            {/* Target line. */}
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

            {/* Area under the main series. */}
            {areaPath ? (
              <path d={areaPath} fill={`url(#${gradientId})`} className="animate-fade-in [animation-delay:250ms] [animation-duration:500ms]" style={{ transition: 'd var(--dur-slow) var(--ease-out)' }} />
            ) : null}

            {/* Context series first, the main one on top. */}
            {all
              .filter((s) => s !== main)
              .map((s) => (
                <path
                  key={s.id}
                  d={linePath(s)}
                  fill="none"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={s.dashed ? '4 4' : undefined}
                  className="animate-fade-in"
                  style={{ stroke: s.muted ? MUTED_LINE : toneVar[s.tone ?? 'accent'], transition: 'd var(--dur-slow) var(--ease-out)' }}
                />
              ))}
            {main ? (
              <path
                d={linePath(main)}
                fill="none"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={main.dashed ? undefined : 1}
                strokeDasharray={main.dashed ? '4 4' : 1}
                className={main.dashed ? 'animate-fade-in' : 'animate-draw'}
                style={{ stroke: mainColor, transition: 'd var(--dur-slow) var(--ease-out)' }}
              />
            ) : null}

            {/* A dot on every datum. */}
            {points && main
              ? main.data.map((p, i) =>
                  p.y == null ? null : (
                    <circle
                      key={i}
                      cx={px(p, i)}
                      cy={y(p.y)}
                      r={3.5}
                      className="animate-pop"
                      style={{
                        fill: mainColor,
                        stroke: 'var(--color-surface-1)',
                        strokeWidth: 2,
                        transformBox: 'fill-box',
                        transformOrigin: 'center',
                        animationDelay: `${300 + i * 30}ms`,
                      }}
                    />
                  ),
                )
              : null}

            {/* Baseline and x labels. */}
            <line x1={margin.left} x2={margin.left + plotW} y1={margin.top + plotH} y2={margin.top + plotH} {...AXIS_PROPS} />
            {xLabels.map(({ i, text }) => (
              <text
                key={i}
                x={px(mainData[i], i)}
                y={height - 6}
                textAnchor={i === 0 ? 'start' : i === mainData.length - 1 ? 'end' : 'middle'}
                className={TICK_CLASS}
                style={activeIndex === i ? { fill: 'var(--color-fg)' } : undefined}
              >
                {text}
              </text>
            ))}

            {/* Crosshair while scrubbing. */}
            {active ? (
              <line
                x1={px(active, activeIndex as number)}
                x2={px(active, activeIndex as number)}
                y1={margin.top - 4}
                y2={margin.top + plotH}
                stroke="var(--color-fg-2)"
                strokeWidth={1}
              />
            ) : null}

            {/* Marker on the active or the highlighted point. */}
            {(active ?? rest) ? (
              <g>
                {all
                  .filter((s) => s !== main && active)
                  .map((s) => {
                    const match = s.data.find((p) => p.x === active?.x)
                    return match?.y != null ? (
                      <circle
                        key={s.id}
                        cx={px(match, activeIndex as number)}
                        cy={y(match.y)}
                        r={3.5}
                        style={{ fill: s.muted ? MUTED_LINE : toneVar[s.tone ?? 'accent'], stroke: 'var(--color-ground)', strokeWidth: 2 }}
                      />
                    ) : null
                  })}
                <circle
                  cx={px((active ?? rest) as LinePoint, (activeIndex ?? restIndex) as number)}
                  cy={y(((active ?? rest) as LinePoint).y as number)}
                  r={5}
                  style={{ fill: mainColor, stroke: 'var(--color-ground)', strokeWidth: 2.5 }}
                />
              </g>
            ) : null}
          </svg>
        ) : null}

        {/* Value label on the highlighted point, at rest. */}
        {ready && rest && restIndex != null ? (
          <div
            className="pointer-events-none absolute flex h-5 -translate-x-1/2 animate-pop items-center rounded-full px-1.5 font-mono text-micro font-semibold whitespace-nowrap text-ink [animation-delay:500ms]"
            style={{
              left: Math.min(Math.max(px(rest, restIndex), 18), width - 18),
              top: Math.max(0, y(rest.y as number) - 30),
              background: mainColor,
            }}
          >
            {fmtY(rest.y as number)}
          </div>
        ) : null}

        {/* Readout while scrubbing: every series at this x. */}
        {ready && active && activeIndex != null ? (
          <Readout
            x={px(active, activeIndex)}
            width={width}
            title={fmtX(active.x)}
            rows={all
              .map((s) => {
                const match = s === main ? active : s.data.find((p) => p.x === active.x)
                return match?.y != null ? { label: s.label, value: fmtValue(match.y), tone: s.tone ?? tone, muted: s.muted } : null
              })
              .filter((row): row is NonNullable<typeof row> => row !== null)
              .map((row) => (all.length > 1 ? row : { value: row.value }))}
          />
        ) : null}

        <DataTable
          caption={label}
          columns={[kind === 'time' ? 'Date' : 'X', ...all.map((s) => s.label)]}
          rows={mainData.map((p) => [
            fmtX(p.x),
            ...all.map((s) => {
              const match = s === main ? p : s.data.find((q) => q.x === p.x)
              return match?.y != null ? fmtValue(match.y) : ''
            }),
          ])}
        />
      </ChartFrame>

      {showLegend ? (
        <Legend
          className="mt-3"
          items={all.map((s) => ({ label: s.label, tone: s.tone ?? tone, muted: s.muted, dashed: s.dashed, mark: 'line' as const }))}
        />
      ) : null}
    </div>
  )
}

/** `LineChart` with the area filled. For a single series where the amount matters as much as the trend. */
export function AreaChart(props: LineChartProps) {
  return <LineChart area {...props} />
}
