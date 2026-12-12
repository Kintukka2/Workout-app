import { useId, useMemo, type KeyboardEvent } from 'react'
import { MUSCLES, type MuscleId } from '@/data/types/taxonomy'
import { cn } from '../cn'
import { formatNumber } from '../format'
import { haptics } from '../haptics'
import { toneVar, type Tone } from '../tone'
import { BODY, BODY_VIEW_BOX, type BodyView, type MusclePath } from './geometry'

export type MuscleIntensity = Partial<Record<MuscleId, number>>

export interface BodyMapProps {
  /** Strength per muscle, 0 to 1: share of weekly volume, soreness, recency. Missing muscles are 0. */
  intensity?: MuscleIntensity
  /** Which side to draw. Default `both`, front then back. */
  view?: BodyView | 'both'
  /** The selected muscle, highlighted on every plate that belongs to it. */
  selected?: MuscleId | null
  /** Makes muscles tappable. Receives the muscle, or `null` when the selected one is tapped again. */
  onSelect?: (muscle: MuscleId | null) => void
  /** Hue of the scale. Default accent; use coral for soreness or fatigue. */
  tone?: Tone
  /** Height of each figure in pixels. Default 320. */
  height?: number
  /** Name and value of the selected muscle under the figure. Default true when selectable. */
  caption?: boolean
  /** Text for a muscle's value in the caption and for screen readers. Default: a percentage. */
  formatValue?: (intensity: number, muscle: MuscleId) => string
  /** FRONT and BACK under the figures. Default true for `both`. */
  viewLabels?: boolean
  /** Accessible name: "Muscles trained this week". */
  label: string
  className?: string
}

const ASPECT = BODY_VIEW_BOX.width / BODY_VIEW_BOX.height
const VIEW_BOX = `${BODY_VIEW_BOX.x} ${BODY_VIEW_BOX.y} ${BODY_VIEW_BOX.width} ${BODY_VIEW_BOX.height}`

/** Surface-to-tone scale. Zero is an unlit plate; anything above it is visibly on. */
function plateFill(value: number, color: string): string {
  if (!(value > 0)) return 'var(--color-surface-4)'
  const amount = Math.round(20 + 80 * Math.min(1, value) ** 0.85)
  return `color-mix(in oklab, ${color} ${amount}%, var(--color-surface-4))`
}

/**
 * Anatomical figure, front and back, with every muscle of the taxonomy
 * addressable by `MuscleId`. Give it a 0 to 1 intensity per muscle and it
 * lights each plate on a surface-to-lime scale, with a glow under the
 * strongest. Tap a muscle to select it.
 */
export function BodyMap({
  intensity,
  view = 'both',
  selected = null,
  onSelect,
  tone = 'accent',
  height = 320,
  caption,
  formatValue,
  viewLabels,
  label,
  className,
}: BodyMapProps) {
  const views: BodyView[] = view === 'both' ? ['front', 'back'] : [view]
  const color = toneVar[tone]
  const fmt = formatValue ?? ((value: number) => `${formatNumber(value * 100)}%`)
  const showCaption = caption ?? Boolean(onSelect)
  const showViewLabels = viewLabels ?? view === 'both'

  const select = (muscle: MuscleId) => {
    if (!onSelect) return
    haptics.select()
    onSelect(selected === muscle ? null : muscle)
  }

  return (
    <div className={className}>
      <div role="group" aria-label={label} className="flex items-start justify-center gap-4">
        {views.map((v) => (
          <div key={v} className="flex flex-col items-center">
            <Figure
              view={v}
              height={height}
              intensity={intensity}
              color={color}
              selected={selected}
              onSelect={onSelect ? select : undefined}
              describe={(muscle) => `${MUSCLES[muscle].name}, ${fmt(intensity?.[muscle] ?? 0, muscle)}`}
            />
            {showViewLabels ? <span className="tick mt-1">{v}</span> : null}
          </div>
        ))}
      </div>

      {showCaption ? (
        <div className="mt-3 flex min-h-6 items-center justify-center gap-2" aria-live="polite">
          {selected ? (
            <>
              <span aria-hidden className="size-2 rounded-[2px]" style={{ background: plateFill(intensity?.[selected] ?? 0, color) }} />
              <span className="eyebrow text-fg">{MUSCLES[selected].name}</span>
              <span className="font-mono text-label font-medium text-fg-2">{fmt(intensity?.[selected] ?? 0, selected)}</span>
            </>
          ) : (
            <span className="tick">Tap a muscle</span>
          )}
        </div>
      ) : null}
    </div>
  )
}

