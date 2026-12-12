import { Slot, Slottable } from '@radix-ui/react-slot'
import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from 'react'
import { cn } from './cn'
import { haptics } from './haptics'

export interface FABProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** The icon. */
  icon: ReactNode
  /** Text next to the icon. Without it the button is round and needs `label`. */
  children?: ReactNode
  /** Accessible name for the icon-only form. */
  label?: string
  /** Render the child (`<Link>`) as the button. */
  asChild?: boolean
  /** Position. `fixed` (default) floats above the dock at the bottom right; `static` leaves layout to you. */
  position?: 'fixed' | 'static'
}

/**
 * Floating action button: the one thing to do on a screen, in lime, floating
 * above the tab bar and the mini-bar. It counts as the screen's primary
 * action, so do not pair it with a primary `Button`.
 */
export function FAB({ icon, children, label, asChild = false, position = 'fixed', className, onClick, type, ...rest }: FABProps) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      type={asChild ? undefined : (type ?? 'button')}
      aria-label={children ? undefined : label}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        haptics.tap()
        onClick?.(event)
      }}
      className={cn(
        'press inline-flex h-14 items-center justify-center gap-2 rounded-full bg-accent text-md font-semibold text-ink',
        'shadow-[0_10px_30px_-8px_rgb(0_0_0/0.9),0_0_26px_-6px_rgb(200_255_46/0.5)] active:brightness-90 [&_svg]:size-6',
        children ? 'pr-6 pl-5' : 'w-14',
        position === 'fixed' &&
          'fixed right-gutter bottom-[calc(max(var(--dock-h),var(--safe-bottom))+1rem)] z-(--z-fab) animate-pop',
        className,
      )}
      {...rest}
    >
      {icon}
      <Slottable>{children}</Slottable>
    </Comp>
  )
}
