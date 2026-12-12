import * as AlertPrimitive from '@radix-ui/react-alert-dialog'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useSyncExternalStore, type ReactNode } from 'react'
import { useBackClose } from './backClose'
import { Button } from './Button'
import { cn } from './cn'
import { confirmStore } from './confirm'
import { IconButton } from './IconButton'

const overlayClass =
  'fixed inset-0 z-(--z-dialog) bg-black/70 backdrop-blur-[3px] data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out'

const contentClass = cn(
  'fixed top-1/2 left-1/2 z-(--z-dialog) w-[min(calc(100vw-2.5rem),24rem)] -translate-x-1/2 -translate-y-1/2',
  'hl-strong rounded-xl border border-line-strong bg-surface-2 p-5 shadow-float outline-none',
  'data-[state=open]:animate-scale-in data-[state=closed]:animate-scale-out',
)

export interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  /** Buttons, laid out in a row of equal widths. */
  footer?: ReactNode
  /** Hide the corner close button (the dialog still closes on Escape and outside taps). */
  hideClose?: boolean
  className?: string
}

/**
 * Centred dialog for short, focused content. For anything with a list, a form
 * or more than a few lines, use a `Sheet` instead.
 */
export function Dialog({ open, onOpenChange, title, description, children, footer, hideClose, className }: DialogProps) {
  useBackClose(open, () => onOpenChange(false))
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={overlayClass} />
        <DialogPrimitive.Content
          className={cn(contentClass, className)}
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="text-balance text-lg font-semibold text-fg">{title}</DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1.5 text-pretty text-sm text-fg-2">
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>
            {hideClose ? null : (
              <DialogPrimitive.Close asChild>
                <IconButton label="Close" size="sm" variant="soft" className="-mt-1 -mr-1">
                  <X />
                </IconButton>
              </DialogPrimitive.Close>
            )}
          </div>
          {children ? <div className="mt-4">{children}</div> : null}
          {footer ? <div className="mt-5 flex gap-2 [&>*]:min-w-0 [&>*]:flex-1">{footer}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

export interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The question, ending in a question mark: "Delete this routine?" */
  title: ReactNode
  /** What will happen, in one sentence. */
  description?: ReactNode
  /** The verb of the action: "Delete", "Discard", "Finish". Default "Confirm". */
  confirmLabel?: ReactNode
  cancelLabel?: ReactNode
  /** `danger` makes the confirm button coral and fires a warning haptic. */
  tone?: 'default' | 'danger'
  onConfirm: () => void
  /** Keeps the dialog open with a spinner while an async confirm runs. */
  loading?: boolean
}

/**
 * Asks before a destructive or irreversible action. It cannot be dismissed by
 * tapping outside: the person has to choose. For quick, reversible deletes
 * prefer `toast.undo()` over asking first.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'default',
  onConfirm,
  loading,
}: ConfirmDialogProps) {
  // Back answers "no", except while the confirmed action is still running.
  useBackClose(open && !loading, () => onOpenChange(false))
  return (
    <AlertPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AlertPrimitive.Portal>
        <AlertPrimitive.Overlay className={overlayClass} />
        <AlertPrimitive.Content className={contentClass} {...(description ? {} : { 'aria-describedby': undefined })}>
          <AlertPrimitive.Title className="text-balance text-lg font-semibold text-fg">{title}</AlertPrimitive.Title>
          {description ? (
            <AlertPrimitive.Description className="mt-1.5 text-pretty text-sm text-fg-2">
              {description}
            </AlertPrimitive.Description>
          ) : null}
          <div className="mt-5 flex gap-2">
            <AlertPrimitive.Cancel asChild>
              <Button variant="secondary" className="min-w-0 flex-1">
                {cancelLabel}
              </Button>
            </AlertPrimitive.Cancel>
            <Button
              variant={tone === 'danger' ? 'danger' : 'primary'}
              haptic={tone === 'danger' ? 'warning' : 'tap'}
              loading={loading}
              className="min-w-0 flex-1"
              onClick={onConfirm}
            >
              {confirmLabel}
            </Button>
          </div>
        </AlertPrimitive.Content>
      </AlertPrimitive.Portal>
    </AlertPrimitive.Root>
  )
}

/**
 * Renders the dialog behind `confirm()` (see ./confirm.ts). Mounted once by
 * the app shell.
 */
export function ConfirmHost() {
  const current = useSyncExternalStore(confirmStore.subscribe, confirmStore.get)
  return (
    <ConfirmDialog
      open={current.open}
      onOpenChange={(open) => {
        if (!open) confirmStore.settle(false)
      }}
      onConfirm={() => confirmStore.settle(true)}
      {...current.options}
    />
  )
}
