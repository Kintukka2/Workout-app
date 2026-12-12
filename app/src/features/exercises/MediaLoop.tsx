import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'
import { prefersReducedMotion } from '@/ui/motion'
import { SCHEMATIC_FILTER } from './media'

export interface MediaLoopProps {
  /** One or two stills, start position first. */
  frames: readonly string[]
  /** The exercise's name, for the accessible description. */
  name: string
  /** Called when a still cannot be loaded, so the screen can show the body figure instead. */
  onError?: () => void
  className?: string
}

/** How long each position is held, and how long the fade between them takes, in milliseconds. */
const HOLD_MS = 1500
const FADE_MS = 720

/**
 * The stills of an exercise as a demonstration. With two frames it fades
 * gently from the start position to the end position and back, which is
 * enough to read the movement. It pauses when tapped, when it scrolls out of
 * view and when the app is in the background, and it does not start by itself
 * under reduced motion. One frame is shown as it is.
 */
export function MediaLoop({ frames, name, onError, className }: MediaLoopProps) {
  const hasLoop = frames.length >= 2
  const [frame, setFrame] = useState(hasLoop ? 0 : frames.length - 1)
  const [playing, setPlaying] = useState(() => hasLoop && !prefersReducedMotion())
  const [loaded, setLoaded] = useState(0)
  const [visible, setVisible] = useState(true)
  const rootRef = useRef<HTMLDivElement>(null)
  const ready = loaded >= frames.length
  const running = hasLoop && playing && ready && visible

  // Alternate between the two positions while running.
  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setFrame((current) => (current === 0 ? 1 : 0)), HOLD_MS + FADE_MS)
    return () => window.clearInterval(timer)
  }, [running])

  // Nothing loops unseen: stop when off screen or in the background.
  useEffect(() => {
    const root = rootRef.current
    if (!root || !hasLoop) return
    let onScreen = true
    const update = () => setVisible(onScreen && document.visibilityState === 'visible')
    const observer = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry?.isIntersecting ?? true
        update()
      },
      { threshold: 0.25 },
    )
    observer.observe(root)
    document.addEventListener('visibilitychange', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [hasLoop])

  const toggle = () => {
    haptics.tap()
    if (playing) {
      setPlaying(false)
    } else {
      // Starting again moves on at once, so the tap is answered.
      setFrame((current) => (current === 0 ? 1 : 0))
      setPlaying(true)
    }
  }

  const stills = (
    <>
      {frames.map((src, index) => (
        <img
          key={src}
          src={src}
          alt=""
          width={320}
          height={320}
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded((count) => count + 1)}
          onError={onError}
          className="absolute inset-0 m-auto size-full max-h-[300px] max-w-[300px] object-contain"
          style={{
            filter: SCHEMATIC_FILTER,
            opacity: ready && index === frame ? 1 : 0,
            transition: `opacity ${FADE_MS}ms cubic-bezier(0.4, 0, 0.2, 1)`,
          }}
        />
      ))}
    </>
  )

  return (
    <div
      ref={rootRef}
      className={cn('hl relative isolate h-[280px] overflow-hidden rounded-lg border border-line bg-black', className)}
    >
      {hasLoop ? (
        <button
          type="button"
          onClick={toggle}
          aria-label={`${name}: start and end position. ${playing ? 'Pause' : 'Play'} the demonstration`}
          aria-pressed={playing}
          className="absolute inset-0"
        >
          {stills}
        </button>
      ) : (
        <div role="img" aria-label={`${name}: position`} className="absolute inset-0">
          {stills}
        </div>
      )}

      {/* HUD: corner brackets, the position on show and the loop state. */}
      <span aria-hidden className="pointer-events-none absolute top-3 left-3 size-3 border-t border-l border-line-strong" />
      <span aria-hidden className="pointer-events-none absolute top-3 right-3 size-3 border-t border-r border-line-strong" />
      <span aria-hidden className="pointer-events-none absolute bottom-3 left-3 size-3 border-b border-l border-line-strong" />
      <span aria-hidden className="pointer-events-none absolute right-3 bottom-3 size-3 border-r border-b border-line-strong" />

      {hasLoop ? (
        <div aria-hidden className="pointer-events-none absolute inset-x-6 bottom-5 flex items-center justify-between">
          <span className="tick relative h-3.5 w-16">
            {['Start', 'End'].map((label, index) => (
              <span
                key={label}
                className="absolute inset-0 transition-opacity ease-out"
                style={{ opacity: index === frame ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
              >
                {label}
              </span>
            ))}
          </span>
          <span className="flex items-center gap-2.5">
            <span className="flex gap-1">
              {[0, 1].map((index) => (
                <span
                  key={index}
                  className={cn('h-0.5 w-4 rounded-full transition-colors ease-out', index === frame ? 'bg-fg' : 'bg-fg-3')}
                  style={{ transitionDuration: `${FADE_MS}ms` }}
                />
              ))}
            </span>
            <span className="grid size-5 place-items-center text-fg-2">
              {playing ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 fill-current" />}
            </span>
          </span>
        </div>
      ) : null}
    </div>
  )
}
