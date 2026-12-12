import { ChevronRight } from 'lucide-react'
import type { HTMLAttributes, ReactNode, Ref } from 'react'
import { Link } from 'react-router'
import { cn } from './cn'
import { haptics } from './haptics'

export interface ListRowProps {
  /** Main line. Truncates to one line. */
  title: ReactNode
  /** Second line in secondary ink. */
  subtitle?: ReactNode
  /** Mono line above the title. */
  eyebrow?: ReactNode
  /** Icon tile, thumbnail or avatar at the start. */
  leading?: ReactNode
  /** Value, control or status at the end. Text here is secondary ink by default. */
  trailing?: ReactNode
  /** Show the disclosure chevron. Default: true when the row navigates (`to`). */
  chevron?: boolean
  /** Navigate on press. */
  to?: string
  onClick?: () => void
  disabled?: boolean
  /** Row height: `md` 56px, `lg` 68px for two lines with a thumbnail. */
  size?: 'md' | 'lg'
  /** Let the subtitle wrap to two lines. */
  wrap?: boolean
  className?: string
  ref?: Ref<HTMLElement>
}

/**
 * One row of a list. A link when `to` is set, a button when `onClick` is set,
 * otherwise static. Put rows in a `List` to get the card and the separators.
 */
export function ListRow({
  title,
  subtitle,
  eyebrow,
  leading,
  trailing,
  chevron,
  to,
  onClick,
  disabled,
  size = 'md',
  wrap,
  className,
  ref,
}: ListRowProps) {
  const interactive = Boolean(to || onClick) && !disabled
  const showChevron = chevron ?? Boolean(to)
  const classes = cn(
    'relative flex w-full items-center gap-3 px-4 text-left',
    size === 'lg' ? 'min-h-17 py-3' : 'min-h-14 py-2.5',
    interactive && 'transition-colors duration-(--dur-base) ease-out active:bg-white/5',
    disabled && 'opacity-40',
    className,
  )

  const content = (
    <>
      {leading ? <span className="grid shrink-0 place-items-center">{leading}</span> : null}
      <span className="min-w-0 flex-1">
        {eyebrow ? <span className="tick mb-0.5 block truncate">{eyebrow}</span> : null}
        <span className="block truncate text-base font-medium text-fg">{title}</span>
        {subtitle ? (
          <span className={cn('mt-0.5 block text-sm text-fg-2', wrap ? 'line-clamp-2' : 'truncate')}>{subtitle}</span>
        ) : null}
      </span>
      {trailing ? <span className="flex shrink-0 items-center gap-2 text-sm text-fg-2">{trailing}</span> : null}
      {showChevron ? <ChevronRight aria-hidden className="-mr-1 size-[18px] shrink-0 text-fg-3" /> : null}
    </>
  )

  if (to && !disabled) {
    return (
      <Link ref={ref as Ref<HTMLAnchorElement>} to={to} className={classes} onClick={() => haptics.tap()}>
        {content}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button
        ref={ref as Ref<HTMLButtonElement>}
        type="button"
        disabled={disabled}
        className={classes}
        onClick={() => {
          haptics.tap()
          onClick()
        }}
      >
        {content}
      </button>
    )
  }
  return (
    <div ref={ref as Ref<HTMLDivElement>} className={classes}>
      {content}
    </div>
  )
}

/**
 * Hairlines between the children of a list. Drawn by each child after the
 * first as a pseudo-element, so they can be inset and so they stay above rows
 * that paint their own background (swipe and drag rows).
 */
export const listSeparators =
  '[&>*]:relative [&>*+*]:before:pointer-events-none [&>*+*]:before:absolute [&>*+*]:before:top-0 [&>*+*]:before:right-0 [&>*+*]:before:z-10 [&>*+*]:before:h-px [&>*+*]:before:bg-line [&>*+*]:before:content-[""]'

const SEPARATOR_INSET = {
  none: '[&>*+*]:before:left-0',
  text: '[&>*+*]:before:left-4',
  leading: '[&>*+*]:before:left-17',
}

export interface ListProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * `card` (default) wraps the rows in a surface. `plain` draws only the
   * separators and removes the rows' side padding, for lists that sit in an
   * already padded container such as a sheet.
   */
  variant?: 'card' | 'plain'
  /**
   * Where the separators start: `text` at the row padding (default for
   * cards), `leading` past a 40px leading tile, `none` edge to edge (default
   * for plain lists).
   */
  inset?: keyof typeof SEPARATOR_INSET
}

/** Groups `ListRow`s (or anything else) with hairlines between them. */
export function List({ variant = 'card', inset, className, children, ...rest }: ListProps) {
  return (
    <div
      role="list"
      className={cn(
        'flex flex-col',
        listSeparators,
        SEPARATOR_INSET[inset ?? (variant === 'plain' ? 'none' : 'text')],
        variant === 'card' ? 'hl overflow-hidden rounded-lg border border-line bg-surface-1' : '[&>*]:px-0!',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}
