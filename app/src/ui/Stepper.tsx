import { Minus, Plus } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { cn } from './cn'
import { formatNumber } from './format'
import { haptics } from './haptics'

export interface StepperProps {
  value: number
  onChange: (value: number) => void
  /** What is being stepped, for screen readers: "Reps", "Rest". */
  label: string
  /** Amount added or removed per press. Default 1. */
  step?: number
  min?: number
  max?: number
  /** Mono unit after the value. */
  unit?: ReactNode
  /** How the value is printed. Default: up to two decimals. */
  format?: (value: number) => string
  /** Makes the value tappable, usually to open a `NumberPad` for direct entry. */
  onValuePress?: () => void
  size?: 'md' | 'lg'
  disabled?: boolean
  className?: string
}

function decimalsOf(step: number): number {
  const text = step.toString()
  const dot = text.indexOf('.')
  return dot === -1 ? 0 : text.length - dot - 1
}

/**
 * Minus, value, plus. Hold a button to repeat. Use it for small adjustments
 * (reps, rest seconds, servings); for typing a number open a `NumberPad`.
 */
export function Stepper({
  value,
  onChange,
  label,
  step = 1,
  min = Number.NEGATIVE_INFINITY,
  max = Number.POSITIVE_INFINITY,
  unit,
  format,
  onValuePress,
  size = 'md',
  disabled,
  className,
}: StepperProps) {
  // The repeat timer outlives renders, so it reads the latest value from a ref.
  const latest = useRef({ value, onChange })
  useLayoutEffect(() => {
    latest.current = { value, onChange }
  })
  const timers = useRef<{ delay?: number; repeat?: number }>({})

  const nudge = (direction: 1 | -1): boolean => {
    const precision = Math.max(decimalsOf(step), 0)
    const raw = latest.current.value + direction * step
    const next = Math.min(max, Math.max(min, Number(raw.toFixed(precision))))
    if (next === latest.current.value) return false
    haptics.select()
    latest.current.onChange(next)
    latest.current.value = next
    return true
  }

  const stop = () => {
    window.clearTimeout(timers.current.delay)
    window.clearInterval(timers.current.repeat)
    timers.current = {}
  }

  const start = (direction: 1 | -1) => {
    stop()
    if (!nudge(direction)) return
    timers.current.delay = window.setTimeout(() => {
      timers.current.repeat = window.setInterval(() => {
        if (!nudge(direction)) stop()
      }, 70)
    }, 380)
  }

  useEffect(() => stop, [])

  const text = format ? format(value) : formatNumber(value, { maxDecimals: Math.max(2, decimalsOf(step)) })
  const buttonClass = cn(
    'press hit relative grid shrink-0 place-items-center rounded-full border border-line-strong bg-surface-3 text-fg hl',
    'active:bg-surface-4 disabled:pointer-events-none disabled:opacity-30',
    size === 'lg' ? 'size-12 [&_svg]:size-5' : 'size-10 [&_svg]:size-[18px]',
  )

  const valueContent = (
    <>
      <span className={cn('display leading-none text-fg', size === 'lg' ? 'text-3xl' : 'text-2xl')}>{text}</span>
      {unit ? <span className="unit">{unit}</span> : null}
    </>
  )

  return (
    <div role="group" aria-label={label} className={cn('inline-flex items-center gap-2', disabled && 'opacity-40', className)}>
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        disabled={disabled || value <= min}
        className={buttonClass}
        onPointerDown={(event) => {
          if (event.button === 0) start(-1)
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            nudge(-1)
          }
        }}
        onContextMenu={(event) => event.preventDefault()}
      >
        <Minus />
      </button>

      {onValuePress ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            haptics.tap()
            onValuePress()
          }}
          aria-label={`${label}: ${text}. Edit`}
          className={cn(
            'press flex min-w-16 items-baseline justify-center gap-1 rounded-sm px-2 py-1.5 active:bg-white/8',
            size === 'lg' && 'min-w-20',
          )}
        >
          {valueContent}
        </button>
      ) : (
        <output aria-live="polite" className={cn('flex min-w-16 items-baseline justify-center gap-1 px-2', size === 'lg' && 'min-w-20')}>
          {valueContent}
        </output>
      )}

      <button
        type="button"
        aria-label={`Increase ${label}`}
        disabled={disabled || value >= max}
        className={buttonClass}
        onPointerDown={(event) => {
          if (event.button === 0) start(1)
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            nudge(1)
          }
        }}
        onContextMenu={(event) => event.preventDefault()}
      >
        <Plus />
      </button>
    </div>
  )
}