interface FigureProps {
  view: BodyView
  height: number
  intensity?: MuscleIntensity
  color: string
  selected: MuscleId | null
  onSelect?: (muscle: MuscleId) => void
  describe: (muscle: MuscleId) => string
}

function Figure({ view, height, intensity, color, selected, onSelect, describe }: FigureProps) {
  const glowId = useId()
  const figure = BODY[view]

  // Plates grouped by muscle, so each muscle is one focusable, selectable thing.
  const groups = useMemo(() => {
    const map = new Map<MuscleId, MusclePath[]>()
    for (const plate of figure.muscles) {
      const list = map.get(plate.id)
      if (list) list.push(plate)
      else map.set(plate.id, [plate])
    }
    return [...map.entries()]
  }, [figure])

  const hot = figure.muscles.filter((plate) => (intensity?.[plate.id] ?? 0) >= 0.55)

  const onKeyDown = (event: KeyboardEvent<SVGGElement>, muscle: MuscleId) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect?.(muscle)
    }
  }

  return (
    <svg
      viewBox={VIEW_BOX}
      width={Math.round(height * ASPECT)}
      height={height}
      className="block overflow-visible"
      role={onSelect ? undefined : 'img'}
      aria-label={onSelect ? undefined : `${view} view`}
    >
      <defs>
        <filter id={glowId} x="-30%" y="-10%" width="160%" height="120%">
          <feGaussianBlur stdDeviation="3.2" />
        </filter>
      </defs>

      {/* Aura: the silhouette, blurred, barely there. */}
      <path d={figure.outline} filter={`url(#${glowId})`} style={{ fill: color, opacity: 0.07 }} aria-hidden />
      {/* Glow under the strongest muscles. */}
      {hot.length ? (
        <g filter={`url(#${glowId})`} aria-hidden style={{ opacity: 0.5 }}>
          {hot.map((plate, i) => (
            <path key={i} d={plate.d} style={{ fill: color, opacity: Math.min(1, intensity?.[plate.id] ?? 0) }} />
          ))}
        </g>
      ) : null}

      <path d={figure.outline} aria-hidden style={{ fill: 'var(--color-surface-2)', stroke: 'var(--color-line-strong)', strokeWidth: 0.45 }} />
      {figure.parts.map((part, i) => (
        <path key={i} d={part.d} aria-hidden style={{ fill: 'var(--color-surface-3)' }} />
      ))}

      {groups.map(([muscle, plates]) => {
        const value = intensity?.[muscle] ?? 0
        const isSelected = selected === muscle
        const dimmed = selected != null && !isSelected
        return (
          <g
            key={muscle}
            role={onSelect ? 'button' : undefined}
            tabIndex={onSelect ? 0 : undefined}
            aria-label={onSelect ? describe(muscle) : undefined}
            aria-pressed={onSelect ? isSelected : undefined}
            onClick={onSelect ? () => onSelect(muscle) : undefined}
            onKeyDown={onSelect ? (event) => onKeyDown(event, muscle) : undefined}
            className={cn(onSelect && 'cursor-pointer outline-none [&:focus-visible>path]:stroke-fg')}
            // The others step back just enough for the selection to lead; the scale stays readable.
            style={{ opacity: dimmed ? 0.62 : 1, transition: 'opacity var(--dur-base) var(--ease-out)' }}
          >
            {plates.map((plate, i) => (
              <path
                key={i}
                d={plate.d}
                // A transparent stroke widens the touch target past the painted plate.
                pointerEvents={onSelect ? 'all' : 'none'}
                style={{
                  fill: plateFill(value, color),
                  stroke: isSelected ? 'var(--color-fg)' : 'transparent',
                  strokeWidth: isSelected ? 0.7 : 3.4,
                  paintOrder: isSelected ? 'normal' : 'stroke',
                  transition: 'fill var(--dur-slow) var(--ease-out)',
                }}
              />
            ))}
          </g>
        )
      })}
    </svg>
  )
}
