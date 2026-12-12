import { useVirtualizer } from '@tanstack/react-virtual'
import { useCallback, type ReactNode } from 'react'
import type { Exercise } from '@/data/types'
import { formatNumber } from '@/ui/format'
import { EXERCISE_ROW_HEIGHT } from './ExerciseRow'
import type { ExerciseListItem } from './filters'

const HEADER_HEIGHT = 40

export interface ExerciseListProps {
  /** Section headers and exercises, in order. */
  items: readonly ExerciseListItem[]
  /**
   * The element that scrolls: the sheet's list area, or the screen's scroll
   * element. Pass the element itself, held in state, not a ref: the list
   * mounts before an ancestor's ref is attached, and the virtualizer has to
   * hear about the element when it arrives.
   */
  scrollElement: HTMLElement | null
  /**
   * Distance from the top of the scrolled content to the top of this list,
   * when other content comes before it in the same scroll area.
   */
  scrollMargin?: number
  /** Draws one exercise. Rows must be `EXERCISE_ROW_HEIGHT` tall. */
  renderRow: (exercise: Exercise) => ReactNode
  /** Accessible name of the list. */
  label: string
}

const sizeOf = (item: ExerciseListItem | undefined): number => (item?.kind === 'header' ? HEADER_HEIGHT : EXERCISE_ROW_HEIGHT)

/**
 * A virtualised list of exercises under mono section headers. Only the rows
 * near the viewport exist, so the whole library scrolls like a short list.
 */
export function ExerciseList({ items, scrollElement, scrollMargin = 0, renderRow, label }: ExerciseListProps) {
  // Until the scroll element is known the list holds its full height and no rows. The
  // screen can then restore its scroll position, and the virtualizer starts from there:
  // mounted earlier, it would take the offset to be zero and scroll the element back to it.
  if (!scrollElement) {
    const height = items.reduce((sum, item) => sum + sizeOf(item), 0)
    return <div role="list" aria-label={label} aria-busy className="w-full" style={{ height }} />
  }
  return <VirtualRows items={items} scrollElement={scrollElement} scrollMargin={scrollMargin} renderRow={renderRow} label={label} />
}

function VirtualRows({ items, scrollElement, scrollMargin, renderRow, label }: Required<ExerciseListProps> & { scrollElement: HTMLElement }) {
  const estimateSize = useCallback((index: number) => sizeOf(items[index]), [items])
  // A new function whenever the items change, which is also what makes the
  // virtualizer lay the list out again.
  const getItemKey = useCallback((index: number) => items[index]?.key ?? index, [items])

  // TanStack Virtual hands out functions that cannot be memoised, which is fine here: nothing below is memoised.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollElement,
    estimateSize,
    getItemKey,
    overscan: 8,
    scrollMargin,
    initialOffset: () => scrollElement.scrollTop,
  })

  return (
    <div role="list" aria-label={label} className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map((row) => {
        const item = items[row.index]
        if (!item) return null
        return (
          <div
            key={row.key}
            role="listitem"
            className="absolute top-0 left-0 w-full"
            style={{ height: row.size, transform: `translateY(${row.start - scrollMargin}px)` }}
          >
            {item.kind === 'header' ? (
              <div className="flex h-full items-end justify-between gap-3 px-gutter pb-2">
                <span className="eyebrow truncate">{item.label}</span>
                {item.count !== undefined ? <span className="tick shrink-0">{formatNumber(item.count)}</span> : null}
              </div>
            ) : (
              renderRow(item.exercise)
            )}
          </div>
        )
      })}
    </div>
  )
}
