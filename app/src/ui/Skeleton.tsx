import type { CSSProperties, ReactNode } from 'react'
import { cn } from './cn'

export interface SkeletonProps {
  /** Size and shape with utilities: `h-4 w-24`, `size-10 rounded-full`. */
  className?: string
  style?: CSSProperties
}

/**
 * Placeholder block for content that is on its way. Use it for the first load
 * of a screen so the layout does not jump; on later reloads keep showing the
 * previous content instead.
 */
export function Skeleton({ className, style }: SkeletonProps) {
  return (
    <span
      aria-hidden
      style={style}
      className={cn(
        'block animate-shimmer rounded-sm bg-surface-3',
        'bg-[linear-gradient(100deg,transparent_30%,rgb(255_255_255/0.06)_50%,transparent_70%)] bg-[length:220%_100%] bg-no-repeat',
        className,
      )}
    />
  )
}

/** Lines of text. The last one is shorter. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <span aria-hidden className={cn('flex flex-col gap-2', className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className="h-3.5" style={{ width: i === lines - 1 && lines > 1 ? '58%' : '100%' }} />
      ))}
    </span>
  )
}

/** A list row: tile, two lines, trailing value. */
export function SkeletonRow({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('flex min-h-14 items-center gap-3 px-4 py-2.5', className)}>
      <Skeleton className="size-10 rounded-sm" />
      <span className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-3.5 w-2/5" />
        <Skeleton className="h-3 w-3/5" />
      </span>
      <Skeleton className="h-3.5 w-10" />
    </span>
  )
}

/** Wrap a loading region so screen readers hear "Loading" once instead of nothing. */
export function SkeletonGroup({ label = 'Loading', className, children }: { label?: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-label={label} aria-busy className={className}>
      {children}
    </div>
  )
}
