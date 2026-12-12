import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'
import { useEffect } from 'react'
import { Toaster as Sonner } from 'sonner'
import { Spinner } from './Spinner'

type TouchAwareMouseEvent = MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } | null }

/**
 * A finger does not hover.
 *
 * Sonner holds a toast open while the pointer is over it, so that it can be
 * read. After a tap, a touch screen sends the mouse events a mouse would have
 * sent on the way in, and nothing on the way out until the next tap lands
 * somewhere else. A toast that was touched would then stay where it is, over
 * the header and its Back button, for as long as the screen is left alone.
 *
 * So the mouse events a touch makes are stopped before they reach a toast.
 * Taps, swipes and the action button work on pointer and click events and are
 * not affected; a real mouse still pauses the toast it rests on.
 */
function useNoTouchHover() {
  useEffect(() => {
    const stop = (event: TouchAwareMouseEvent) => {
      if (!event.sourceCapabilities?.firesTouchEvents) return
      if (event.target instanceof Element && event.target.closest('[data-sonner-toaster]')) event.stopPropagation()
    }
    // In the capture phase, on the document: ahead of the listeners React keeps on the app's root.
    document.addEventListener('mouseover', stop, true)
    document.addEventListener('mousemove', stop, true)
    return () => {
      document.removeEventListener('mouseover', stop, true)
      document.removeEventListener('mousemove', stop, true)
    }
  }, [])
}

/**
 * The single toast outlet, mounted by the app shell. Toasts drop in from the
 * top so they never cover the tab bar, the mini-bar or a sheet's actions.
 * Up there they do lie over a screen's header for as long as they show:
 * 3.5 seconds, 5 for a warning, 6 for an error or an undo. Only a resting
 * mouse, or work that has not finished (`toast.loading`, `toast.promise`),
 * keeps one longer.
 */
export function Toaster() {
  useNoTouchHover()
  return (
    <Sonner
      theme="dark"
      position="top-center"
      duration={3500}
      gap={8}
      visibleToasts={3}
      offset={{ top: 'calc(var(--safe-top) + 12px)' }}
      mobileOffset={{ top: 'calc(var(--safe-top) + 12px)', left: 16, right: 16 }}
      style={{ zIndex: 80 }}
      icons={{
        success: <CircleCheck className="size-5 text-mint" />,
        error: <CircleAlert className="size-5 text-coral" />,
        warning: <TriangleAlert className="size-5 text-amber" />,
        info: <Info className="size-5 text-cyan" />,
        loading: <Spinner size={18} className="text-fg-2" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-full items-center gap-3 rounded-lg border border-line-strong bg-surface-3 px-4 py-3 shadow-float hl-strong select-none',
          content: 'min-w-0 flex-1',
          title: 'text-sm font-medium text-fg',
          description: 'mt-0.5 text-xs text-fg-2',
          icon: 'grid shrink-0 place-items-center',
          actionButton:
            'press shrink-0 rounded-full bg-fg px-3.5 py-1.5 text-xs font-semibold text-ink active:brightness-90',
          cancelButton: 'press shrink-0 rounded-full px-3 py-1.5 text-xs font-medium text-fg-2 active:bg-white/8',
        },
      }}
    />
  )
}
