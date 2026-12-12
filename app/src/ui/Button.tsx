import { Slot, Slottable } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react'
import { cn } from './cn'
import { haptics, type HapticKind } from './haptics'
import { Spinner } from './Spinner'

const button = cva(
  [
    'press relative inline-flex shrink-0 items-center justify-center rounded-full',
    'font-semibold whitespace-nowrap select-none',
    'disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40',
  ],
  {
    variants: {
      variant: {
        /** The one primary action of a screen. */
        primary: 'bg-accent text-ink active:brightness-90',
        secondary: 'hl border border-line-strong bg-surface-3 text-fg active:bg-surface-4',
        ghost: 'text-fg active:bg-white/8',
        danger: 'border border-coral/25 bg-coral/12 text-coral active:bg-coral/20',
      },
      size: {
        sm: 'hit h-9 gap-1.5 px-4 text-sm',
        md: 'h-12 gap-2 px-5 text-md',
        lg: 'h-14 gap-2.5 px-7 text-md',
      },
      block: { true: 'w-full' },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
)

export interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>,
    VariantProps<typeof button> {
  children?: ReactNode
  /** Icon before the label. */
  leading?: ReactNode
  /** Icon after the label. */
  trailing?: ReactNode
  /** Shows a spinner and blocks presses; the button keeps its width. */
  loading?: boolean
  /** Haptic fired on press. Default `tap`; pass `false` for none. */
  haptic?: HapticKind | false
  /** Render the child element (a `<Link>`) with the button's look. */
  asChild?: boolean
  ref?: Ref<HTMLButtonElement>
}

/**
 * Pill button. `primary` is lime and there is one per screen; `secondary` is
 * the default; `ghost` for low-emphasis actions; `danger` for destructive ones.
 */
export function Button({
  variant,
  size,
  block,
  leading,
  trailing,
  loading = false,
  haptic = 'tap',
  asChild = false,
  className,
  children,
  disabled,
  onClick,
  type,
  ref,
  ...rest
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button'
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (loading) {
      event.preventDefault()
      return
    }
    if (haptic) haptics[haptic]()
    onClick?.(event)
  }

  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : (type ?? 'button')}
      className={cn(button({ variant, size, block }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-disabled={asChild && (disabled || loading) ? true : undefined}
      aria-busy={loading || undefined}
      onClick={handleClick}
      {...rest}
    >
      {loading ? (
        <span className="absolute inset-0 grid place-items-center">
          <Spinner size={size === 'sm' ? 16 : 20} />
        </span>
      ) : null}
      {leading ? <span className={cn('-ml-0.5 grid shrink-0 place-items-center', loading && 'invisible')}>{leading}</span> : null}
      <Slottable>
        {asChild ? children : <span className={cn('min-w-0 truncate', loading && 'invisible')}>{children}</span>}
      </Slottable>
      {trailing ? <span className={cn('-mr-0.5 grid shrink-0 place-items-center', loading && 'invisible')}>{trailing}</span> : null}
    </Comp>
  )
}
