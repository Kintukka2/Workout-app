import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from './cn'
import { haptics } from './haptics'

export interface SectionHeaderProps {
  /** Mono caps line: READINESS, VOLUME · 7D. */
  eyebrow?: ReactNode
  /** Sentence-case title. Optional: an eyebrow alone makes a compact header. */
  title?: ReactNode
  /** Short link label at the end: "All", "History". Needs `to` or `onAction`. */
  action?: ReactNode
  to?: string
  onAction?: () => void
  /** Anything else for the end slot (a segmented control, an icon button). Replaces `action`. */
  trailing?: ReactNode
  className?: string
}

/** Heads a section of a screen. Leaves 12px below itself. */
export function SectionHeader({ eyebrow, title, action, to, onAction, trailing, className }: SectionHeaderProps) {
  const actionClasses =
    'hit -mr-1 flex shrink-0 items-center gap-0.5 rounded-full py-1 pl-2 text-sm font-medium text-fg-2 active:text-fg'
  const actionContent = (
    <>
      {action}
      <ChevronRight aria-hidden className="size-4 text-fg-3" />
    </>
  )

  return (
    <div className={cn('mb-3 flex justify-between gap-3', title ? 'items-end' : 'items-center', className)}>
      <div className="min-w-0">
        {eyebrow ? <div className="eyebrow truncate">{eyebrow}</div> : null}
        {title ? <h2 className={cn('truncate text-lg font-semibold text-fg', eyebrow && 'mt-1')}>{title}</h2> : null}
      </div>
      {trailing ??
        (action && to ? (
          <Link to={to} className={actionClasses} onClick={() => haptics.tap()}>
            {actionContent}
          </Link>
        ) : action && onAction ? (
          <button
            type="button"
            className={actionClasses}
            onClick={() => {
              haptics.tap()
              onAction()
            }}
          >
            {actionContent}
          </button>
        ) : null)}
    </div>
  )
}
