import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from './cn'
import { formatNumber } from './format'
import { Num, type NumProps } from './Num'

export interface StatDelta {
  /** Signed change: 2.4, -1. */
  value: number
  /** Unit of the change: `%`, `kg`. Printed after the number. */
  unit?: string
  /** What it is compared with: "vs last week". */
  label?: string
  /** Which direction is good. Sets the colour: mint for good, coral for bad. Default `up`. */
  good?: 'up' | 'down' | 'neutral'
  /** Exact number of decimals, so a column of changes lines up. Without it: up to one, trailing zeros dropped. */
  decimals?: number
}

export interface StatProps {
  /** Mono eyebrow: VOLUME · 7D. */
  label: ReactNode
  /** A number rolls on change; a string (a duration, a range) is shown as is. */
  value: number | string | null | undefined
  /** Unit after the value, in mono and in its own case: kg, kcal, µg/L. */
  unit?: ReactNode
  delta?: StatDelta
  /** Icon tile before the label. */
  icon?: ReactNode
  /** Under the value: a sparkline, a progress bar, a caption. */
  footer?: ReactNode
  /** Value size: `sm` 28px, `md` 36px, `lg` 48px, `xl` 64px. */
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /** Number formatting for numeric values. */
  format?: Pick<NumProps, 'decimals' | 'maxDecimals' | 'sign' | 'compact' | 'group'>
  align?: 'start' | 'center'
  className?: string
}

const VALUE_SIZE = {
  sm: 'text-2xl',
  md: 'text-3xl',
  lg: 'text-4xl',
  xl: 'text-5xl',
}

/**
 * The stat tile: label, value, unit, change. The number is the hero, set in
 * the condensed display face; everything around it is quiet.
 */
export function Stat({ label, value, unit, delta, icon, footer, size = 'md', format, align = 'start', className }: StatProps) {
  return (
    <div className={cn('flex min-w-0 flex-col', align === 'center' && 'items-center text-center', className)}>
      <div className="flex items-center gap-2">
        {icon}
        <span className="eyebrow truncate">{label}</span>
      </div>
      <div className={cn('mt-1.5 flex items-baseline gap-1.5', align === 'center' && 'justify-center')}>
        {typeof value === 'number' || value == null ? (
          <Num value={value} {...format} className={cn('display leading-none text-fg', VALUE_SIZE[size])} />
        ) : (
          <span className={cn('display leading-none text-fg', VALUE_SIZE[size])}>{value}</span>
        )}
        {unit ? <span className="unit shrink-0">{unit}</span> : null}
      </div>
      {delta ? <Delta {...delta} className="mt-2" /> : null}
      {footer ? <div className="mt-3">{footer}</div> : null}
    </div>
  )
}

/**
 * A signed change with an arrow: `↗ 2.4% vs last week`. The arrow and the sign
 * carry the direction, so the colour is never the only cue.
 */
export function Delta({ value, unit, label, good = 'up', decimals, className }: StatDelta & { className?: string }) {
  const direction = value > 0 ? 'up' : value < 0 ? 'down' : 'flat'
  const tone =
    direction === 'flat' || good === 'neutral' ? 'text-fg-2' : direction === good ? 'text-mint' : 'text-coral'
  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus
  return (
    <div className={cn('flex min-w-0 items-center gap-1 text-xs', className)}>
      <span className={cn('flex shrink-0 items-center gap-0.5 font-medium', tone)}>
        <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
        {formatNumber(Math.abs(value), decimals === undefined ? { maxDecimals: 1 } : { decimals })}
        {unit}
        <span className="sr-only">{direction === 'up' ? ' up' : direction === 'down' ? ' down' : ' no change'}</span>
      </span>
      {label ? <span className="truncate text-fg-2">{label}</span> : null}
    </div>
  )
}
