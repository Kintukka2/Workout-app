/**
 * Reorderable lists on dnd-kit.
 *
 *   <SortableList ids={ids} onReorder={setIds}>
 *     {items.map((item) => (
 *       <SortableItem key={item.id} id={item.id}>
 *         {({ handle }) => <ListRow title={item.name} trailing={handle} />}
 *       </SortableItem>
 *     ))}
 *   </SortableList>
 *
 * Dragging starts from the handle, so the row itself can still be tapped,
 * swiped and scrolled. Arrow keys reorder from the keyboard.
 */
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { cn } from './cn'
import { haptics } from './haptics'
import { listSeparators } from './ListRow'

export interface SortableListProps {
  /** Ids in their current order. */
  ids: readonly string[]
  /** New order after a drop, plus the move that produced it. */
  onReorder: (ids: string[], move: { from: number; to: number }) => void
  children: ReactNode
  className?: string
}

/** Provides drag-and-drop ordering to the `SortableItem`s inside it. Vertical lists only. */
export function SortableList({ ids, onReorder, children, className }: SortableListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const from = ids.indexOf(String(active.id))
    const to = ids.indexOf(String(over.id))
    if (from === -1 || to === -1) return
    haptics.tap()
    onReorder(arrayMove([...ids], from, to), { from, to })
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      onDragStart={() => haptics.select()}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={[...ids]} strategy={verticalListSortingStrategy}>
        <div className={cn('relative flex flex-col [&>*+*]:before:left-4', listSeparators, className)}>{children}</div>
      </SortableContext>
    </DndContext>
  )
}

export interface SortableRenderProps {
  /** The grip. Place it in the row; dragging starts from it. */
  handle: ReactNode
  /** True while this item is the one being dragged. */
  dragging: boolean
}

export interface SortableItemProps {
  id: string
  children: (props: SortableRenderProps) => ReactNode
  disabled?: boolean
  className?: string
}

/** One reorderable row. Lifts a surface step and floats while dragged. */
export function SortableItem({ id, children, disabled, className }: SortableItemProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  })

  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 10 : undefined,
  }

  const handle = disabled ? null : (
    <button
      ref={setActivatorNodeRef}
      type="button"
      aria-label="Reorder"
      className="hit relative -mr-1 grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-full text-fg-3 active:cursor-grabbing active:text-fg"
      {...attributes}
      {...listeners}
    >
      <GripVertical className="size-5" />
    </button>
  )

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'relative transition-[background-color,box-shadow] duration-(--dur-base) ease-out',
        isDragging && 'rounded-md bg-surface-3 shadow-float ring-1 ring-line-strong',
        className,
      )}
    >
      {children({ handle, dragging: isDragging })}
    </div>
  )
}
