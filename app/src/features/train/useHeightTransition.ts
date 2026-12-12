import { useLayoutEffect, useRef, type RefObject } from 'react'

/** A little longer than the spring, in case its end is never reported. */
const RELEASE_AFTER_MS = 700

/**
 * Eases an element's height from what it was to what it has become, each
 * time `key` changes. The height is held only for the length of the
 * transition: between changes the element keeps its natural height, so
 * nothing here stands in the way of layout.
 *
 * The element must wrap exactly one child that stays mounted: that child is
 * what is measured, so content that arrives a moment after the change (a
 * second render, an image) moves the target instead of ending in a jump.
 *
 * @param skip read at the change; while it holds `true` the new height applies at once
 */
export function useHeightTransition(ref: RefObject<HTMLElement | null>, key: string, skip?: RefObject<boolean>): void {
  /** The height the element last had, natural or part-way through a transition. */
  const height = useRef<number | null>(null)
  const lastKey = useRef(key)

  // Follow the content: remember its height while nothing is eased, retarget while something is.
  useLayoutEffect(() => {
    const element = ref.current
    const content = element?.firstElementChild
    if (!element || !(content instanceof HTMLElement)) return
    const observer = new ResizeObserver(() => {
      if (element.style.height === '') height.current = content.offsetHeight
      else element.style.height = `${content.offsetHeight}px`
    })
    observer.observe(content)
    height.current = content.offsetHeight
    return () => observer.disconnect()
  }, [ref])

  useLayoutEffect(() => {
    const element = ref.current
    const content = element?.firstElementChild
    if (!element || !(content instanceof HTMLElement) || lastKey.current === key) return
    lastKey.current = key
    const from = height.current
    const to = content.offsetHeight
    height.current = to
    if (from === null || Math.abs(from - to) < 1 || skip?.current) return

    const release = () => {
      element.style.transition = ''
      element.style.height = ''
      element.style.overflow = ''
      height.current = content.offsetHeight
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
      // Still under way when the next change arrives: that one starts from where this one got to.
      // (Once it has ended there is nothing to do, and the element already holds the next content.)
      if (element.style.height === '') return
      const reached = element.offsetHeight
      release()
      height.current = reached
    }
  }, [ref, key, skip])
}
