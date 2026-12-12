import type { ReactNode } from 'react'
import { cn } from '@/ui/cn'
import { List, type ListProps } from '@/ui/ListRow'

export interface GroupProps {
  /** Mono caps heading over the group. */
  eyebrow?: ReactNode
  /** Something at the end of the heading line: a count, a small control. */
  trailing?: ReactNode
  /** One or two quiet sentences under the group: what the settings affect. */
  footnote?: ReactNode
  /** Where the separators start. `leading` clears a 40px icon tile. */
  inset?: ListProps['inset']
  children: ReactNode
  className?: string
}

/** A titled group of setting rows: eyebrow, card of rows, optional footnote. */
export function Group({ eyebrow, trailing, footnote, inset, children, className }: GroupProps) {
  return (
    <section className={className}>
      {eyebrow || trailing ? (
        <div className="mb-2.5 flex min-h-5 items-center justify-between gap-3 px-1">
          {eyebrow ? <h2 className="eyebrow truncate">{eyebrow}</h2> : <span />}
          {trailing}
        </div>
      ) : null}
      <List inset={inset}>{children}</List>
      {footnote ? <p className="mt-2.5 px-1 text-pretty text-xs leading-[1.5] text-fg-2">{footnote}</p> : null}
    </section>
  )
}

/** The vertical rhythm of a settings screen: groups 28px apart, arriving in order. */
export function Groups({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('stagger flex flex-col gap-7 pt-2 pb-4', className)}>{children}</div>
}
