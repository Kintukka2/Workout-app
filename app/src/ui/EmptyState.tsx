import type { ReactNode } from 'react'
import { cn } from './cn'

export interface EmptyStateProps {
  /** A lucide icon element. Drawn inside the HUD reticle. */
  icon?: ReactNode
  /** What this screen or section is for, in a few words. */
  title: ReactNode
  /** One or two sentences: what will appear here and how to start. */
  body?: ReactNode
  /** The first action, usually a `Button`. */
  action?: ReactNode
  /** Mono line above the title. */
  eyebrow?: ReactNode
  /** `page` centres in the available height; `inline` sits inside a card or section. */
  size?: 'page' | 'inline'
  className?: string
}

/**
 * The designed "nothing here yet". Says what the place is for and offers the
 * first action; never just "No data".
 */
export function EmptyState({ icon, title, body, action, eyebrow, size = 'inline', className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center text-center',
        size === 'page' ? 'min-h-[60dvh] justify-center px-6 py-10' : 'px-4 py-8',
        className,
      )}
    >
      {icon ? (
        <div aria-hidden className="relative mb-5 grid size-20 place-items-center text-fg-2">
          {/* Reticle: a dotted ring with four ticks, quiet enough to sit on any surface. */}
          <svg viewBox="0 0 80 80" className="absolute inset-0 size-full" fill="none">
            <circle cx="40" cy="40" r="31" stroke="var(--color-line-strong)" strokeWidth="1" />
            <circle cx="40" cy="40" r="38.5" stroke="var(--color-fg-3)" strokeWidth="1" strokeDasharray="1 5" strokeLinecap="round" />
            <path d="M40 1v7M40 72v7M1 40h7M72 40h7" stroke="var(--color-fg-3)" strokeWidth="1" strokeLinecap="round" />
          </svg>
          <span className="relative grid place-items-center [&>svg]:size-7">{icon}</span>
        </div>
      ) : null}
      {eyebrow ? <div className="eyebrow mb-2">{eyebrow}</div> : null}
      <h2 className={cn('text-balance font-semibold text-fg', size === 'page' ? 'text-lg' : 'text-md')}>{title}</h2>
      {body ? <p className="mt-1.5 max-w-[30ch] text-pretty text-sm text-fg-2">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}
