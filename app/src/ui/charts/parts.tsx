/**
 * Shared components of the charts kit: the readout, the legend, the
 * screen-reader table and the frame every chart renders into.
 */
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { cn } from '../cn'
import { toneVar, type Tone } from '../tone'
import { MUTED_LINE, type Scrub } from './core'

// ── Readout ────────────────────────────────────────────────────────────────

export interface ReadoutRow {
  /** Series name, shown after the value when there are several rows. */
  label?: string
  value: string
  tone?: Tone
  muted?: boolean
}

export interface ReadoutProps {
  /** Horizontal anchor in pixels, relative to the chart. */
  x: number
  /** Width of the chart, to keep the readout inside it. */
  width: number
  /** What the position is: a date, a category. */
  title?: string
  rows: ReadoutRow[]
  /** Distance from the top of the chart. Default 0. */
  top?: number
}

/**
 * The value under the finger. Values lead in primary ink; the series is
 * identified by a short stroke of its colour, never by coloured text.
 */
export function Readout({ x, width, title, rows, top = 0 }: ReadoutProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(0)
  useLayoutEffect(() => {
    if (ref.current) setOwn(ref.current.offsetWidth)
  }, [title, rows])
  const left = Math.min(Math.max(0, x - own / 2), Math.max(0, width - own))

  return (
    <div
      ref={ref}
      role="status"
      className="hl-strong pointer-events-none absolute z-10 flex items-center gap-2 rounded-sm border border-line-strong bg-surface-4 px-2 py-1 whitespace-nowrap shadow-float"
      style={{ left, top, visibility: own ? 'visible' : 'hidden' }}
    >
      <div className={cn('flex', rows.length > 1 ? 'flex-col gap-0.5' : 'items-center gap-2')}>
        {rows.map((row, i) => (
          <div key={i} className="flex items-center gap-1.5">
            {rows.length > 1 || row.tone ? (
              <span
                aria-hidden
                className="h-0.5 w-2.5 rounded-full"
                style={{ background: row.muted ? MUTED_LINE : toneVar[row.tone ?? 'accent'] }}
              />
            ) : null}
            <span className="text-xs font-semibold text-fg tabular-nums">{row.value}</span>
            {row.label && rows.length > 1 ? <span className="text-[11px] text-fg-2">{row.label}</span> : null}
          </div>
        ))}
      </div>
      {title ? <span className="tick border-l border-line-strong pl-2">{title}</span> : null}
    </div>
  )
}

// ── Legend ─────────────────────────────────────────────────────────────────

export interface LegendItem {
  label: string
  tone?: Tone
  muted?: boolean
  /** Number printed after the label. */
  value?: string
  /** `line` for lines, `block` for bars and areas, `dot` for points. */
  mark?: 'line' | 'block' | 'dot'
  dashed?: boolean
}

/** Names the series. Present whenever a chart has two or more. */
export function Legend({ items, className }: { items: LegendItem[]; className?: string }) {
  return (
    <ul className={cn('flex flex-wrap gap-x-4 gap-y-1.5', className)}>
      {items.map((item) => {
        const color = item.muted ? MUTED_LINE : toneVar[item.tone ?? 'accent']
        return (
          <li key={item.label} className="flex items-center gap-1.5">
            {item.mark === 'block' ? (
              <span aria-hidden className="size-2 rounded-[2px]" style={{ background: color }} />
            ) : item.mark === 'dot' ? (
              <span aria-hidden className="size-1.5 rounded-full" style={{ background: color }} />
            ) : (
              <span
                aria-hidden
                className="h-0.5 w-3 rounded-full"
                style={item.dashed ? { backgroundImage: `linear-gradient(90deg, ${color} 55%, transparent 0)`, backgroundSize: '5px 100%' } : { background: color }}
              />
            )}
            <span className="tick">{item.label}</span>
            {item.value ? <span className="font-mono text-micro font-medium text-fg">{item.value}</span> : null}
          </li>
        )
      })}
    </ul>
  )
}

// ── Screen-reader table ────────────────────────────────────────────────────

export interface DataTableProps {
  caption: string
  columns: string[]
  rows: (string | number)[][]
}

/**
 * The table twin of a chart, for screen readers: every value a chart shows is
 * reachable without seeing or touching it.
 */
export function DataTable({ caption, columns, rows }: DataTableProps) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column} scope="col">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={j}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// ── Frame ──────────────────────────────────────────────────────────────────

export interface ChartFrameProps {
  /** Accessible name: what the chart shows and its headline, in one sentence. */
  label: string
  height: number
  className?: string
  /** The element that receives scrub events and holds the overlay. */
  children: ReactNode
  /** Spread from `useScrub().props`. */
  scrub?: Scrub['props']
  frameRef: RefObject<HTMLDivElement | null>
}

/**
 * Wrapper every chart renders into: relative box of a fixed height (so the
 * card never jumps), focusable for keyboard scrubbing, named for screen
 * readers.
 */
export function ChartFrame({ label, height, className, children, scrub, frameRef }: ChartFrameProps) {
  return (
    <div
      ref={frameRef}
      role="group"
      aria-label={label}
      className={cn('relative w-full rounded-sm outline-offset-4 select-none', className)}
      {...scrub}
      style={{ height, ...scrub?.style }}
    >
      {children}
    </div>
  )
}
