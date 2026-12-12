import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'
import { Toaster as Sonner } from 'sonner'
import { Spinner } from './Spinner'

/**
 * The single toast outlet, mounted by the app shell. Toasts drop in from the
 * top so they never cover the tab bar, the mini-bar or a sheet's actions.
 */
export function Toaster() {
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
