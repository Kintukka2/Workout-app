/**
 * Scroll plumbing for screens. The page never scrolls; each screen owns one
 * scroll area. This module remembers where each area was and puts it back.
 *
 *   const scrollRef = useScreenScroll()            // inside a Screen: its scroll element
 *   useVirtualizer({ getScrollElement: () => scrollRef.current, ... })
 */
import { createContext, useContext, useLayoutEffect, type RefObject } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { scrollBehavior } from './motion'

const positions = new Map<string, number>()

/** Fired on `window` when the active tab is tapped again: scroll areas go to the top. */
export const SCROLL_TOP_EVENT = 'soma:scrolltop'

export function requestScrollTop(): void {
  window.dispatchEvent(new Event(SCROLL_TOP_EVENT))
}

export interface ScrollRestoreOptions {
  /**
   * `history` restores only when arriving by back or forward (pushed screens).
   * `always` restores whenever the screen is shown again (tab roots, which
   * keep their place like native tabs).
   */
  mode?: 'history' | 'always'
  /** Distinguishes several scroll areas on one screen. */
  id?: string
}

/**
 * Remember and restore `scrollTop` for an element. Content often arrives a
 * moment after the screen (live queries), so the restore is retried while the
 * area grows, and abandoned as soon as the user touches it.
 */
export function useScrollRestoration(ref: RefObject<HTMLElement | null>, options: ScrollRestoreOptions = {}): void {
  const { mode = 'history', id = 'main' } = options
  const location = useLocation()
  const navigationType = useNavigationType()
  const key = `${mode === 'always' ? location.pathname : location.key}#${id}`

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return

    const saved = positions.get(key)
    const shouldRestore = saved != null && saved > 0 && (mode === 'always' || navigationType === 'POP')
    let observer: ResizeObserver | undefined
    let timer: number | undefined

    const stopRestoring = () => {
      observer?.disconnect()
      observer = undefined
      if (timer) window.clearTimeout(timer)
      el.removeEventListener('pointerdown', stopRestoring)
      el.removeEventListener('wheel', stopRestoring)
    }

    if (shouldRestore) {
      const apply = () => {
        el.scrollTop = saved
        if (el.scrollTop >= saved - 1) stopRestoring()
      }
      apply()
      if (el.scrollTop < saved - 1) {
        observer = new ResizeObserver(apply)
        for (const child of Array.from(el.children)) observer.observe(child)
        timer = window.setTimeout(stopRestoring, 1500)
        el.addEventListener('pointerdown', stopRestoring, { passive: true })
        el.addEventListener('wheel', stopRestoring, { passive: true })
      }
    } else {
      el.scrollTop = 0
    }

    const onScroll = () => positions.set(key, el.scrollTop)
    const onScrollTop = () => el.scrollTo({ top: 0, behavior: scrollBehavior() })
    el.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener(SCROLL_TOP_EVENT, onScrollTop)

    return () => {
      stopRestoring()
      el.removeEventListener('scroll', onScroll)
      window.removeEventListener(SCROLL_TOP_EVENT, onScrollTop)
    }
    // navigationType is read once per location on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ref, mode])
}

const ScreenScrollContext = createContext<RefObject<HTMLDivElement | null> | null>(null)

export const ScreenScrollProvider = ScreenScrollContext.Provider

/**
 * The scroll element of the enclosing `Screen` or `TabScreen`. Hand it to a
 * virtualizer, or use it to scroll programmatically.
 */
export function useScreenScroll(): RefObject<HTMLDivElement | null> {
  const ref = useContext(ScreenScrollContext)
  if (!ref) throw new Error('useScreenScroll must be used inside <Screen> or <TabScreen>')
  return ref
}
