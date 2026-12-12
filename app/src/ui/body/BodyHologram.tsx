import { useEffect, useState, useSyncExternalStore, type ComponentType, type ReactNode } from 'react'
import { cn } from '../cn'
import { formatPercent } from '../format'
import { haptics } from '../haptics'
import type { Tone } from '../tone'
import { BodySegments, type SegmentDatum } from './BodySegments'
import { BODY_VIEW_BOX, type SegmentId } from './geometry'
import type { HologramBuild } from './hologram/figure'
import type { HologramCanvasProps } from './hologram/HologramCanvas'

/*
 * Everything WebGL lives behind this import and arrives in its own chunk the
 * first time a hologram is shown: the procedural figure, the point sampler
 * and the renderer. Only types are imported from `./hologram` above, so none
 * of it reaches the main bundle.
 */
let canvasModule: ComponentType<HologramCanvasProps> | null = null
const loadCanvas = () =>
  import('./hologram/HologramCanvas').then((module) => {
    canvasModule = module.default
    return module.default
  })

export type { HologramBuild }

export interface HologramSegment {
  /** The main figure: "3.42 kg". Shown beside the figure, as in `BodySegments`. */
  value?: ReactNode
  /** Second line: "104% of typical". */
  detail?: ReactNode
  /** How strongly the segment glows, 0 to 1. Default 0.5. */
  intensity?: number
  /** Hue of this segment, when it encodes a state: mint in range, amber under, coral over. */
  tone?: Tone
}

export interface BodyHologramProps {
  /**
   * Data per segment. Sides are the body's own: `left_arm` is the person's left arm.
   * A segment that is left out stays unlit. Give any segment a `value` or a `detail`
   * and all five are labelled around the figure, as in `BodySegments`; give only
   * intensities and the figure stands alone.
   */
  segments?: Partial<Record<SegmentId, HologramSegment>>
  selected?: SegmentId | null
  /** Makes segments tappable. Receives the segment, or `null` when the selected one or empty space is tapped. */
  onSelect?: (segment: SegmentId | null) => void
  /** Default hue. */
  tone?: Tone
  /** Height of the figure in CSS pixels. Default 360. */
  height?: number
  /** Accessible name: "Lean mass by segment". */
  label: string
  className?: string
  /** The person's build: each factor scales the matching radii of the figure, 0.8 to 1.2. Default 1. */
  build?: HologramBuild
  /** Drag to turn the figure. Default true. */
  interactive?: boolean
}

const ASPECT = BODY_VIEW_BOX.width / BODY_VIEW_BOX.height

const SEGMENTS: SegmentId[] = ['right_arm', 'left_arm', 'torso', 'right_leg', 'left_leg']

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

/*
 * Reduced motion comes from two places: the system setting, and the app's own
 * switch, which Settings writes to the root element as `data-motion="reduce"`.
 */
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION)
  query.addEventListener('change', onChange)
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] })
  return () => {
    query.removeEventListener('change', onChange)
    observer.disconnect()
  }
}

const prefersReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches || document.documentElement.dataset.motion === 'reduce'

/** Set once a WebGL 2 context could not be had: later holograms go straight to the SVG. */
let webglMissing = typeof window === 'undefined' || !('WebGL2RenderingContext' in window)

/** `loading`: the SVG stands in. `live`: the hologram is drawn. `fallback`: the SVG is all there will be. */
type Phase = 'loading' | 'live' | 'fallback'

/** How often in a row a hologram that lost its context, or could not load, tries again before it settles for the SVG. */
const MAX_RETRIES = 2
/** A hologram that has run this long is trusted again. */
const STEADY_MS = 20_000
/** How long after a failure in plain view the next try waits. */
const RETRY_MS = 1500

/**
 * The three-dimensional counterpart of `BodySegments`: a figure made of
 * thousands of points of light that turns under a finger. Each of the five
 * segments of a body-composition scan glows with its data, and a tap selects
 * one. It takes the same props, so a screen can swap one for the other.
 *
 * The figure of `BodySegments` stands in while the WebGL part loads, where
 * WebGL is not available and after a lost context. With reduced motion the
 * hologram is drawn still: no scan on arrival, no inertia, no fades; it still
 * turns with the finger.
 */
