import {
  addDays,
  addMonths,
  endOfMonth,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cn } from './cn'
import { toDate, toDayString } from './format'
import { haptics } from './haptics'
import { IconButton } from './IconButton'
import { useToday } from './useToday'

/**
 * What a day carries. `done` a lime dot (trained, logged), `planned` a hollow
 * dot (scheduled), a number from 0 to 1 a lime fill of that strength (volume,
 * intensity).
 */
export type DayMark = 'done' | 'planned' | number

/** Marks keyed by local day, `YYYY-MM-DD`. */
export type DayMarks = Readonly<Record<string, DayMark | undefined>>

function MarkDot({ mark, inverted }: { mark: DayMark | undefined; inverted?: boolean }) {
  if (mark === 'done') return <span className={cn('block size-1 rounded-full', inverted ? 'bg-ink' : 'bg-accent')} />
  if (mark === 'planned') return <span className={cn('block size-1 rounded-full border', inverted ? 'border-ink' : 'border-fg-2')} />
  return <span className="block size-1" />
}

export interface WeekStripProps {
  /** Selected day, `YYYY-MM-DD`. */
  value: string
  onChange: (day: string) => void
  /** Any day of the week to show. Default: the week of `value`. */
  week?: string
  /** 0 Sunday, 1 Monday. Default 1. */
  weekStartsOn?: 0 | 1
  marks?: DayMarks
  /** The current day. Default: now. Shown in lime. */
  today?: string
  className?: string
}

/** Seven days in a row: pick a day of the week, see which ones have something. */
export function WeekStrip({ value, onChange, week, weekStartsOn = 1, marks, today, className }: WeekStripProps) {
  const now = useToday()
  const todayKey = today ?? now
  const days = useMemo(() => {
    const start = startOfWeek(toDate(week ?? value), { weekStartsOn })
    return Array.from({ length: 7 }, (_, i) => addDays(start, i))
  }, [week, value, weekStartsOn])

  return (
    <div role="radiogroup" aria-label="Day" className={cn('grid grid-cols-7 gap-1.5', className)}>
      {days.map((date) => {
        const key = toDayString(date)
        const selected = key === value
        const isToday = key === todayKey
        const mark = marks?.[key]
        const strength = typeof mark === 'number' ? Math.min(1, Math.max(0, mark)) : null
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={format(date, 'EEEE d MMMM') + (isToday ? ', today' : '')}
            onClick={() => {
              if (selected) return
              haptics.select()
              onChange(key)
            }}
            className={cn(
              'press hl flex h-[68px] min-w-0 flex-col items-center justify-center gap-1 rounded-md border',
              selected ? 'border-transparent bg-fg text-ink' : 'border-line bg-surface-1 text-fg active:bg-surface-3',
            )}
            style={
              !selected && strength != null && strength > 0
                ? { background: `color-mix(in oklab, var(--color-accent) ${Math.round(8 + strength * 26)}%, var(--color-surface-1))` }
                : undefined
            }
          >
            <span className={cn('font-mono text-micro leading-none font-medium tracking-[0.06em] uppercase', selected ? 'text-ink/70' : 'text-fg-2')}>
              {format(date, 'EEE')}
            </span>
            <span className={cn('display text-xl leading-none', !selected && isToday && 'text-accent')}>{format(date, 'd')}</span>
            <MarkDot mark={mark} inverted={selected} />
          </button>
        )
      })}
    </div>
  )
}

export interface CalendarProps {
  /** Selected day, `YYYY-MM-DD`. Omit for a read-only calendar. */
  value?: string | null
  onChange?: (day: string) => void
  /** Any day of the month to show. Controlled when given with `onMonthChange`. */
  month?: string
  onMonthChange?: (month: string) => void
  weekStartsOn?: 0 | 1
  marks?: DayMarks
  /** Earliest and latest selectable days. */
  min?: string
  max?: string
  today?: string
  className?: string
}

/**
 * Month grid of round days. Marks show what happened on each day; today is
 * lime; the selected day wears a ring so its mark stays visible.
 */
