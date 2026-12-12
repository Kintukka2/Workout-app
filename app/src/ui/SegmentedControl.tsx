import * as RadioGroup from '@radix-ui/react-radio-group'
import type { ReactNode } from 'react'
import { cn } from './cn'
import { haptics } from './haptics'

export interface SegmentOption<T extends string> {
  value: T
  label: ReactNode
  /** Icon before the label. */
  icon?: ReactNode
  /** Accessible name when `label` is not text. */
  ariaLabel?: string
  disabled?: boolean
}

export interface SegmentedControlProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: readonly SegmentOption<T>[]
  /** What the control chooses, for screen readers: "Range", "Unit". */
  label: string
  /** `sm` 32px for card corners (7D / 4W / 12W), `md` 40px for screens. */
  size?: 'sm' | 'md'
  /** Stretch to the container width. Default true for `md`. */
  block?: boolean
  /** Mono caps labels, for short codes like 7D, KG, 1RM. */
  mono?: boolean
  className?: string
}

/**
 * Two to five mutually exclusive views of the same content. The thumb springs
 * between equal-width segments. For navigating between different content use
 * `Tabs`; for filters that can be off use `Chip`.
 */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  size = 'md',
  block,
  mono,
  className,
}: SegmentedControlProps<T>) {
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )
  const count = options.length
  const stretch = block ?? size === 'md'

  return (
    <RadioGroup.Root
      value={value}
      onValueChange={(next) => {
        if (next === value) return
        haptics.select()
        onChange(next as T)
      }}
      orientation="horizontal"
      aria-label={label}
      className={cn(
        'hl relative isolate shrink-0 rounded-full border border-line bg-surface-2 p-1',
        stretch ? 'grid w-full' : 'inline-grid',
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {/* Thumb: one segment wide, moved by translate only. */}
      <span
        aria-hidden
        className="hl-strong pointer-events-none absolute top-1 bottom-1 left-1 -z-10 rounded-full border border-line-strong bg-surface-4 transition-[translate] duration-(--dur-spring) ease-spring"
        style={{ width: `calc((100% - 0.5rem) / ${count})`, translate: `${index * 100}% 0` }}
      />
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          aria-label={option.ariaLabel}
          className={cn(
            'relative flex min-w-0 items-center justify-center gap-1.5 rounded-full outline-offset-[-2px] transition-colors duration-(--dur-base) ease-out',
            'text-fg-2 data-[state=checked]:text-fg disabled:opacity-40',
            size === 'sm' ? 'h-7 min-w-12 px-3 [&_svg]:size-3.5' : 'h-9 min-w-12 px-3 [&_svg]:size-4',
            mono
              ? 'font-mono text-label font-medium tracking-hud uppercase'
              : size === 'sm'
                ? 'text-xs font-medium'
                : 'text-sm font-medium',
            // The pill is 32 or 40px tall; this lifts the tap area to 48px.
            'after:absolute after:inset-x-0 after:top-1/2 after:h-12 after:-translate-y-1/2 after:content-[""]',
          )}
        >
          {option.icon}
          <span className="truncate">{option.label}</span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}
