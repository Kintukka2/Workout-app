import { ArrowUpFromLine, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '@/ui/Button'
import { IconButton } from '@/ui/IconButton'
import { toast } from '@/ui/toast'

const CHECK_EVERY_MS = 60 * 60 * 1000

/**
 * Registers the service worker and surfaces its two moments:
 * the first time the shell is cached ("ready offline"), and whenever a new
 * build is waiting. Updating is always the user's call, never automatic,
 * so a workout in progress is not reloaded from under them.
 */
export function UpdatePrompt() {
  const [updating, setUpdating] = useState(false)
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      // A phone keeps a PWA open for days: look for a new build now and then.
      window.setInterval(() => {
        if (navigator.onLine) void registration.update()
      }, CHECK_EVERY_MS)
    },
  })

  useEffect(() => {
    if (!offlineReady) return
    toast('Ready to work offline')
    setOfflineReady(false)
  }, [offlineReady, setOfflineReady])

  if (!needRefresh) return null

  return (
    <div
      role="status"
      className="glass hl-strong fixed top-[calc(var(--safe-top)+0.75rem)] left-1/2 z-(--z-toast) flex w-[min(calc(100vw-2rem),26rem)] -translate-x-1/2 animate-rise-in items-center gap-3 rounded-lg border border-line-strong py-2.5 pr-2 pl-4 shadow-float"
    >
      <ArrowUpFromLine aria-hidden className="size-5 shrink-0 text-accent" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-fg">Update ready</div>
        <div className="truncate text-xs text-fg-2">Reloads the app. Your data stays on the device.</div>
      </div>
      <Button
        size="sm"
        variant="primary"
        loading={updating}
        onClick={() => {
          setUpdating(true)
          void updateServiceWorker(true)
        }}
      >
        Update
      </Button>
      <IconButton label="Later" size="sm" onClick={() => setNeedRefresh(false)}>
        <X />
      </IconButton>
    </div>
  )
}
