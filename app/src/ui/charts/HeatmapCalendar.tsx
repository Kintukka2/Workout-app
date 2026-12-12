import { addDays, differenceInCalendarDays, format, startOfWeek } from 'date-fns'
import { useMemo } from 'react'
import { formatDate, formatNumber, toDate, toDayString } from '../format'
import { toneVar, type Tone } from '../tone'
import { useToday } from '../useToday'
import { TICK_CLASS, useScrub, useWidth } from './core'
import { ChartFrame, DataTable, Readout } from './parts'

export interface HeatmapCalendarProps {
  /** Value per local day (`YYYY-MM-DD`): sets, minutes, volume. Missing days count as zero. */
  data: Readonly<Record<string, number | undefined>>
  /** Accessible name: "Training days, last 20 weeks". */
  label: string
  /** Last day shown. Default: today. */
  to?: string
  /** Number of week columns. Default: as many as fit the width, up to 26. */
  weeks?: number
  /** 0 Sunday, 1 Monday. Default 1. */
  weekStartsOn?: 0 | 1
  /** Value drawn at full strength. Default: the largest value in view. */
  max?: number
  tone?: Tone
  /** Text for a day's value in the readout: `(v) => `${v} sets``. */
  formatValue?: (value: number) => string
  /** Show the "less to more" scale under the grid. Default true. */
  scale?: boolean
  /** Called with the day under the finger; `null` when scrubbing ends. */
  onScrub?: (day: string | null) => void
  className?: string
}

const GAP = 3
const GUTTER = 18
const HEADER = 16
const LEVELS = [0.3, 0.52, 0.76, 1]

/**
 * Dot-matrix consistency grid: one dot per day, a column per week, brighter
 * for more. Shows rhythm and gaps at a glance. Slide across it to read a day.
 */
export function HeatmapCalendar({
  data,
  label,
  to,
  weeks,
  weekStartsOn = 1,
  max,
  tone = 'accent',
  formatValue,
  scale = true,
  onScrub,
  className,
}: HeatmapCalendarProps) {
  const [frameRef, width] = useWidth<HTMLDivElement>()
  const fmt = formatValue ?? ((v: number) => formatNumber(v, { maxDecimals: 1 }))
  const today = useToday()
  const endKey = to ?? today

  const columns = weeks ?? Math.max(6, Math.min(26, Math.floor((width - GUTTER + GAP) / (13 + GAP))))
  const cell = Math.max(6, Math.min(16, (width - GUTTER - GAP * (columns - 1)) / columns))
  const height = HEADER + cell * 7 + GAP * 6

  const grid = useMemo(() => {
    const end = toDate(endKey)
    const lastWeekStart = startOfWeek(end, { weekStartsOn })
    const first = addDays(lastWeekStart, -(columns - 1) * 7)
    const days: { key: string; date: Date; col: number; row: number; value: number; future: boolean }[] = []
    for (let col = 0; col < columns; col++) {
      for (let row = 0; row < 7; row++) {
        const date = addDays(first, col * 7 + row)
        const key = toDayString(date)
        days.push({ key, date, col, row, value: data[key] ?? 0, future: differenceInCalendarDays(date, end) > 0 })
      }
    }
    const top = max ?? Math.max(1e-9, ...days.map((d) => d.value))
    // A month label sits over the first column that starts in that month.
    const months: { col: number; text: string }[] = []
    for (let col = 0; col < columns; col++) {
      const date = addDays(first, col * 7)
      const previous = col > 0 ? addDays(first, (col - 1) * 7) : null
      if (!previous || previous.getMonth() !== date.getMonth()) months.push({ col, text: format(date, 'MMM') })
    }
    return { days, top, months, first }
  }, [data, endKey, columns, weekStartsOn, max])

  const x = (col: number) => GUTTER + col * (cell + GAP)
  const y = (row: number) => HEADER + row * (cell + GAP)

  const scrub = useScrub({
    count: grid.days.length,
    indexAt: (px, py) => {
      const col = Math.min(columns - 1, Math.max(0, Math.floor((px - GUTTER + GAP / 2) / (cell + GAP))))
      const row = Math.min(6, Math.max(0, Math.floor((py - HEADER + GAP / 2) / (cell + GAP))))
      return col * 7 + row
    },
    onChange: (index) => onScrub?.(index == null ? null : (grid.days[index]?.key ?? null)),
  })
  const active = scrub.active != null ? grid.days[scrub.active] : null
  const activeDay = active && !active.future ? active : null

  const color = toneVar[tone]
  const strength = (value: number) => {
    if (value <= 0) return 0
    const ratio = Math.min(1, value / grid.top)
    return LEVELS[Math.min(LEVELS.length - 1, Math.floor(ratio * LEVELS.length - 1e-9))]
  }
  const weekdayLabels = [0, 2, 4].map((row) => ({ row, text: format(addDays(grid.first, row), 'EEEEE') }))
  const ready = width > 0

  return (
    <div className={className}>
      <ChartFrame label={label} height={ready ? height : 120} frameRef={frameRef} scrub={scrub.props}>
        {ready ? (
          <svg width={width} height={height} className="absolute inset-0 overflow-visible" aria-hidden>
            {grid.months.map(({ col, text }, i) =>
              // Skip a label that would run into the next one.
              grid.months[i + 1] && grid.months[i + 1].col - col < 3 ? null : (
                <text key={col} x={x(col)} y={9} className={TICK_CLASS}>
                  {text}
                </text>
              ),
            )}
            {weekdayLabels.map(({ row, text }) => (
              <text key={row} x={0} y={y(row) + cell / 2} dy="0.34em" className={TICK_CLASS}>
                {text}
              </text>
            ))}
            {grid.days.map((day) => {
              if (day.future) return null
              const level = strength(day.value)
              const isToday = day.key === endKey
              const isActive = activeDay?.key === day.key
              return (
                <circle
                  key={day.key}
                  cx={x(day.col) + cell / 2}
                  cy={y(day.row) + cell / 2}
                  r={cell / 2 - (isToday || isActive ? 1 : 0.25)}
                  className="animate-fade-in"
                  style={{
                    fill: level > 0 ? color : 'rgb(255 255 255 / 0.07)',
                    fillOpacity: level > 0 ? level : 1,
                    stroke: isActive ? 'var(--color-fg)' : isToday ? 'var(--color-fg-2)' : 'none',
                    strokeWidth: isActive ? 1.5 : 1,
                    animationDelay: `${day.col * 14}ms`,
                  }}
                />
              )
            })}
          </svg>
        ) : null}

        {ready && activeDay ? (
          <Readout
            x={x(activeDay.col) + cell / 2}
            width={width}
            top={Math.max(0, y(activeDay.row) - 34)}
            title={formatDate(activeDay.date, 'weekday')}
            rows={[{ value: activeDay.value > 0 ? fmt(activeDay.value) : 'Rest' }]}
          />
        ) : null}

        <DataTable
          caption={label}
          columns={['Day', 'Value']}
          rows={grid.days.filter((d) => d.value > 0).map((d) => [formatDate(d.date, 'medium'), fmt(d.value)])}
        />
      </ChartFrame>

      {scale ? (
        <div aria-hidden className="mt-3 flex items-center justify-end gap-1.5">
          <span className="tick mr-0.5">Less</span>
          <span className="size-2 rounded-full bg-white/7" />
          {LEVELS.map((level) => (
            <span key={level} className="size-2 rounded-full" style={{ background: color, opacity: level }} />
          ))}
          <span className="tick ml-0.5">More</span>
        </div>
      ) : null}
    </div>
  )
}
