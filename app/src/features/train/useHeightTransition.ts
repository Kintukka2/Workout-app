import { useLayoutEffect, useRef, type RefObject } from 'react'

/** A little longer than the spring, in case its end is never reported. */
const RELEASE_AFTER_MS = 700

/**
 * Eases an element's height from what it was to what it has become, each
 * time `key` changes. The height is held only for the length of the
 * transition: between changes the element keeps its natural height, so
 * nothing here stands in the way of layout.
 *
 * @param skip read at the change; while it holds `true` the new height applies at once
 */
export function useHeightTransition(ref: RefObject<HTMLElement | null>, key: string, skip?: RefObject<boolean>): void {
  /** The height the element last had, natural or part-way through a transition. */
  const height = useRef<number | null>(null)
  const lastKey = useRef(key)

  // Follow the natural height while nothing is being eased.
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(() => {
      if (element.style.height === '') height.current = element.offsetHeight
    })
    observer.observe(element)
    height.current = element.offsetHeight
    return () => observer.disconnect()
  }, [ref])

  useLayoutEffect(() => {
    const element = ref.current
    if (!element || lastKey.current === key) return
    lastKey.current = key
    const from = height.current
    const to = element.offsetHeight
    height.current = to
    if (from === null || Math.abs(from - to) < 1 || skip?.current) return

    const release = () => {
      element.style.transition = ''
      element.style.height = ''
      element.style.overflow = ''
    }
    element.style.overflow = 'clip'
    element.style.height = `${from}px`
    // Read it back, so the browser takes the starting height before the target is set.
    void element.offsetHeight
    element.style.transition = 'height var(--dur-spring) var(--ease-spring)'
    element.style.height = `${to}px`

    const onEnd = (event: TransitionEvent) => {
      if (event.target === element && event.propertyName === 'height') release()
    }
    element.addEventListener('transitionend', onEnd)
    const timer = window.setTimeout(release, RELEASE_AFTER_MS)
    return () => {
      element.removeEventListener('transitionend', onEnd)
      window.clearTimeout(timer)
      // Interrupted by another change: that one starts from where this one got to.
      height.current = element.offsetHeight
      release()
    }
  }, [ref, key, skip])
}
