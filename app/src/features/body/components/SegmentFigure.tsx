/**
 * The five-segment body figure, with its values around it or on its own.
 * The data for it is built in `../scan/segments`.
 */
import { BODY_SEGMENTS as FIGURE_PATHS, BODY_VIEW_BOX, BodyHologram, type HologramBuild, type SegmentDatum, type SegmentId } from '@/ui/body'
import { toneVar } from '@/ui/tone'

/**
 * The figure as a hologram that turns under a finger, each segment lit by its
 * value. Where WebGL is not available it is the flat figure, with the same
 * labels (`BodyHologram` falls back by itself).
 */
export function SegmentFigure({
  segments,
  label,
  height = 300,
  className,
  build,
}: {
  segments: Partial<Record<SegmentId, SegmentDatum>>
  label: string
  height?: number
  className?: string
  /** The person's build, from the scan (`../scan/build`). */
  build?: HologramBuild
}) {
  return <BodyHologram segments={segments} label={label} height={height} className={className} {...(build ? { build } : {})} />
}

/**
 * The figure on its own, without labels: a glance at how mass is spread,
 * for places where the numbers are shown elsewhere. Decorative.
 */
export function MiniFigure({ segments, height = 132, className }: { segments: Partial<Record<SegmentId, SegmentDatum>>; height?: number; className?: string }) {
  const width = Math.round((height * BODY_VIEW_BOX.width) / BODY_VIEW_BOX.height)
  return (
    <svg
      aria-hidden
      viewBox={`${BODY_VIEW_BOX.x} ${BODY_VIEW_BOX.y} ${BODY_VIEW_BOX.width} ${BODY_VIEW_BOX.height}`}
      width={width}
      height={height}
      className={className}
    >
      {FIGURE_PATHS.map((segment) => {
        if (segment.id === 'head') return <path key="head" d={segment.d} style={{ fill: 'var(--color-surface-4)' }} />
        const datum = segments[segment.id]
        const strength = Math.round(20 + 80 * Math.min(1, Math.max(0, datum?.intensity ?? 0.5)) ** 0.85)
        return (
          <path
            key={segment.id}
            d={segment.d}
            style={{
              fill: datum ? `color-mix(in oklab, ${toneVar[datum.tone ?? 'accent']} ${strength}%, var(--color-surface-4))` : 'var(--color-surface-4)',
              stroke: 'var(--color-surface-2)',
              strokeWidth: 1.2,
            }}
          />
        )
      })}
    </svg>
  )
}
