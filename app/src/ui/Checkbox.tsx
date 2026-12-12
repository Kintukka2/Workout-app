import * as CheckboxPrimitive from '@radix-ui/react-checkbox'
import { useId, type CSSProperties, type ReactNode } from 'react'
import { cn } from './cn'
import { haptics, type HapticKind } from './haptics'
import { toneSolid, type Tone } from './tone'

export interface CheckboxProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Visible label. The whole line is the tap target. */
  children?: ReactNode
  /** Accessible name when there is no visible label. */
  label?: string
  /** `square` for options, `circle` for completing something (a set, a task). */
  shape?: 'square' | 'circle'
  /**
   * Fill while checked. By default a `square` (an option that is selected) is
   * off-white like every selected state, and a `circle` (something done) is
   * lime, the mark of a completed set.
   */
  tone?: Tone
  size?: 'md' | 'lg'
  /** Haptic when it becomes checked. Default `select`; use `success` for completing a set. */
  haptic?: HapticKind
  disabled?: boolean
  className?: string
}

/**
 * Checkbox with a check that draws itself in. Two meanings, told apart by
 * shape: a square selects an option, a circle marks something as done.
 */
export function Checkbox({
  checked,
  onChange,
  children,
  label,
  shape = 'square',
  tone = shape === 'circle' ? 'accent' : 'neutral',
  size = 'md',
  haptic = 'select',
  disabled,
  className,
}: CheckboxProps) {
  const id = useId()
  const box = (
    <CheckboxPrimitive.Root
      id={id}
      checked={checked}
      disabled={disabled}
      aria-label={children ? undefined : label}
      onCheckedChange={(next) => {
        const value = next === true
        if (value) haptics[haptic]()
        else haptics.tap()
        onChange(value)
      }}
      style={{ '--checkbox-on': toneSolid[tone] } as CSSProperties}
      className={cn(
        'hit relative inline-grid shrink-0 place-items-center border-[1.5px] text-ink',
        'transition-[background-color,border-color,scale] duration-(--dur-spring) ease-spring active:scale-90',
        'border-fg-3 data-[state=checked]:border-(--checkbox-on) data-[state=checked]:bg-(--checkbox-on) disabled:opacity-40',
        size === 'lg' ? 'size-8' : 'size-6',
        shape === 'circle' ? 'rounded-full' : size === 'lg' ? 'rounded-sm' : 'rounded-[7px]',
        !children && className,
      )}
    >
      <CheckboxPrimitive.Indicator>
        <svg viewBox="0 0 24 24" fill="none" className={size === 'lg' ? 'size-5' : 'size-4'} aria-hidden>
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            pathLength={1}
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={1}
            className="animate-draw [animation-duration:220ms]"
          />
        </svg>
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )

  if (!children) return box
  return (
    <label htmlFor={id} className={cn('flex min-h-12 items-center gap-3 text-base text-fg', disabled && 'opacity-40', className)}>
      {box}
      <span className="min-w-0 flex-1">{children}</span>
    </label>
  )
}
