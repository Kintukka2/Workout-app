import { cn } from './cn'

/**
 * The SOMA mark: an S drawn as two open arcs, the same stroke as the rings
 * and gauges in the app. Inherits `currentColor`. The path is duplicated in
 * `scripts/generate-icons.mjs`, which renders the app icons from it.
 */
export const MARK_PATH = 'M30.8 13.33A7.5 7.5 0 1 0 24 24a7.5 7.5 0 1 1-6.8 10.67'

export interface MarkProps {
  /** Pixels. Default 32. */
  size?: number
  className?: string
  title?: string
}

export function Mark({ size = 32, className, title }: MarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path d={MARK_PATH} stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}

export interface WordmarkProps {
  className?: string
  /** Show the mark before the letters. Default true. */
  mark?: boolean
}

/** Mark plus SOMA in condensed caps. Size it with a text size class. */
export function Wordmark({ className, mark = true }: WordmarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-[0.35em] text-xl text-fg', className)} role="img" aria-label="SOMA">
      {mark ? (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden className="size-[1.25em] text-accent">
          <path d={MARK_PATH} stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        </svg>
      ) : null}
      <span aria-hidden className="font-display leading-none font-semibold tracking-[0.2em]">
        SOMA
      </span>
    </span>
  )
}
