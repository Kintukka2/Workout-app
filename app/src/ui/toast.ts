/**
 * Toasts. A thin, styled layer over sonner that also fires the matching
 * haptic. The `<Toaster />` is mounted once by the app shell.
 *
 *   toast('Routine duplicated')
 *   toast.success('Workout saved', { description: '58 min · 6,480 kg' })
 *   toast.error('Could not read the file')
 *   toast.undo('Set deleted', () => restore())
 *
 * Keep the copy short and exact. No exclamation marks.
 */
import type { ReactNode } from 'react'
import { toast as sonner, type ExternalToast } from 'sonner'
import { haptics } from './haptics'

export type ToastOptions = ExternalToast
type Id = string | number

function show(message: ReactNode, options?: ToastOptions): Id {
  return sonner(message, options)
}

export const toast = Object.assign(show, {
  success(message: ReactNode, options?: ToastOptions): Id {
    haptics.success()
    return sonner.success(message, options)
  },

  /** Errors stay longer: they usually ask the reader to do something. */
  error(message: ReactNode, options?: ToastOptions): Id {
    haptics.error()
    return sonner.error(message, { duration: 6000, ...options })
  },

  warning(message: ReactNode, options?: ToastOptions): Id {
    haptics.warning()
    return sonner.warning(message, { duration: 5000, ...options })
  },

  info(message: ReactNode, options?: ToastOptions): Id {
    return sonner.info(message, options)
  },

  /** A confirmation with an Undo action. Use after deletes instead of asking first. */
  undo(message: ReactNode, onUndo: () => void, options?: ToastOptions): Id {
    return sonner(message, {
      duration: 6000,
      ...options,
      action: {
        label: 'Undo',
        onClick: () => {
          haptics.tap()
          onUndo()
        },
      },
    })
  },

  loading(message: ReactNode, options?: ToastOptions): Id {
    return sonner.loading(message, options)
  },

  promise: sonner.promise,
  dismiss: (id?: Id) => sonner.dismiss(id),
})
