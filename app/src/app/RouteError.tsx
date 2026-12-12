import { RefreshCw, TriangleAlert } from 'lucide-react'
import { useEffect } from 'react'
import { isRouteErrorResponse, useNavigate, useRouteError } from 'react-router'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'

function describe(error: unknown): { title: string; body: string; detail?: string } {
  if (isRouteErrorResponse(error)) {
    return {
      title: error.status === 404 ? 'Nothing at this address' : 'This screen could not load',
      body: error.statusText || 'The request did not complete.',
      detail: String(error.status),
    }
  }
  const message = error instanceof Error ? error.message : String(error)
  // A lazy screen that fails to download: almost always offline with a stale cache.
  if (/dynamically imported module|Importing a module script failed|Failed to fetch/i.test(message)) {
    return {
      title: 'This screen is not on the device yet',
      body: 'Connect once so SOMA can finish downloading, then try again.',
      detail: 'CHUNK',
    }
  }
  return {
    title: 'Something broke on this screen',
    body: 'Your data is safe on the device. Reload to carry on.',
    detail: message,
  }
}

/**
 * Error boundary for routes. Used twice: around every screen (the shell and
 * its navigation stay up) and around the shell itself.
 */
export function RouteError() {
  const error = useRouteError()
  const navigate = useNavigate()
  const { title, body, detail } = describe(error)

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="flex h-full flex-col items-center justify-center bg-ground px-gutter pt-safe pb-dock" role="alert">
      <EmptyState
        size="page"
        icon={<TriangleAlert className="text-coral" />}
        eyebrow="Error"
        title={title}
        body={body}
        action={
          <div className="flex flex-col items-center gap-2">
            <Button variant="primary" leading={<RefreshCw className="size-[18px]" />} onClick={() => window.location.reload()}>
              Reload
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void navigate('/', { replace: true })}>
              Go to Today
            </Button>
          </div>
        }
      />
      {detail ? (
        <p className="tick mt-2 max-w-full select-text truncate px-6 normal-case text-fg-3">{detail}</p>
      ) : null}
    </div>
  )
}
