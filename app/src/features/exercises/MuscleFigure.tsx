/**
 * A small, quiet body figure lit by muscle. The lightweight sibling of
 * `BodyMap` (`@/ui/body`) for places that show many at once: list thumbnails,
 * routine cards, the picker. Plain paths, no glow filters, never interactive.
 * For a figure someone studies or taps, use `BodyMap`.
 */
import { memo } from 'react'
import { BODY, BODY_VIEW_BOX, type BodyView } from '@/ui/body'
import { cn } from '@/ui/cn'
import { toneVar, type Tone } from '@/ui/tone'
import type { MuscleLevels } from './muscles'

const ASPECT = BODY_VIEW_BOX.width / BODY_VIEW_BOX.height
const VIEW_BOX = `${BODY_VIEW_BOX.x} ${BODY_VIEW_BOX.y} ${BODY_VIEW_BOX.width} ${BODY_VIEW_BOX.height}`

function plateFill(value: number, color: string): string {
  if (!(value > 0)) return 'var(--color-surface-4)'
  const amount = Math.round(22 + 78 * Math.min(1, value) ** 0.85)
  return `color-mix(in oklab, ${color} ${amount}%, var(--color-surface-4))`
}

export interface MuscleFigureProps {
  /** 0 to 1 per muscle. Missing muscles are unlit. */
  levels?: MuscleLevels
  /** Which side to draw. Default `both`. */
  view?: BodyView | 'both'
  /** Height of each figure in pixels. Default 64. */
  height?: number
  /** Hue of the lit plates. `neutral` (default) is off-white, so a list of these stays quiet. */
  tone?: Tone
  className?: string
}

/** Decorative: always paired with text that names the muscles. */
export const MuscleFigure = memo(function MuscleFigure({
  levels,
  view = 'both',
  height = 64,
  tone = 'neutral',
  className,
}: MuscleFigureProps) {
  const views: BodyView[] = view === 'both' ? ['front', 'back'] : [view]
  const color = tone === 'neutral' ? 'var(--color-fg)' : toneVar[tone]
  const width = Math.round(height * ASPECT)
  return (
    <span
      aria-hidden
      className={cn('inline-flex shrink-0 items-start', className)}
      style={{ gap: Math.max(2, Math.round(height * 0.06)) }}
    >
      {views.map((side) => {
        const figure = BODY[side]
        return (
          <svg key={side} viewBox={VIEW_BOX} width={width} height={height} className="block">
            <path d={figure.outline} style={{ fill: 'var(--color-surface-3)' }} />
            {figure.parts.map((part, index) => (
              <path key={index} d={part.d} style={{ fill: 'var(--color-surface-4)' }} />
            ))}
            {figure.muscles.map((plate, index) => (
              <path key={index} d={plate.d} style={{ fill: plateFill(levels?.[plate.id] ?? 0, color) }} />
            ))}
          </svg>
        )
      })}
    </span>
  )
})
