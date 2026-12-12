import { Trash2 } from 'lucide-react'
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from './cn'
import { haptics } from './haptics'
import { spring } from './motion'

export interface SwipeRowProps {
  children: ReactNode
  /** Called when the row is deleted, by the button or by a full swipe. */
  onDelete: () => void
  /** Label of the revealed action. Default "Delete". */
  actionLabel?: string
  /** Icon of the revealed action. Default a bin. */
  actionIcon?: ReactNode
  /** Swiping most of the way across deletes without a second tap. Default true. */
  fullSwipe?: boolean
  disabled?: boolean
  className?: string
}

const ACTION_WIDTH = 88

/**
 * Swipe a row left to reveal Delete; keep swiping to delete in one motion.
 * The revealed button is a real button, so the action is also reachable by
 * keyboard and screen reader. Pair the delete with `toast.undo()` rather than
 * a confirmation.
 */
export function SwipeRow({ children, onDelete, actionLabel = 'Delete', actionIcon, fullSwipe = true, disabled, className }: SwipeRowProps) {
  const x = useMotionValue(0)
  const rowRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const armed = useRef(false)
  // The action grows from the right edge as the row slides away.
  const actionWidth = useTransform(x, (value) => Math.max(ACTION_WIDTH, -value))
  const actionOpacity = useTransform(x, [-ACTION_WIDTH * 0.6, -8, 0], [1, 0.2, 0])

  const settle = (to: number) => {
    setOpen(to !== 0)
    void animate(x, to, spring.touch)
  }

  const remove = () => {
    haptics.warning()
    const width = rowRef.current?.offsetWidth ?? 400
    void animate(x, -width, { duration: 0.16, ease: [0.3, 0, 1, 1] }).then(onDelete)
  }

  // Tapping anywhere else closes an open row.
  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      if (!rowRef.current?.contains(event.target as Node)) settle(0)
    }
    document.addEventListener('pointerdown', close, true)
    return () => document.removeEventListener('pointerdown', close, true)
    // settle is stable enough for this listener's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // A tick when the swipe crosses the point of no return, and again if it comes back.
  const onDrag = () => {
    if (!fullSwipe) return
    const width = rowRef.current?.offsetWidth ?? 400
    const past = -x.get() > width * 0.55
    if (past !== armed.current) {
      armed.current = past
      haptics.select()
    }
  }

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const width = rowRef.current?.offsetWidth ?? 400
    const position = x.get()
    if (fullSwipe && (-position > width * 0.55 || (info.velocity.x < -900 && -position > ACTION_WIDTH))) {
      armed.current = false
      remove()
      return
    }
    armed.current = false
    const shouldOpen = position < -ACTION_WIDTH / 2 || info.velocity.x < -300
    settle(shouldOpen && info.velocity.x < 300 ? -ACTION_WIDTH : 0)
  }

  if (disabled) return <div className={className}>{children}</div>

  return (
    <div ref={rowRef} className={cn('relative overflow-hidden', className)}>
      <motion.div className="absolute inset-y-0 right-0 flex justify-start bg-coral" style={{ width: actionWidth, opacity: actionOpacity }}>
        <button
          type="button"
          tabIndex={open ? 0 : -1}
          aria-hidden={!open}
          onClick={remove}
          className="flex h-full shrink-0 flex-col items-center justify-center gap-1 text-ink"
          style={{ width: ACTION_WIDTH }}
        >
          {actionIcon ?? <Trash2 className="size-5" />}
          <span className="font-mono text-micro font-medium tracking-hud uppercase">{actionLabel}</span>
        </button>
      </motion.div>

      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: fullSwipe ? -2000 : -ACTION_WIDTH, right: 0 }}
        dragElastic={{ left: fullSwipe ? 0 : 0.15, right: 0.04 }}
        dragMomentum={false}
        onDrag={onDrag}
        onDragEnd={onDragEnd}
        style={{ x, touchAction: 'pan-y' }}
        className="relative bg-surface-1"
        data-vaul-no-drag
      >
        {children}
      </motion.div>
    </div>
  )
}
