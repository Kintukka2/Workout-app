import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react'
import { cn } from './cn'
import { haptics, type HapticKind } from './haptics'

const iconButton = cva(
  [
    'press hit relative inline-grid shrink-0 place-items-center rounded-full select-none',
    'disabled:pointer-events-none disabled:opacity-40',
  ],
  {
    variants: {
      variant: {
        /** Bare icon: headers and toolbars. */
        plain: 'text-fg active:bg-white/8',
        /** Icon in a hairline disc: card corners, steppers. */
        soft: 'hl border border-line-strong bg-surface-3 text-fg active:bg-surface-4',
        /** Off-white disc with dark icon: the small "open" affordance on cards. */
        solid: 'bg-fg text-ink active:brightness-90',
        /** Lime disc. Counts as the screen's primary action. */
        accent: 'bg-accent text-ink active:brightness-90',
        danger: 'bg-coral/12 text-coral active:bg-coral/20',
      },
      size: {
        sm: 'size-9 [&_svg]:size-[18px]',
        md: 'size-11 [&_svg]:size-5',
        lg: 'size-13 [&_svg]:size-6',
      },
    },
    defaultVariants: { variant: 'plain', size: 'md' },
  },
)

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'>,
    VariantProps<typeof iconButton> {
  /** Required: what the button does, for screen readers. */
  label: string
  children: ReactNode
  haptic?: HapticKind | false
  asChild?: boolean
  ref?: Ref<HTMLButtonElement>
}

/** Round, icon-only button. The tap area is always at least 48px. */
export function IconButton({
  label,
  variant,
  size,
  haptic = 'tap',
  asChild = false,
  className,
  children,
  onClick,
  type,
  ref,
  ...rest
}: IconButtonProps) {
  const Comp = asChild ? Slot : 'button'
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (haptic) haptics[haptic]()
    onClick?.(event)
  }
  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : (type ?? 'button')}
      aria-label={label}
      className={cn(iconButton({ variant, size }), className)}
      onClick={handleClick}
      {...rest}
    >
      {children}
    </Comp>
  )
}
