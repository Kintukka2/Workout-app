import { cn } from './cn'

export interface SpinnerProps {
  /** Pixels. Default 18. */
  size?: number
  className?: string
  /** Announced to screen readers. Omit when a parent already says "loading". */
  label?: string
}

/** A quiet arc that turns. Inherits the text colour. */
export function Spinner({ size = 18, className, label }: SpinnerProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={cn('animate-spin', className)}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}
