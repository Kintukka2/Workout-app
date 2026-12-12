import type { CSSProperties, ReactNode } from 'react'
import { cn } from './cn'
import { toneTint, toneVar, type Tone } from './tone'

export interface StatusPillProps {
  children: ReactNode
  /** What the status means. mint in range, amber watch, coral out of range or alert. */
  tone?: Tone
  /** `soft` tinted (default), `solid` filled, `outline` hairline only. */
  variant?: 'soft' | 'solid' | 'outline'
  /** Leading status dot. Default true for `soft` and `outline`. */
  dot?: boolean
  /** Icon instead of the dot. */
  icon?: ReactNode
  size?: 'sm' | 'md'
  className?: string
}

/**
 * A state, in mono caps: IN RANGE, LOW, PR, REST DAY. Colour never carries
 * the meaning alone; the label always says it.
 */
export function StatusPill({ children, tone = 'neutral', variant = 'soft', dot, icon, size = 'md', className }: StatusPillProps) {
  const color = toneVar[tone]
  const showDot = icon ? false : (dot ?? variant !== 'solid')
  const style: CSSProperties =
    variant === 'solid'
      ? { background: tone === 'neutral' ? 'var(--color-fg)' : color, color: 'var(--color-ink)' }
      : variant === 'soft'
        ? { background: toneTint[tone], color: tone === 'neutral' ? 'var(--color-fg)' : color }
        : {
            color: tone === 'neutral' ? 'var(--color-fg-2)' : color,
            borderColor: `color-mix(in oklab, ${color} 38%, transparent)`,
          }

  return (
    <span
      style={style}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full font-mono font-medium tracking-hud whitespace-nowrap uppercase',
        size === 'sm' ? 'h-5 px-1.5 text-micro' : 'h-6 px-2.5 text-micro',
        variant === 'outline' && 'border',
        '[&_svg]:size-3',
        className,
      )}
    >
      {icon}
      {showDot ? <span aria-hidden className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  )
}
