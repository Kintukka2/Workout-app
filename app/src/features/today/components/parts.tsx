/**
 * Small pieces the Today cards share: the header row of a card, a compact
 * meter, and the skeleton a card shows while its data loads.
 */
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { toneVar, type Tone } from '@/ui/tone'

export interface CardHeadProps {
  /** Mono caps label of the card. */
  eyebrow: ReactNode
  /** Short name of where the card leads, shown with a chevron: "Fuel", "History". */
  action?: ReactNode
  /** Anything else for the end of the row; replaces `action`. */
  trailing?: ReactNode
  className?: string
}

/** First row of a card: its label, and where it leads. */
export function CardHead({ eyebrow, action, trailing, className }: CardHeadProps) {
  return (
    <div className={cn('flex min-h-5 items-center justify-between gap-3', className)}>
      <span className="eyebrow truncate">{eyebrow}</span>
      {trailing ??
        (action ? (
          <span className="-mr-1 flex shrink-0 items-center gap-0.5 text-sm font-medium text-fg-2">
            {action}
            <ChevronRight aria-hidden className="size-4 text-fg-3" />
          </span>
        ) : null)}
    </div>
  )
}

/**
 * Makes a whole card one link without wrapping its controls in the anchor:
 * the link is stretched over the card, above its content (which may contain
 * positioned parts such as rings and meters that would otherwise swallow the
 * tap), and anything interactive inside the card sits above the link with
 * `relative z-10`.
 */
export function CardLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      aria-label={label}
      onClick={() => haptics.tap()}
      className="absolute inset-0 z-[1] rounded-[inherit] outline-offset-[-2px] transition-colors duration-(--dur-base) ease-out active:bg-white/4"
    />
  )
}

/**
 * Press feedback for a card whose whole surface is a `CardLink`: the card
 * gives way a little under the thumb and springs back, like every pressable
 * surface in the app. Pressing a control inside the card does not move it.
 */
export const cardPress =
  'transition-transform duration-(--dur-spring) ease-spring has-[>a:active]:scale-[0.98] has-[>a:active]:duration-75'

export interface MeterProps {
  /** 0 to 1. Values above 1 fill the track. */
  value: number
  tone: Tone
  /** Track thickness in pixels. Default 4. */
  height?: number
  className?: string
}

/**
 * A bare ratio bar for dense rows, where the label and the figure sit beside
 * it. The track is the fill's own hue at low strength. Decorative: the row it
 * sits in carries the numbers as text.
 */
export function Meter({ value, tone, height = 4, className }: MeterProps) {
  const ratio = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0))
  const color = toneVar[tone]
  return (
    <span
      aria-hidden
      className={cn('relative block w-full overflow-hidden rounded-full', className)}
      style={{ height, background: `color-mix(in oklab, ${color} 16%, var(--color-surface-3))` }}
    >
      {/* The outer span draws the bar in once on arrival; the inner one springs to later values. */}
      <span className="absolute inset-0 origin-left animate-grow-x">
        <span
          className="absolute inset-y-0 left-0 w-full rounded-full transition-transform duration-(--dur-spring) ease-spring"
          style={{ background: color, transform: `translateX(${(ratio - 1) * 100}%)` }}
        />
      </span>
    </span>
  )
}

/** A card-shaped placeholder of roughly the height the loaded card will have. */
export function CardSkeleton({ height, label, hero }: { height: number; label: string; hero?: boolean }) {
  return (
    <SkeletonGroup label={label}>
      <Card variant={hero ? 'hero' : 'flat'} padding="lg" glow="cyan" glowAt="top-left" style={{ minHeight: height }}>
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-4 h-8 w-32" />
        <Skeleton className="mt-3 h-3 w-4/5" />
        <Skeleton className="mt-2 h-3 w-3/5" />
      </Card>
    </SkeletonGroup>
  )
}
