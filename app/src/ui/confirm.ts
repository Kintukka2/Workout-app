/**
 * Ask a yes/no question from anywhere and await the answer:
 *
 *   if (await confirm({ title: 'Delete this routine?', confirmLabel: 'Delete', tone: 'danger' })) { … }
 *
 * The dialog itself is `<ConfirmHost />` (./Dialog.tsx), which the app shell
 * mounts once. For quick, reversible deletes prefer `toast.undo()` over
 * asking first.
 */
import { haptics } from './haptics'

export interface ConfirmOptions {
  /** The question, ending in a question mark. */
  title: string
  /** What will happen, in one sentence. */
  description?: string
  /** The verb of the action: "Delete", "Discard". Default "Confirm". */
  confirmLabel?: string
  cancelLabel?: string
  /** `danger` makes the confirm button coral and fires a warning haptic. */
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

/** Read by `ConfirmHost`. Not for feature code. */
export const confirmStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  get: (): ConfirmState => state,
  settle(ok: boolean): void {
    state.resolve?.(ok)
    // Keep the text while the dialog animates out.
    setState({ open: false, options: state.options })
  },
}

/** Opens the confirm dialog and resolves to `true` when confirmed, `false` when cancelled or dismissed. */
export function confirm(options: ConfirmOptions): Promise<boolean> {
  // A question that is still open is answered "no" by a new one.
  state.resolve?.(false)
  if (options.tone === 'danger') haptics.warning()
  return new Promise<boolean>((resolve) => {
    setState({ open: true, options, resolve })
  })
}