export function BodyHologram({
  segments,
  selected = null,
  onSelect,
  tone = 'accent',
  height = 360,
  label,
  className,
  build,
  interactive = true,
}: BodyHologramProps) {
  const still = useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion, () => false)
  const [phase, setPhase] = useState<Phase>(webglMissing ? 'fallback' : 'loading')
  // The SVG stays for a moment after the hologram's first frame, to fade out over it.
  const [standIn, setStandIn] = useState(true)
  // Each try mounts a new canvas; failures count the tries that went wrong lately.
  const [attempt, setAttempt] = useState(0)
  const [failures, setFailures] = useState(0)
  const [Canvas, setCanvas] = useState<ComponentType<HologramCanvasProps> | null>(() => canvasModule)

  useEffect(() => {
    if (Canvas || phase !== 'loading') return
    let cancelled = false
    loadCanvas().then(
      (component) => {
        if (!cancelled) setCanvas(() => component)
      },
      // Offline before the chunk was cached, most likely: the SVG stays.
      () => {
        if (cancelled) return
        setFailures((n) => n + 1)
        setPhase('fallback')
      },
    )
    return () => {
      cancelled = true
    }
  }, [Canvas, phase, attempt])

  // A lost context, or a chunk that would not load, usually mends itself: try
  // again shortly, or when the app comes back to the foreground, a few times
  // at most. (Too many WebGL canvases on one screen take each other's
  // contexts; trying for ever would have them fight.)
  const retry = phase === 'fallback' && !webglMissing && failures <= MAX_RETRIES
  useEffect(() => {
    if (!retry) return
    const again = () => {
      setAttempt((n) => n + 1)
      setStandIn(true)
      setPhase('loading')
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') again()
    }
    document.addEventListener('visibilitychange', onVisible)
    const timer = document.visibilityState === 'visible' ? window.setTimeout(again, RETRY_MS) : undefined
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.clearTimeout(timer)
    }
  }, [retry])

  useEffect(() => {
    if (phase !== 'live' || failures === 0) return
    const timer = window.setTimeout(() => setFailures(0), STEADY_MS)
    return () => window.clearTimeout(timer)
  }, [phase, failures])

  const labelled = SEGMENTS.some((id) => segments?.[id]?.value != null || segments?.[id]?.detail != null)

  const select = (id: SegmentId | null) => {
    if (!onSelect) return
    const next = id === selected ? null : id
    if (next === selected) return
    haptics.select()
    onSelect(next)
  }

  /** Arrow keys on the figure walk through the segments; past either end nothing is selected. */
  const step = (delta: number) => {
    if (!onSelect) return
    const index = (selected ? SEGMENTS.indexOf(selected) : -1) + delta
    const next = delta === 0 || index < 0 || index >= SEGMENTS.length ? null : SEGMENTS[index]
    if (next === selected) return
    haptics.select()
    onSelect(next)
  }

  const block = (id: SegmentId, align: 'left' | 'right' | 'center') => {
    const datum = segments?.[id]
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
      <button
        key={id}
        type="button"
        aria-pressed={isSelected}
        onClick={() => select(id)}
        className={cn(classes, 'press pointer-events-auto active:bg-white/8')}
      >
        {content}
      </button>
    ) : (
      <div key={id} className={classes}>
        {content}
      </div>
    )
  }

  // The SVG figure with its own labels put away: the labels here are the same in every phase.
  const svgSegments: Partial<Record<SegmentId, SegmentDatum>> = {}
  for (const id of SEGMENTS) {
    const datum = segments?.[id]
    if (datum) svgSegments[id] = { value: null, intensity: datum.intensity, tone: datum.tone }
  }

  return (
    <div role="group" aria-label={label} className={className} data-hologram={phase}>
      <div className="@container relative" style={{ height }}>
        {phase !== 'fallback' && Canvas ? (
          <Canvas
            key={attempt}
            segments={segments}
            selected={selected}
            tone={tone}
            build={build}
            interactive={interactive}
            still={still}
            label={label}
            onPick={select}
            onStep={step}
            onReady={() => setPhase('live')}
            onFail={(reason) => {
              // Without WebGL there is nothing to wait for; a lost context may come back.
              if (reason === 'unavailable') webglMissing = true
              setFailures((n) => n + 1)
              setStandIn(true)
              setPhase('fallback')
            }}
          />
        ) : null}

        {standIn ? (
          <div
            aria-hidden
            className={cn('absolute inset-0', phase === 'live' && 'pointer-events-none animate-fade-out')}
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) setStandIn(false)
            }}
          >
            <BodySegments
              segments={svgSegments}
              selected={selected}
              onSelect={onSelect}
              tone={tone}
              height={height}
              label={label}
              className="[&>div:first-child>div]:invisible [&>div:last-child]:hidden"
            />
          </div>
        ) : null}

        {labelled ? (
          // The labels lie over the figure; only the buttons take touches, the rest falls through to it.
          <div className="pointer-events-none relative grid h-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-1">
            <div className="flex flex-col justify-around py-6">{LEFT_COLUMN.map((id) => block(id, 'left'))}</div>
            {/* The figure's own width, less when the labels would be squeezed under 6.5rem a side. */}
            <div style={{ width: `min(${Math.round(height * ASPECT)}px, 100cqw - 13.5rem)` }} />
            <div className="flex flex-col justify-around py-6">{RIGHT_COLUMN.map((id) => block(id, 'right'))}</div>
          </div>
        ) : null}
      </div>

      {labelled ? (
        <div className="mt-1 flex justify-center">{block('torso', 'center')}</div>
      ) : (
        // Standing alone, the figure is read out instead.
        <ul className="sr-only" aria-live="polite">
          {SEGMENTS.map((id) => {
            const datum = segments?.[id]
            return (
              <li key={id}>
                {NAMES[id]}: {datum ? formatPercent(Math.round(100 * Math.min(1, Math.max(0, datum.intensity ?? 0.5)))) : 'no data'}
                {selected === id ? ', selected' : ''}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
