/**
 * The WebGL half of BodyHologram, loaded on demand: the figure, the code that
 * scatters points over it and the code that draws them stay out of the main
 * bundle. This component owns the engine's lifetime and feeds it props; all
 * drawing is in `engine.ts`.
 */
import { useEffect, useRef } from 'react'
import { TONES, toneVar, type Tone } from '../../tone'
import type { SegmentId } from '../geometry'
import { loadPointCloud } from './cloud'
import { HologramEngine, HologramUnavailable } from './engine'
import { buildKey, SEGMENT_IDS, type HologramBuild } from './figure'
import { computeLook, parseColor, sameLook, type HologramLook, type HologramPalette, type RGB, type SegmentLight } from './look'

export interface HologramCanvasProps {
  segments?: Partial<Record<SegmentId, SegmentLight | undefined>>
  selected: SegmentId | null
  tone: Tone
  build?: HologramBuild
  interactive: boolean
  /** Reduced motion: one still frame, no sweep and no inertia. */
  still: boolean
  label: string
  /** Called with the segment under a tap, or null when the tap missed every segment. */
  onPick: (segment: SegmentId | null) => void
  /** Arrow up or down on the focused figure: move the selection by -1 or +1; 0 clears it. */
  onStep: (delta: number) => void
  /** The first frame has been drawn. */
  onReady: () => void
  /** `unavailable`: no WebGL 2 context, or the driver rejected the shaders. `lost`: the context was taken away. */
  onFail: (reason: 'unavailable' | 'lost') => void
}

const GREY: RGB = [0.64, 0.66, 0.63]

/** The tones as numbers, read from the design tokens on the element. */
function readPalette(element: Element): HologramPalette {
  const style = getComputedStyle(element)
  const resolve = (css: string): RGB => {
    const token = /var\((--[\w-]+)\)/.exec(css)?.[1]
    return parseColor(token ? style.getPropertyValue(token) : css) ?? GREY
  }
  const tones = Object.fromEntries(TONES.map((tone) => [tone, resolve(toneVar[tone])])) as Record<Tone, RGB>
  // Unlit points: the neutral grey with a breath of the accent, a dim grey-green.
  const unlit: RGB = [
    tones.neutral[0] + (tones.accent[0] - tones.neutral[0]) * 0.12,
    tones.neutral[1] + (tones.accent[1] - tones.neutral[1]) * 0.12,
    tones.neutral[2] + (tones.accent[2] - tones.neutral[2]) * 0.12,
  ]
  return { tones, unlit, line: resolve('var(--color-fg)') }
}

export default function HologramCanvas(props: HologramCanvasProps) {
  const { segments, selected, tone, build, interactive, still, label } = props
  const host = useRef<HTMLDivElement>(null)
  const engine = useRef<HologramEngine | null>(null)
  const palette = useRef<HologramPalette | null>(null)
  const look = useRef<HologramLook | null>(null)
  // The engine outlives renders; it always calls the latest handlers and reads the latest props.
  const latest = useRef(props)
  useEffect(() => {
    latest.current = props
  })

  // The engine lives as long as the component. It takes its WebGL context at
  // once, so a browser without one is found out before any points are computed.
  useEffect(() => {
    const element = host.current
    if (!element) return
    try {
      const now = latest.current
      palette.current = readPalette(element)
      look.current = computeLook(now, palette.current)
      engine.current = new HologramEngine({
        host: element,
        look: look.current,
        line: palette.current.line,
        label: now.label,
        className: 'block size-full select-none outline-offset-[-2px]',
        interactive: now.interactive,
        still: now.still,
        onPick: (region) => latest.current.onPick(region > 0 ? SEGMENT_IDS[region - 1] : null),
        onStep: (delta) => latest.current.onStep(delta),
        onReady: () => latest.current.onReady(),
        onLost: () => latest.current.onFail('lost'),
      })
    } catch (error) {
      // No context is an expected case. Anything else, rejected shaders included, should be seen while developing.
      const expected = error instanceof HologramUnavailable && error.message === 'WebGL 2 is not available'
      if (!expected && import.meta.env.DEV) console.error(error)
      latest.current.onFail('unavailable')
    }
    return () => {
      engine.current?.dispose()
      engine.current = null
    }
  }, [])

  // The points for the current build: computed in slices off the critical path, and cached.
  const key = buildKey(build)
  useEffect(() => {
    if (!engine.current) return
    let cancelled = false
    loadPointCloud(latest.current.build).then(
      (cloud) => {
        if (!cancelled) engine.current?.setCloud(cloud)
      },
      // Should the points fail to compute, the SVG is a better sight than an empty canvas.
      () => {
        if (!cancelled) latest.current.onFail('unavailable')
      },
    )
    return () => {
      cancelled = true
    }
    // The build is read through `latest`; `key` is its identity.
  }, [key])

  // Every render: recompute the look, and hand it over only when it changed.
  useEffect(() => {
    if (!engine.current || !palette.current) return
    const next = computeLook({ segments, selected, tone }, palette.current)
    if (look.current && sameLook(look.current, next)) return
    look.current = next
    engine.current.setLook(next)
  })

  useEffect(() => {
    engine.current?.setInteractive(interactive)
  }, [interactive])

  useEffect(() => {
    engine.current?.setStill(still)
  }, [still])

  useEffect(() => {
    engine.current?.setLabel(label)
  }, [label])

  return <div ref={host} className="absolute inset-0" />
}
