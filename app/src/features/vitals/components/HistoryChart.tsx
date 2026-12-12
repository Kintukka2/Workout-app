/**
 * The history of one marker, composed from the charts kit's own parts so it
 * looks and scrubs like every other chart.
 *
 * It exists because `LineChart` draws a series in one colour, and a marker's
 * history is read differently: the line and the earlier results are context,
 * and the latest result is lit in the colour of its status, the same colour
 * the summary above the chart and the marker's tile carry. A result out of
 * range is coral, one in range mint; lime would say nothing here.
 */
import { scaleLinear } from 'd3-scale'
import { curveLinear, line as d3line } from 'd3-shape'
import { useMemo } from 'react'
import { AXIS_PROPS, GRID_PROPS, gutterFor, TICK_CLASS, tickWidth, useScrub, useWidth } from '@/ui/charts/core'
import { ChartFrame, DataTable, Readout } from '@/ui/charts/parts'
import { formatDate } from '@/ui/format'
import { toneTint, toneVar, type Tone } from '@/ui/tone'

export interface HistoryPoint {
  /** Epoch milliseconds. */
  x: number
  y: number
  /** The status of this result: mint in range, coral out of range, neutral when it cannot be judged. */
  tone: Tone
}

export interface HistoryChartProps {
  /** Results oldest first. */
  points: HistoryPoint[]
  /** Accessible name: what the chart shows, in one sentence. */
  label: string
  /** Vertical extent, fitted to the results and the range by the caller. */
  domain: [number, number]
  /** The reference range, shaded. */
  band?: { from: number; to: number }
  height?: number
  /** An axis label. `previous` is the moment of the label drawn before it, none for the first. */
  formatX?: (x: number, previous?: number) => string
  formatY: (y: number) => string
  /** Appended to values in the readout. */
  unit?: string
  className?: string
}

/** A neutral result is shown in the primary ink: it is still the latest one. */
const colorOf = (tone: Tone): string => (tone === 'neutral' ? 'var(--color-fg)' : toneVar[tone])
const QUIET = 'var(--color-fg-2)'

