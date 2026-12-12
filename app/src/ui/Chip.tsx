import type { HTMLAttributes, ReactNode, Ref } from 'react'
import { cn } from './cn'
import { haptics } from './haptics'

export interface ChipProps {
  children: ReactNode
  /** Makes the chip a toggle. Without `onClick` it is a static label. */
  selected?: boolean
  onClick?: () => void
  /** Icon before the label. */
  leading?: ReactNode
  /** Icon or count after the label. */
  trailing?: ReactNode
  size?: 'sm' | 'md'
  disabled?: boolean
  className?: string
  ref?: Ref<HTMLButtonElement>
}

const base =
  'relative inline-flex shrink-0 items-center gap-1.5 rounded-full border font-medium whitespace-nowrap select-none'
const sizes = {
  sm: 'h-7 px-2.5 text-xs [&_svg]:size-3.5',
  md: 'h-9 px-3.5 text-sm [&_svg]:size-4',
}

/**
 * Filter or tag. A selected chip turns off-white with dark text, so lime
 * stays reserved for the primary action and for highlighted data.
 */
export function Chip({ children, selected, onClick, leading, trailing, size = 'md', disabled, className, ref }: ChipProps) {
  const look = selected
    ? 'border-transparent bg-fg text-ink'
    : 'hl border-line bg-surface-2 text-fg-2'

  if (!onClick) {
    return (
      <span className={cn(base, sizes[size], look, className)}>
        {leading}
        {children}
        {trailing}
      </span>
    )
  }

  return (
    <button
      ref={ref}
      type="button"
      aria-pressed={selected ?? false}
      disabled={disabled}
      onClick={() => {
        haptics.select()
        onClick()
      }}
      className={cn(base, sizes[size], look, 'press hit disabled:opacity-40', !selected && 'active:bg-surface-4', className)}
    >
      {leading}
      {children}
      {trailing}
    </button>
  )
}

/** One scrollable line of chips that bleeds to the screen edges. */
export function ChipRow({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('scroll-x -mx-gutter flex gap-2 px-gutter py-1', className)} {...rest}>
      {children}
    </div>
  )
}
