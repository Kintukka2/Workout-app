import * as Popover from '@radix-ui/react-popover'
import { useEffect, useState, type ReactNode } from 'react'
import { cn } from './cn'

export interface TooltipProps {
  /** The explanation. Keep it to a sentence or two. */
  content: ReactNode
  /** The element that opens it: usually a small info `IconButton`. */
  children: ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right'
  align?: 'start' | 'center' | 'end'
  /** Milliseconds before it closes on its own. 0 keeps it open until dismissed. Default 5000. */
  duration?: number
  className?: string
}

/**
 * A short explanation that opens on tap (there is no hover on a phone) and
 * closes on an outside tap, on Escape, or after a few seconds. Never the only
 * place a value or an action lives.
 */
export function Tooltip({ content, children, side = 'top', align = 'center', duration = 5000, className }: TooltipProps) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open || duration <= 0) return
    const timer = window.setTimeout(() => setOpen(false), duration)
    return () => window.clearTimeout(timer)
  }, [open, duration])

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          role="tooltip"
          side={side}
          align={align}
          sideOffset={8}
          collisionPadding={12}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className={cn(
            'z-(--z-tooltip) max-w-64 rounded-md border border-line-strong bg-surface-4 px-3 py-2',
            'text-xs leading-[1.45] text-fg shadow-float outline-none',
            'origin-(--radix-popover-content-transform-origin) data-[state=open]:animate-scale-in data-[state=closed]:animate-scale-out',
            className,
          )}
        >
          {content}
          <Popover.Arrow width={12} height={6} className="fill-surface-4" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
