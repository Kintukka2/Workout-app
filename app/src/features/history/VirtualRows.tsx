import { useVirtualizer } from '@tanstack/react-virtual'
import { useLayoutEffect, useRef, useState, type Key, type ReactNode } from 'react'
import { cn, useScreenScroll } from '@/ui'

export interface VirtualRowsProps<T> {
  items: readonly T[]
  /** A guess at a row's height in pixels; rows are measured once drawn. */
  estimateSize: (item: T, index: number) => number
  getKey: (item: T, index: number) => Key
  children: (item: T, index: number) => ReactNode
  /** Space between rows in pixels. */
  gap?: number
  className?: string
}

/**
 * A long list that only draws the rows near the viewport. It scrolls with the
 * enclosing `Screen`, wherever on the screen it sits, and rows may have any
 * height.
 */
export function VirtualRows<T>({ items, estimateSize, getKey, children, gap = 0, className }: VirtualRowsProps<T>) {
  const scrollRef = useScreenScroll()
  const listRef = useRef<HTMLDivElement>(null)
  const [offset, setOffset] = useState(0)

  // Where the list starts inside the scroll area: under a header, tabs or filter chips.
  useLayoutEffect(() => {
    const list = listRef.current
    const scroller = scrollRef.current
    if (!list || !scroller) return
    const measure = () => {
      const next = Math.round(list.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop)
      setOffset((previous) => (Math.abs(previous - next) > 1 ? next : previous))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [scrollRef, items.length])

  // TanStack Virtual hands out functions that cannot be memoised, which is fine here: nothing below is memoised.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (index) => estimateSize(items[index], index),
    getItemKey: (index) => getKey(items[index], index),
    overscan: 6,
    gap,
    scrollMargin: offset,
  })

  return (
    <div ref={listRef} className={cn('relative w-full', className)} style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map((row) => (
        <div
          key={row.key}
          ref={virtualizer.measureElement}
          data-index={row.index}
          className="absolute top-0 left-0 w-full"
          style={{ transform: `translateY(${row.start - virtualizer.options.scrollMargin}px)` }}
        >
          {children(items[row.index], row.index)}
        </div>
      ))}
    </div>
  )
}
