import * as AlertPrimitive from '@radix-ui/react-alert-dialog'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useSyncExternalStore, type ReactNode } from 'react'
import { Button } from './Button'
import { cn } from './cn'
import { haptics } from './haptics'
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

// ── Imperative confirm() ───────────────────────────────────────────────────

export interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'default' | 'danger'
}

interface ConfirmState {
  open: boolean
  options: ConfirmOptions
  resolve?: (ok: boolean) => void
}

let state: ConfirmState = { open: false, options: { title: '' } }
const listeners = new Set<() => void>()

function setState(next: ConfirmState): void {
  state = next
  for (const listener of listeners) listener()
}

function settle(ok: boolean): void {
  state.resolve?.(ok)
  // Keep the text while the dialog animates out.
  setState({ open: false, options: state.options })
}

/**
 * Ask a yes/no question from anywhere and await the answer.
 *
 *   if (await confirm({ title: 'Delete this routine?', confirmLabel: 'Delete', tone: 'danger' })) { … }
 *
 * Needs `<ConfirmHost />`, which the app shell already mounts.
 */
export function confirm(options: ConfirmOptions): Promise<boolean> {
  state.resolve?.(false)
  if (options.tone === 'danger') haptics.warning()
  return new Promise<boolean>((resolve) => {
    setState({ open: true, options, resolve })
  })
}

/** Renders the dialog behind `confirm()`. Mounted once by the shell. */
export function ConfirmHost() {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )
  return (
    <ConfirmDialog
      open={current.open}
      onOpenChange={(open) => {
        if (!open) settle(false)
      }}
      onConfirm={() => settle(true)}
      {...current.options}
    />
  )
}
