import { useId, type ReactNode } from 'react'
import { cn } from '../cn'
import { haptics } from '../haptics'
import { toneVar, type Tone } from '../tone'
import { BODY_SEGMENTS, BODY_VIEW_BOX, type SegmentId } from './geometry'

export interface SegmentDatum {
  /** The main figure: "3.42 kg". */
  value: ReactNode
  /** Second line: "104% of typical", "Balanced". */
  detail?: ReactNode
  /** Fill strength, 0 to 1. Default 0.5. */
  intensity?: number
  /** Hue of this segment, when it encodes a state: mint in range, amber under, coral over. */
  tone?: Tone
}

export interface BodySegmentsProps {
  /** Data per segment. Sides are the body's own: `left_arm` is the person's left arm. */
  segments: Partial<Record<SegmentId, SegmentDatum>>
  selected?: SegmentId | null
  onSelect?: (segment: SegmentId | null) => void
  /** Default hue. */
  tone?: Tone
  /** Height of the figure in pixels. Default 300. */
  height?: number
  /** Accessible name: "Lean mass by segment". */
  label: string
  className?: string
}

const ASPECT = BODY_VIEW_BOX.width / BODY_VIEW_BOX.height
const VIEW_BOX = `${BODY_VIEW_BOX.x} ${BODY_VIEW_BOX.y} ${BODY_VIEW_BOX.width} ${BODY_VIEW_BOX.height}`

const NAMES: Record<SegmentId, string> = {
  right_arm: 'Right arm',
  left_arm: 'Left arm',
  torso: 'Trunk',
  right_leg: 'Right leg',
  left_leg: 'Left leg',
}

// The figure faces the viewer, so the body's right side is on the left of the screen.
const LEFT_COLUMN: SegmentId[] = ['right_arm', 'right_leg']
const RIGHT_COLUMN: SegmentId[] = ['left_arm', 'left_leg']

/**
 * The five regions of a segmental body-composition scan (arms, trunk, legs)
 * on a front-facing figure, each with its value beside it. Left and right are
 * the body's own, and are spelled out so the mirror image cannot mislead.
 */
export function BodySegments({ segments, selected = null, onSelect, tone = 'accent', height = 300, label, className }: BodySegmentsProps) {
  const glowId = useId()
  const width = Math.round(height * ASPECT)

  const select = (id: SegmentId) => {
    if (!onSelect) return
    haptics.select()
    onSelect(selected === id ? null : id)
  }

  const fill = (id: SegmentId) => {
    const datum = segments[id]
    const color = toneVar[datum?.tone ?? tone]
    if (!datum) return 'var(--color-surface-4)'
    const amount = Math.round(20 + 80 * Math.min(1, Math.max(0, datum.intensity ?? 0.5)) ** 0.85)
    return `color-mix(in oklab, ${color} ${amount}%, var(--color-surface-4))`
  }

  const block = (id: SegmentId, align: 'left' | 'right' | 'center') => {
    const datum = segments[id]
    const isSelected = selected === id
    const content = (
      <>
        <span className={cn('tick block', isSelected && 'text-fg')}>{NAMES[id]}</span>
        <span className="display mt-1 block text-2xl leading-none text-fg">{datum?.value ?? '–'}</span>
        {datum?.detail ? <span className="mt-1 block text-xs text-fg-2">{datum.detail}</span> : null}
      </>
    )
    const classes = cn(
      'block min-w-0 rounded-sm px-1.5 py-1.5 transition-colors duration-(--dur-base) ease-out',
      align === 'left' ? 'text-left' : align === 'right' ? 'text-right' : 'text-center',
      isSelected && 'bg-white/6',
    )
    return onSelect ? (
      <button key={id} type="button" aria-pressed={isSelected} onClick={() => select(id)} className={cn(classes, 'press active:bg-white/8')}>
        {content}
      </button>
    ) : (
      <div key={id} className={classes}>
        {content}
      </div>
    )
  }

  return (
    <div role="group" aria-label={label} className={className}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-1">
        <div className="flex flex-col justify-around py-6">{LEFT_COLUMN.map((id) => block(id, 'left'))}</div>

        <svg viewBox={VIEW_BOX} width={width} height={height} className="block overflow-visible" aria-hidden>
          <defs>
            <filter id={glowId} x="-30%" y="-10%" width="160%" height="120%">
              <feGaussianBlur stdDeviation="3" />
            </filter>
          </defs>
          {BODY_SEGMENTS.map((segment) => {
            if (segment.id === 'head') {
              return <path key="head" d={segment.d} style={{ fill: 'var(--color-surface-3)', stroke: 'var(--color-line-strong)', strokeWidth: 0.4 }} />
            }
            const id = segment.id
            const isSelected = selected === id
            const dimmed = selected != null && !isSelected
            return (
              <g key={id} style={{ opacity: dimmed ? 0.45 : 1, transition: 'opacity var(--dur-base) var(--ease-out)' }}>
                {isSelected ? <path d={segment.d} filter={`url(#${glowId})`} style={{ fill: toneVar[segments[id]?.tone ?? tone], opacity: 0.45 }} /> : null}
                <path
                  d={segment.d}
                  onClick={onSelect ? () => select(id) : undefined}
                  style={{
                    fill: fill(id),
                    stroke: isSelected ? 'var(--color-fg)' : 'var(--color-ground)',
                    strokeWidth: isSelected ? 0.7 : 0.9,
                    cursor: onSelect ? 'pointer' : undefined,
                    transition: 'fill var(--dur-slow) var(--ease-out)',
                  }}
                />
              </g>
            )
          })}
        </svg>

        <div className="flex flex-col justify-around py-6">{RIGHT_COLUMN.map((id) => block(id, 'right'))}</div>
      </div>
      <div className="mt-1 flex justify-center">{block('torso', 'center')}</div>
    </div>
  )
}
