import type { ReactNode } from 'react'
import { cn } from './cn'
import { toneVar, type Tone } from './tone'

export interface ProgressBarProps {
  /** Current value. */
  value: number
  /** Value at 100%. Default 1, so `value` can be a 0 to 1 ratio. */
  max?: number
  tone?: Tone
  /** Track thickness: `xs` 3px, `sm` 6px, `md` 10px. */
  size?: 'xs' | 'sm' | 'md'
  /** Left caption above the bar. */
  label?: ReactNode
  /** Right caption above the bar: "7,281 / 10,000". */
  valueLabel?: ReactNode
  /** Accessible name when there is no visible `label`. */
  ariaLabel?: string
  className?: string
}

const HEIGHT = { xs: 'h-[3px]', sm: 'h-1.5', md: 'h-2.5' }

/**
 * A single ratio against a limit. The track is the fill's own hue at low
 * strength, so the state reads across the whole bar. The fill springs to its
 * value.
 */
export function ProgressBar({ value, max = 1, tone = 'accent', size = 'sm', label, valueLabel, ariaLabel, className }: ProgressBarProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  const color = toneVar[tone]
  return (
    <div className={className}>
      {label || valueLabel ? (
        <div className="mb-2 flex items-baseline justify-between gap-3">
          {label ? <span className="eyebrow truncate">{label}</span> : <span />}
          {valueLabel ? <span className="tick shrink-0 normal-case">{valueLabel}</span> : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(max, Math.max(0, value))}
        className={cn('relative w-full overflow-hidden rounded-full', HEIGHT[size])}
        style={{ background: `color-mix(in oklab, ${color} 16%, var(--color-surface-3))` }}
      >
        <div
          className="absolute inset-y-0 left-0 w-full origin-left rounded-full transition-transform duration-(--dur-spring) ease-spring"
          style={{ background: color, transform: `translateX(${(ratio - 1) * 100}%)` }}
        />
      </div>
    </div>
  )
}
