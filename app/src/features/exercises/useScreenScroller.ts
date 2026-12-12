import { useEffect, useState, type RefObject } from 'react'
import { useScreenScroll } from '@/ui/scroll'

/**
 * The enclosing screen's scroll element, held in state. A component inside a
 * screen mounts before the screen's own ref is attached, so reading
 * `useScreenScroll().current` during the first render (or in a layout effect)
 * gives `null`; this returns the element one render later, which is what a
 * virtualised list needs in order to start measuring.
 */
export function useScreenScroller(): HTMLDivElement | null {
  const ref = useScreenScroll()
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  useEffect(() => {
    setElement(ref.current)
  }, [ref])
  return element
}

/**
 * Distance from the top of the scrolled content to the top of `target`, kept
 * up to date as the content above it changes size. A virtualised list that
 * shares a scroll area with other content needs it as its `scrollMargin`.
 */
export function useScrollMargin(target: RefObject<HTMLElement | null>, scroller: HTMLElement | null): number {
  const [margin, setMargin] = useState(0)
  useEffect(() => {
    const element = target.current
    if (!element || !scroller) return
    const measure = () => {
      const next = Math.round(element.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop)
      setMargin((previous) => (Math.abs(previous - next) < 1 ? previous : next))
    }
    measure()
    // Anything above (or the list itself) changing height moves the list.
    const observer = new ResizeObserver(measure)
    for (const child of Array.from(scroller.children)) observer.observe(child)
    let parent = element.parentElement
    while (parent && parent !== scroller) {
      for (const sibling of Array.from(parent.children)) observer.observe(sibling)
      parent = parent.parentElement
    }
    return () => observer.disconnect()
  }, [target, scroller])
  return margin
}
