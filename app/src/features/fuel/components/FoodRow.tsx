import { Check, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'
import { StatusPill } from '@/ui/StatusPill'

/** Every food row is this tall, so long lists can be virtualised without measuring. */
export const FOOD_ROW_HEIGHT = 64

export interface FoodRowProps {
  title: string
  /** What the plus adds and what it contains: `1 breast · 150 g · 248 kcal`. */
  subtitle: string
  /** A mono tag after the title: `Meal`. */
  tag?: string
  /** Open the row to choose an amount. */
  onOpen: () => void
  /** Add what the subtitle says, in one tap. */
  onAdd: () => Promise<unknown> | void
  /** Accessible name of the plus: "Add 150 g of chicken breast". */
  addLabel: string
}

/**
 * A food in a list. The row opens the portion picker; the plus at its end
 * logs the usual portion at once and turns into a tick for a moment.
 */
export function FoodRow({ title, subtitle, tag, onOpen, onAdd, addLabel }: FoodRowProps) {
  const [state, setState] = useState<'idle' | 'busy' | 'added'>('idle')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const add = async () => {
    if (state === 'busy') return
    haptics.tap()
    setState('busy')
    try {
      await onAdd()
      setState('added')
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setState('idle'), 1400)
    } catch {
      setState('idle')
    }
  }

  return (
    <div className="flex items-center" style={{ height: FOOD_ROW_HEIGHT }} data-food-row={title}>
      <button
        type="button"
        onClick={() => {
          haptics.tap()
          onOpen()
        }}
        className="flex h-full min-w-0 flex-1 flex-col justify-center pl-4 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/5"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-base font-medium text-fg">{title}</span>
          {tag ? (
            <StatusPill size="sm" variant="outline" dot={false}>
              {tag}
            </StatusPill>
          ) : null}
        </span>
        <span className="mt-0.5 block truncate text-sm text-fg-2">{subtitle}</span>
      </button>
      <button
        type="button"
        aria-label={addLabel}
        onClick={() => void add()}
        className="press grid h-full w-16 shrink-0 place-items-center"
      >
        <span
          className={cn(
            'hl grid size-9 place-items-center rounded-full border transition-colors duration-(--dur-base) ease-out',
            state === 'added' ? 'border-transparent bg-fg text-ink' : 'border-line-strong bg-surface-3 text-fg',
          )}
        >
          {state === 'added' ? <Check className="size-[18px] animate-pop" strokeWidth={2.5} /> : <Plus className="size-[18px]" />}
        </span>
      </button>
    </div>
  )
}