export function Calendar({ value, onChange, month, onMonthChange, weekStartsOn = 1, marks, min, max, today, className }: CalendarProps) {
  const now = useToday()
  const todayKey = today ?? now
  const [internalMonth, setInternalMonth] = useState(() => toDayString(startOfMonth(toDate(month ?? value ?? todayKey))))
  const shownMonth = startOfMonth(toDate(month ?? internalMonth))

  const go = (delta: number) => {
    const next = toDayString(addMonths(shownMonth, delta))
    haptics.select()
    setInternalMonth(next)
    onMonthChange?.(next)
  }

  const weeks = useMemo(() => {
    const first = startOfWeek(shownMonth, { weekStartsOn })
    const last = endOfMonth(shownMonth)
    const rows: Date[][] = []
    for (let cursor = first; cursor <= last; cursor = addDays(cursor, 7)) {
      rows.push(Array.from({ length: 7 }, (_, i) => addDays(cursor, i)))
    }
    return rows
  }, [shownMonth, weekStartsOn])

  const weekdayLabels = weeks[0].map((date) => format(date, 'EEEEE'))
  const canGoBack = !min || toDayString(shownMonth) > min
  const canGoForward = !max || toDayString(endOfMonth(shownMonth)) < max

  return (
    <div className={className}>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="heading text-xl leading-6" aria-live="polite">
          {format(shownMonth, 'MMMM')} <span className="text-fg-2">{format(shownMonth, 'yyyy')}</span>
        </h3>
        <div className="-mr-2 flex">
          <IconButton label="Previous month" size="sm" disabled={!canGoBack} onClick={() => go(-1)} haptic={false}>
            <ChevronLeft />
          </IconButton>
          <IconButton label="Next month" size="sm" disabled={!canGoForward} onClick={() => go(1)} haptic={false}>
            <ChevronRight />
          </IconButton>
        </div>
      </div>

      <div role="grid" aria-label={format(shownMonth, 'MMMM yyyy')}>
        <div role="row" className="mb-1 grid grid-cols-7">
          {weekdayLabels.map((letter, i) => (
            <span key={i} role="columnheader" className="tick text-center">
              {letter}
            </span>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={toDayString(week[0])} role="row" className="grid grid-cols-7">
            {week.map((date) => {
              const key = toDayString(date)
              if (!isSameMonth(date, shownMonth)) return <span key={key} role="gridcell" />
              const mark = marks?.[key]
              const strength = typeof mark === 'number' ? Math.min(1, Math.max(0, mark)) : null
              const selected = key === value
              const isToday = key === todayKey
              const outOfRange = (min != null && key < min) || (max != null && key > max)
              const interactive = Boolean(onChange) && !outOfRange
              // From a medium fill upward the dark ink reads better than the light one.
              const strong = strength != null && strength > 0.3
              const content = (
                <span
                  className={cn(
                    'relative grid size-10 place-items-center rounded-full text-sm tabular-nums',
                    'transition-[background-color,box-shadow] duration-(--dur-base) ease-out',
                    strong ? 'font-semibold text-ink' : isToday ? 'font-semibold text-accent' : 'text-fg',
                    selected && 'shadow-[0_0_0_1.5px_var(--color-fg)]',
                    outOfRange && 'opacity-30',
                  )}
                  style={
                    strength != null && strength > 0
                      ? { background: `color-mix(in oklab, var(--color-accent) ${Math.round(16 + strength * 84)}%, var(--color-surface-2))` }
                      : undefined
                  }
                >
                  {format(date, 'd')}
                  <span className="absolute bottom-1 left-1/2 -translate-x-1/2">
                    <MarkDot mark={typeof mark === 'number' ? undefined : mark} />
                  </span>
                </span>
              )
              return (
                <div key={key} role="gridcell" aria-selected={selected || undefined} className="grid h-12 place-items-center">
                  {interactive ? (
                    <button
                      type="button"
                      aria-label={format(date, 'EEEE d MMMM') + (isToday ? ', today' : '')}
                      aria-pressed={selected}
                      onClick={() => {
                        haptics.select()
                        onChange?.(key)
                      }}
                      className="press grid size-12 place-items-center rounded-full"
                    >
                      {content}
                    </button>
                  ) : (
                    content
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
