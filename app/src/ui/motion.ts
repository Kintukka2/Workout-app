/**
 * Motion presets. One personality for the whole app: precise machinery.
 * Springs for anything a finger moves, short ease-out fades for everything
 * else, exits quicker than entrances, nothing that loops without purpose.
 *
 * Use these with `motion/react`:
 *
 *   <motion.div variants={fadeUp} initial="hidden" animate="show" />
 *   <motion.ul variants={staggerChildren()} initial="hidden" animate="show">
 *
 * The same values exist in CSS as `--ease-*` and `--dur-*` (tokens.css).
 */
import type { Transition, Variants } from 'motion/react'
import { useSyncExternalStore } from 'react'

/** Springs. `touch` is the default for anything pressed, dragged or toggled. */
export const spring = {
  /** stiffness 420, damping 38: settles in about 300ms with no visible overshoot. */
  touch: { type: 'spring', stiffness: 420, damping: 38, mass: 1 },
  /** Larger surfaces: sheets, panels, layout shifts. */
  soft: { type: 'spring', stiffness: 260, damping: 30, mass: 1 },
  /** Small parts that should feel light: thumbs, checkmarks, badges. */
  snap: { type: 'spring', stiffness: 620, damping: 40, mass: 0.8 },
} as const satisfies Record<string, Transition>

/** Seconds. */
export const duration = {
  /** Press and hover feedback. */
  quick: 0.12,
  /** Fades and state changes. */
  base: 0.2,
  /** Arrivals. */
  slow: 0.32,
  /** Chart draw-in. */
  draw: 0.7,
} as const

/** Cubic beziers. `out` is the signature curve. */
export const ease = {
  out: [0.2, 0, 0, 1],
  in: [0.3, 0, 1, 1],
  inOut: [0.4, 0, 0.2, 1],
  /** Entrances: fast start, long soft landing. */
  emph: [0.05, 0.7, 0.1, 1],
} as const satisfies Record<string, [number, number, number, number]>

/** Tween presets. */
export const transition = {
  fade: { duration: duration.base, ease: ease.out },
  enter: { duration: duration.slow, ease: ease.emph },
  exit: { duration: duration.base * 0.7, ease: ease.in },
} as const satisfies Record<string, Transition>

/** Seconds between list items. */
export const STAGGER = 0.024

/** Scale used for press feedback. */
export const PRESS_SCALE = 0.97

/** Props for a `motion` element that should give press feedback. */
export const pressable = {
  whileTap: { scale: PRESS_SCALE },
  transition: spring.touch,
} as const

/** Opacity only. Safe under reduced motion. */
export const fade: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: transition.fade },
  exit: { opacity: 0, transition: transition.exit },
}

/** The standard entrance: rise 10px and fade in. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: transition.enter },
  exit: { opacity: 0, y: 6, transition: transition.exit },
}

/** Popovers, dialogs, badges: grow from 96%. */
export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  show: { opacity: 1, scale: 1, transition: transition.enter },
  exit: { opacity: 0, scale: 0.98, transition: transition.exit },
}

/**
 * Parent variants that release children 24ms apart. The stagger is capped so
 * a long list never takes more than about 300ms to arrive.
 */
export function staggerChildren(count = 12, delay = 0): Variants {
  const step = Math.min(STAGGER, 0.3 / Math.max(1, count))
  return {
    hidden: {},
    show: { transition: { staggerChildren: step, delayChildren: delay } },
    exit: {},
  }
}

// ── Reduced motion ─────────────────────────────────────────────────────────

/*
 * There are two ways to ask for less motion, and both count: the system
 * setting (`prefers-reduced-motion`) and the app's own switch in Settings,
 * which writes `data-motion="reduce"` on <html>.
 *
 * CSS animations and transitions follow both without help (base.css and the
 * Settings stylesheet), and `motion/react` follows the shell's `MotionConfig`.
 * Anything else that moves on its own (the Web Animations API, a canvas, a
 * smooth scroll, a custom element) has to ask here.
 */

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)'

function systemReducesMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(REDUCE_QUERY).matches
}

function appReducesMotion(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduce'
}

/** True when the user asked for less motion, in the system settings or with the app's own switch. */
export function prefersReducedMotion(): boolean {
  return systemReducesMotion() || appReducesMotion()
}

// One watch on the two settings, shared by every component that asks: a screen can hold dozens of
// rolling numbers, and they all want to know the same thing.
const motionListeners = new Set<() => void>()
let stopWatchingMotion: (() => void) | null = null

function watchMotionPreference(): () => void {
  const notify = () => {
    for (const listener of motionListeners) listener()
  }
  const query = typeof window.matchMedia === 'function' ? window.matchMedia(REDUCE_QUERY) : null
  query?.addEventListener('change', notify)
  const observer = new MutationObserver(notify)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] })
  return () => {
    query?.removeEventListener('change', notify)
    observer.disconnect()
  }
}

function subscribeToMotionPreference(onChange: () => void): () => void {
  motionListeners.add(onChange)
  stopWatchingMotion ??= watchMotionPreference()
  return () => {
    motionListeners.delete(onChange)
    if (motionListeners.size === 0) {
      stopWatchingMotion?.()
      stopWatchingMotion = null
    }
  }
}

/** `prefersReducedMotion()` for components: renders again when either setting changes. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribeToMotionPreference, prefersReducedMotion, () => false)
}

/** `behavior` for `scrollTo()` and `scrollIntoView()`: smooth, or at once under reduced motion. */
export function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? 'auto' : 'smooth'
}
