import type { ReactNode } from 'react'
import { cn } from './cn'

export interface DividerProps {
  /** Mono caption set into the rule. */
  label?: ReactNode
  /** HUD dotted rule instead of a solid hairline. */
  dotted?: boolean
  /** Left inset in pixels, to align with text after a leading icon. */
  inset?: number
  className?: string
}

/** A hairline. Prefer space or a surface step; use this inside lists and cards. */
export function Divider({ label, dotted, inset, className }: DividerProps) {
  const rule = dotted ? 'dotted-x' : 'h-px bg-line'
  if (label) {
    return (
      <div role="separator" className={cn('flex items-center gap-3', className)}>
        <span className={cn('flex-1', rule)} />
        <span className="tick">{label}</span>
        <span className={cn('flex-1', rule)} />
      </div>
    )
  }
  return <div role="separator" className={cn(rule, className)} style={inset ? { marginLeft: inset } : undefined} />
}
