import type { ReactNode } from 'react'
import { cn } from './cn'
import { toneTint, toneVar, type Tone } from './tone'

export interface IconTileProps {
  children: ReactNode
  tone?: Tone
  /** `soft` tinted (default), `solid` filled with dark icon, `line` hairline only. */
  variant?: 'soft' | 'solid' | 'line'
  size?: 'sm' | 'md' | 'lg'
  shape?: 'square' | 'circle'
  className?: string
}

const SIZES = {
  sm: 'size-8 [&_svg]:size-4',
  md: 'size-10 [&_svg]:size-5',
  lg: 'size-12 [&_svg]:size-6',
}

/** An icon in a small tile: list leading slots, stat cards, empty states. Decorative. */
export function IconTile({ children, tone = 'neutral', variant = 'soft', size = 'md', shape = 'square', className }: IconTileProps) {
  const color = tone === 'neutral' ? 'var(--color-fg)' : toneVar[tone]
  return (
    <span
      aria-hidden
      style={
        variant === 'solid'
          ? { background: color, color: 'var(--color-ink)' }
          : variant === 'soft'
            ? { background: toneTint[tone], color }
            : { color }
      }
      className={cn(
        'inline-grid shrink-0 place-items-center',
        SIZES[size],
        shape === 'circle' ? 'rounded-full' : size === 'sm' ? 'rounded-[9px]' : 'rounded-sm',
        variant === 'line' && 'border border-line-strong',
        className,
      )}
    >
      {children}
    </span>
  )
}
