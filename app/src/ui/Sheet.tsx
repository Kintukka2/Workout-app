import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Drawer } from 'vaul'
import { useBackClose } from './backClose'
import { cn } from './cn'
import { IconButton } from './IconButton'

export interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Shown in the header. Always give one; with `hideHeader` it is still read to screen readers. */
  title: ReactNode
  /** One line under the title. */
  description?: ReactNode
  children?: ReactNode
  /** Pinned to the bottom of the sheet: its primary action. */
  footer?: ReactNode
  /** Replaces the close button in the header: a "Done" or "Save" text button. */
  headerAction?: ReactNode
  /** No visible header (title and close button). The handle stays. */
  hideHeader?: boolean
  /**
   * `auto` (default) hugs the content up to 92% of the screen; `full` always
   * takes 92%, for long lists and forms.
   */
  size?: 'auto' | 'full'
  /**
   * Resting heights the sheet can be dragged between, least visible first:
   * fractions of the screen (`[0.45, 1]`) or pixel strings (`['320px', 1]`).
   */
  snapPoints?: (number | string)[]
  activeSnapPoint?: number | string | null
  onSnapPointChange?: (snapPoint: number | string | null) => void
  /** Dim of the screen behind: `strong` 60% (default), `light` 30% when the content behind matters. */
  dim?: 'strong' | 'light'
  /** The screen behind recedes slightly while the sheet is open. For large sheets. */
  scaleBackground?: boolean
  /** When false the sheet cannot be dragged or tapped away; close it from inside. */
  dismissible?: boolean
  /** Mark a sheet opened from inside another sheet. */
  nested?: boolean
  /** Apply the page gutter to the body. Default true. */
  padded?: boolean
  className?: string
  bodyClassName?: string
}

/**
 * Bottom sheet. Drags with the finger, closes on a downward flick, an outside
 * tap, Escape or Android's Back gesture. Use it for pickers, forms and anything modal; never build an
 * ad-hoc overlay. Put `data-vaul-no-drag` on children that need horizontal
 * drags of their own (sliders, charts).
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  headerAction,
  hideHeader,
  size = 'auto',
  snapPoints,
  activeSnapPoint,
  onSnapPointChange,
  dim = 'strong',
  scaleBackground = false,
  dismissible = true,
  nested = false,
  padded = true,
  className,
  bodyClassName,
}: SheetProps) {
  const Root = nested ? Drawer.NestedRoot : Drawer.Root
  // Android's Back closes the sheet before it leaves the screen. A sheet that
  // cannot be dismissed stays out of it.
  useBackClose(open && dismissible, () => onOpenChange(false))
  const snapProps = snapPoints
    ? { snapPoints, activeSnapPoint, setActiveSnapPoint: onSnapPointChange, fadeFromIndex: snapPoints.length - 1 }
    : {}

  return (
    <Root
      open={open}
      onOpenChange={onOpenChange}
      shouldScaleBackground={scaleBackground}
      setBackgroundColorOnScale={false}
      dismissible={dismissible}
      {...snapProps}
    >
      <Drawer.Portal>
        <Drawer.Overlay className={cn('fixed inset-0 z-(--z-overlay)', dim === 'light' ? 'bg-black/30' : 'bg-black/60')} />
        <Drawer.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          className={cn(
            'fixed inset-x-0 bottom-0 z-(--z-overlay) mx-auto flex max-w-xl flex-col outline-none',
            'hl-strong rounded-t-xl border border-b-0 border-line-strong bg-surface-1',
            snapPoints ? 'h-full max-h-[96dvh]' : size === 'full' ? 'h-[92dvh]' : 'max-h-[92dvh]',
            className,
          )}
        >
          <div aria-hidden className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-white/20" />

          {hideHeader ? (
            <Drawer.Title className="sr-only">{title}</Drawer.Title>
          ) : (
            <header className="flex shrink-0 items-start gap-3 px-gutter pt-3 pb-3">
              <div className="min-w-0 flex-1 pt-1">
                <Drawer.Title className="heading text-xl leading-6 text-fg">{title}</Drawer.Title>
                {description ? (
                  <Drawer.Description className="mt-1 text-sm text-fg-2">{description}</Drawer.Description>
                ) : null}
              </div>
              {headerAction ??
                (dismissible ? (
                  <Drawer.Close asChild>
                    <IconButton label="Close" size="sm" variant="soft">
                      <X />
                    </IconButton>
                  </Drawer.Close>
                ) : null)}
            </header>
          )}

          <div className={cn('scroll-y min-h-0 flex-1', padded && 'px-gutter', footer ? 'pb-4' : 'pb-[calc(var(--safe-bottom)+1.25rem)]', bodyClassName)}>
            {children}
          </div>

          {footer ? (
            <div className="shrink-0 border-t border-line px-gutter pt-3 pb-[calc(var(--safe-bottom)+0.75rem)]">{footer}</div>
          ) : null}
        </Drawer.Content>
      </Drawer.Portal>
    </Root>
  )
}
