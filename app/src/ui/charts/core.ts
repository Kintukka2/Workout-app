/**
 * Shared logic of the charts kit: the axis and grid look, measuring and
 * scrubbing. Every chart is built from this and from `parts.tsx`, so the
 * axis, grid, labels and touch behaviour are the same everywhere.
 */
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react'
import { haptics } from '../haptics'

// ── Look ───────────────────────────────────────────────────────────────────

/** Mono tick label on SVG `<text>`. */
export const TICK_CLASS = 'fill-fg-2 font-mono text-[10px] font-medium tracking-[0.04em] uppercase'

/** The same mono label without the upper-casing, for text that carries a unit (see `capsKeepingUnits`). */
export const LABEL_CLASS = 'fill-fg-2 font-mono text-[10px] font-medium tracking-[0.04em]'

const UNIT_WORDS = new Set(
  'kg g mg mcg lb oz ml L l dl dL km m cm mm in ft mi kcal kJ cal bpm ms min h s fL pg ng U IU mU mIU mmol nmol pmol mol'.split(' '),
)

/**
 * Upper-case a band or target label the way the mono ticks are, but leave a
 * unit that follows a number as it is written: `Target 2,950 kcal` becomes
 * `TARGET 2,950 kcal`, and `30 – 400 µg/L` keeps its micro sign. Case carries
 * meaning in units; a word such as `sets` is not a unit and is upper-cased.
 */
export function capsKeepingUnits(text: string): string {
  let out = ''
  let last = 0
  for (const match of text.matchAll(/(\d[\d.,]*\s?)([A-Za-zµ][A-Za-z0-9µ/²³·.^-]*)/g)) {
    const token = match[2] as string
    const isUnit = UNIT_WORDS.has(token) || token.includes('/') || token.includes('µ')
    if (!isUnit) continue
    const start = (match.index ?? 0) + (match[1] as string).length
    out += text.slice(last, start).toUpperCase() + token
    last = start + token.length
  }
  return out + text.slice(last).toUpperCase()
}

/** Dotted grid line. */
export const GRID_PROPS = {
  stroke: 'var(--color-line-strong)',
  strokeWidth: 1,
  strokeDasharray: '1 4',
  strokeLinecap: 'round',
} as const

/** Solid baseline. */
export const AXIS_PROPS = { stroke: 'var(--color-line-strong)', strokeWidth: 1 } as const

/** Colour of a context series or a bar that is not the highlighted one. */
export const MUTED = 'rgb(255 255 255 / 0.16)'
export const MUTED_LINE = 'var(--color-fg-3)'

/** Approximate width of a mono tick label, for laying out axes without measuring text. */
export function tickWidth(text: string): number {
  return text.length * 6.4
}

/** Number of pixels the y-axis labels need. */
export function gutterFor(labels: string[]): number {
  return Math.ceil(Math.max(0, ...labels.map(tickWidth))) + 8
}

/** Compact default for axis numbers: 0, 250, 1.5K, 12K. */
export function compactTick(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 1_000_000) return `${trim(value / 1_000_000)}M`
  if (abs >= 10_000) return `${trim(value / 1000)}K`
  if (abs >= 1000) return `${trim(value / 1000)}K`
  return trim(value)
}

function trim(value: number): string {
  return (Math.round(value * 10) / 10).toString()
}

// ── Measuring ──────────────────────────────────────────────────────────────

/** Width of an element, kept current with a ResizeObserver. 0 until first measured. */
export function useWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.getBoundingClientRect().width)
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width
      if (next != null) setWidth((prev) => (Math.abs(prev - next) < 0.5 ? prev : next))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}

// ── Scrubbing ──────────────────────────────────────────────────────────────

export interface ScrubOptions {
  /** Number of positions that can be scrubbed. */
  count: number
  /** Position nearest to a pointer, in the element's own pixel coordinates. */
  indexAt: (x: number, y: number) => number
  /** Called when the active position changes; `null` when scrubbing ends. */
  onChange?: (index: number | null) => void
}

export interface Scrub {
  /** Position under the finger or the keyboard cursor, or `null`. */
  active: number | null
  /** Spread on the interactive element (the chart's wrapper). */
  props: {
    tabIndex: number
    onPointerDown: (event: PointerEvent<HTMLElement>) => void
    onPointerMove: (event: PointerEvent<HTMLElement>) => void
    onPointerUp: (event: PointerEvent<HTMLElement>) => void
    onPointerCancel: (event: PointerEvent<HTMLElement>) => void
    onPointerLeave: (event: PointerEvent<HTMLElement>) => void
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
    onBlur: () => void
    style: CSSProperties
    'data-vaul-no-drag': true
  }
}

/**
 * Touch scrubbing with a value readout. Press and slide along the chart: the
 * nearest datum becomes active and each change ticks the haptics. Vertical
 * swipes still scroll the page (`touch-action: pan-y`). Arrow keys do the
 * same from the keyboard; Escape clears.
 */
export function useScrub({ count, indexAt, onChange }: ScrubOptions): Scrub {
  const [active, setActive] = useState<number | null>(null)
  const pressed = useRef(false)
  // The position as the handlers last left it. Several pointer events can
  // arrive before React renders again, so the state is not the place to look.
  const current = useRef<number | null>(null)
  const notify = useRef(onChange)
  useLayoutEffect(() => {
    notify.current = onChange
  })

  // The haptic and the caller's `onChange` are effects of the event, so they
  // run here, in the handler, exactly once per change. They must not run in a
  // state updater: React may call an updater twice, or again later.
  const set = useCallback((next: number | null) => {
    if (current.current === next) return
    current.current = next
    setActive(next)
    if (next != null) haptics.select()
    notify.current?.(next)
  }, [])

  const locate = (event: PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const index = indexAt(event.clientX - rect.left, event.clientY - rect.top)
    return Math.min(count - 1, Math.max(0, index))
  }

  return {
    active,
    props: {
      tabIndex: 0,
      onPointerDown: (event) => {
        if (count === 0 || (event.pointerType === 'mouse' && event.button !== 0)) return
        pressed.current = true
        set(locate(event))
      },
      onPointerMove: (event) => {
        // A mouse scrubs on hover; a finger has to be down.
        if (count === 0 || (!pressed.current && event.pointerType !== 'mouse')) return
        set(locate(event))
      },
      onPointerUp: () => {
        pressed.current = false
        set(null)
      },
      onPointerCancel: () => {
        pressed.current = false
        set(null)
      },
      onPointerLeave: (event) => {
        if (event.pointerType === 'mouse') set(null)
      },
      onKeyDown: (event) => {
        if (count === 0) return
        const at = current.current
        if (event.key === 'ArrowLeft') set(Math.max(0, at == null ? count - 1 : at - 1))
        else if (event.key === 'ArrowRight') set(Math.min(count - 1, at == null ? count - 1 : at + 1))
        else if (event.key === 'Home') set(0)
        else if (event.key === 'End') set(count - 1)
        else if (event.key === 'Escape') set(null)
        else return
        event.preventDefault()
      },
      onBlur: () => set(null),
      style: { touchAction: 'pan-y' },
      'data-vaul-no-drag': true,
    },
  }
}