export function HistoryChart({ points, label, domain, band, height = 210, formatX, formatY, unit, className }: HistoryChartProps) {
  const [frameRef, width] = useWidth<HTMLDivElement>()
  const fmtX: (x: number, previous?: number) => string = formatX ?? ((x: number) => formatDate(x, 'short'))
  const fmtValue = (y: number) => (unit ? `${formatY(y)} ${unit}` : formatY(y))

  const ticks = scaleLinear().domain(domain).ticks(3)
  const tickLabels = ticks.map(formatY)

  const margin = { top: 30, right: 10, bottom: 22, left: gutterFor(tickLabels) }
  const plotW = Math.max(0, width - margin.left - margin.right)
  const plotH = Math.max(0, height - margin.top - margin.bottom)
  const y = scaleLinear()
    .domain(domain)
    .range([margin.top + plotH, margin.top])
  const xMin = points[0]?.x ?? 0
  const xMax = points[points.length - 1]?.x ?? 1
  const x = scaleLinear()
    .domain(xMin === xMax ? [xMin - 1, xMax + 1] : [xMin, xMax])
    .range([margin.left, margin.left + plotW])

  const path =
    d3line<HistoryPoint>()
      .x((p) => x(p.x))
      .y((p) => y(p.y))
      .curve(curveLinear)(points) ?? ''

  const scrub = useScrub({
    count: points.length,
    indexAt: (pointerX) => {
      let best = 0
      let distance = Infinity
      points.forEach((p, i) => {
        const d = Math.abs(x(p.x) - pointerX)
        if (d < distance) {
          distance = d
          best = i
        }
      })
      return best
    },
  })
  const last = points.length - 1
  const active = scrub.active != null ? points[scrub.active] : undefined
  const rest = active ? undefined : points[last]
  const shown = active ?? rest

  // X labels: as many as fit without touching, always the first and the last.
  const xLabels = useMemo(() => {
    if (points.length === 0 || plotW <= 0) return []
    const widest = Math.max(...points.map((p) => tickWidth(fmtX(p.x, p.x)))) + 14
    const count = Math.min(Math.max(2, Math.floor(plotW / widest)), points.length)
    const candidates = new Set<number>()
    for (let k = 0; k < count; k++) candidates.add(Math.round((k * last) / Math.max(1, count - 1)))
    const spanOf = (i: number, text: string): [number, number] => {
      const w = tickWidth(text)
      const px = x(points[i].x)
      if (i === 0) return [px, px + w]
      if (i === last) return [px - w, px]
      return [px - w / 2, px + w / 2]
    }
    // The last label is always drawn: its room is kept clear in its longest form.
    const lastSpan = spanOf(last, fmtX(points[last].x))
    const kept: { i: number; text: string }[] = []
    let edge = -Infinity
    for (const i of [...candidates].sort((a, b) => a - b)) {
      const before = kept[kept.length - 1]
      const text = fmtX(points[i].x, before ? points[before.i].x : undefined)
      const [from, to] = spanOf(i, text)
      if (from < edge + 8) continue
      if (i !== last && last !== 0 && to > lastSpan[0] - 8) continue
      kept.push({ i, text })
      edge = to
    }
    return kept
    // fmtX and x derive from values that are already dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, plotW, margin.left, formatX])

  const ready = width > 0 && plotW > 0

  return (
    <div className={className}>
      <ChartFrame label={label} height={height} frameRef={frameRef} scrub={scrub.props}>
        {ready ? (
          <svg width={width} height={height} className="absolute inset-0 overflow-visible" aria-hidden>
            {band ? (
              <rect x={margin.left} y={y(band.to)} width={plotW} height={Math.max(0, y(band.from) - y(band.to))} rx={4} style={{ fill: toneTint.mint }} />
            ) : null}

            {ticks.map((tick, i) => (
              <g key={tick}>
                <line x1={margin.left} x2={margin.left + plotW} y1={y(tick)} y2={y(tick)} {...GRID_PROPS} />
                <text x={margin.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className={TICK_CLASS}>
                  {tickLabels[i]}
                </text>
              </g>
            ))}

            <path d={path} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} className="animate-draw" style={{ stroke: QUIET }} />

            {points.map((p, i) => (
              <circle
                key={p.x}
                cx={x(p.x)}
                cy={y(p.y)}
                r={3.5}
                className="animate-pop"
                style={{ fill: QUIET, stroke: 'var(--color-surface-1)', strokeWidth: 2, transformBox: 'fill-box', transformOrigin: 'center', animationDelay: `${300 + i * 30}ms` }}
              />
            ))}

            <line x1={margin.left} x2={margin.left + plotW} y1={margin.top + plotH} y2={margin.top + plotH} {...AXIS_PROPS} />
            {xLabels.map(({ i, text }) => (
              <text
                key={i}
                x={x(points[i].x)}
                y={height - 6}
                textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'}
                className={TICK_CLASS}
                style={scrub.active === i ? { fill: 'var(--color-fg)' } : undefined}
              >
                {text}
              </text>
            ))}

            {active ? <line x1={x(active.x)} x2={x(active.x)} y1={margin.top - 4} y2={margin.top + plotH} stroke="var(--color-fg-2)" strokeWidth={1} /> : null}

            {/* The latest result at rest, or the one under the finger: lit in the colour of its own status. */}
            {shown ? (
              <circle cx={x(shown.x)} cy={y(shown.y)} r={5} data-history-point={shown.tone} style={{ fill: colorOf(shown.tone), stroke: 'var(--color-ground)', strokeWidth: 2.5 }} />
            ) : null}
          </svg>
        ) : null}

        {ready && rest ? (
          <div
            data-history-value={rest.tone}
            className="pointer-events-none absolute flex h-5 -translate-x-1/2 animate-pop items-center rounded-full px-1.5 font-mono text-micro font-semibold whitespace-nowrap text-ink [animation-delay:500ms]"
            style={{ left: Math.min(Math.max(x(rest.x), 18), width - 18), top: Math.max(0, y(rest.y) - 30), background: colorOf(rest.tone) }}
          >
            {formatY(rest.y)}
          </div>
        ) : null}

        {ready && active ? <Readout x={x(active.x)} width={width} title={formatDate(active.x, 'medium')} rows={[{ value: fmtValue(active.y) }]} /> : null}

        <DataTable caption={label} columns={['Date', 'Result']} rows={points.map((p) => [formatDate(p.x, 'medium'), fmtValue(p.y)])} />
      </ChartFrame>
    </div>
  )
}

/**
 * A month label for a history that runs over more than one year: `MAR`,
 * `SEP`, with the year on the first label and wherever it changes. A
 * two-digit year after a month reads as a day of the month, so the year is
 * given in full and once. Pass it as `formatX`.
 */
export function monthTick(x: number, previous?: number): string {
  const date = new Date(x)
  // `month` is "March 2026": the name is cut to the three letters every other date in the app uses.
  const month = formatDate(x, 'month').slice(0, 3)
  return previous !== undefined && new Date(previous).getFullYear() === date.getFullYear() ? month : `${month} ${date.getFullYear()}`
}
