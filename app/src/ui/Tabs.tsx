import * as TabsPrimitive from '@radix-ui/react-tabs'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from './cn'
import { haptics } from './haptics'
import { scrollBehavior } from './motion'
import { toneSolid, type Tone } from './tone'

export interface TabDef<T extends string> {
  value: T
  label: ReactNode
  /** Small count after the label. */
  badge?: ReactNode
  disabled?: boolean
}

export interface TabsProps<T extends string> {
  value: T
  onValueChange: (value: T) => void
  tabs: readonly TabDef<T>[]
  /** What the tabs switch between, for screen readers. */
  label: string
  /** `TabPanel`s, one per tab value. */
  children?: ReactNode
  /** Tabs share the width equally instead of hugging their labels. */
  stretch?: boolean
  /** Bleed the tab list to the screen edges (inside a padded screen body). */
  bleed?: boolean
  /** Colour of the rule under the active tab. Default `neutral`: off-white, like every selected state. */
  tone?: Tone
  className?: string
  listClassName?: string
}

/**
 * Tabs for switching between different content on one screen (Routines /
 * Programs / Exercises). An off-white rule springs under the active tab. Wrap
 * each view in a `TabPanel` with the matching value.
 */
export function Tabs<T extends string>({
  value,
  onValueChange,
  tabs,
  label,
  children,
  stretch,
  bleed,
  tone = 'neutral',
  className,
  listClassName,
}: TabsProps<T>) {
  const listRef = useRef<HTMLDivElement>(null)
  const [indicator, setIndicator] = useState<{ x: number; w: number } | null>(null)

  // Measure the active tab and keep the rule under it, including on resize.
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const measure = () => {
      const active = list.querySelector<HTMLElement>('[role="tab"][data-state="active"]')
      if (!active) return
      const labelEl = active.querySelector<HTMLElement>('[data-tab-label]') ?? active
      const x = active.offsetLeft + labelEl.offsetLeft
      setIndicator((prev) => (prev && prev.x === x && prev.w === labelEl.offsetWidth ? prev : { x, w: labelEl.offsetWidth }))
      // Keep the active tab in view when the list scrolls sideways.
      const overflowLeft = active.offsetLeft - list.scrollLeft
      const overflowRight = active.offsetLeft + active.offsetWidth - (list.scrollLeft + list.clientWidth)
      if (overflowLeft < 0) list.scrollTo({ left: active.offsetLeft - 20, behavior: scrollBehavior() })
      else if (overflowRight > 0) list.scrollTo({ left: list.scrollLeft + overflowRight + 20, behavior: scrollBehavior() })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    void document.fonts?.ready.then(measure)
    return () => observer.disconnect()
  }, [value, tabs])

  return (
    <TabsPrimitive.Root
      value={value}
      onValueChange={(next) => {
        haptics.select()
        onValueChange(next as T)
      }}
      className={className}
    >
      <TabsPrimitive.List
        ref={listRef}
        aria-label={label}
        className={cn(
          'scroll-x relative flex border-b border-line',
          stretch ? 'gap-0' : 'gap-6',
          bleed && '-mx-gutter px-gutter',
          listClassName,
        )}
      >
        {tabs.map((tab) => (
          <TabsPrimitive.Trigger
            key={tab.value}
            value={tab.value}
            disabled={tab.disabled}
            className={cn(
              'relative flex h-12 shrink-0 items-center justify-center outline-offset-[-2px]',
              'text-base font-medium text-fg-2 transition-colors duration-(--dur-base) ease-out',
              'data-[state=active]:text-fg disabled:opacity-40',
              stretch && 'min-w-0 flex-1',
            )}
          >
            <span data-tab-label className="flex items-center gap-1.5">
              {tab.label}
              {tab.badge != null ? (
                <span className="rounded-full bg-white/8 px-1.5 py-px font-mono text-micro text-fg-2">{tab.badge}</span>
              ) : null}
            </span>
          </TabsPrimitive.Trigger>
        ))}
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full',
            'transition-[translate,width,opacity] duration-(--dur-spring) ease-spring',
            !indicator && 'opacity-0',
          )}
          style={{ background: toneSolid[tone], ...(indicator ? { width: indicator.w, translate: `${indicator.x}px 0` } : null) }}
        />
      </TabsPrimitive.List>
      {children}
    </TabsPrimitive.Root>
  )
}

export interface TabPanelProps {
  value: string
  children: ReactNode
  className?: string
  /** Keep the panel mounted while hidden, to preserve its state and scroll. */
  keepMounted?: boolean
}

/** Content of one tab. Fades in when it becomes active. */
export function TabPanel({ value, children, className, keepMounted }: TabPanelProps) {
  return (
    <TabsPrimitive.Content
      value={value}
      forceMount={keepMounted || undefined}
      className={cn('pt-4 outline-none data-[state=active]:animate-fade-in data-[state=inactive]:hidden', className)}
    >
      {children}
    </TabsPrimitive.Content>
  )
}
