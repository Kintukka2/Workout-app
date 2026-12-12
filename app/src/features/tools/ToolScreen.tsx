import { Wrench } from 'lucide-react'
import { Link, Navigate, useLocation, useParams } from 'react-router'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { Screen } from '@/ui/Screen'
import { findTool } from './registry'

/**
 * `/tools/:tool` for an address that is not a tool's own. Every tool has its
 * own route (see routes.tsx); this one sends the well-known alternatives
 * (`/tools/1rm`, `/tools/tabata`) to the tool they mean, keeping any numbers
 * passed in the address, and says so when there is no such tool.
 */
export function Component() {
  const { tool: segment } = useParams()
  const location = useLocation()
  const tool = findTool(segment)
  if (tool) {
    const search = new URLSearchParams(location.search)
    // `/tools/tabata` and `/tools/emom` open the timer on that kind.
    if (tool.id === 'timer' && (segment === 'tabata' || segment === 'emom') && !search.has('mode')) search.set('mode', segment)
    const query = search.toString()
    return <Navigate to={{ pathname: `/tools/${tool.id}`, search: query ? `?${query}` : '' }} replace />
  }
  return (
    <Screen title="Tools" back="/tools">
      <EmptyState
        size="page"
        icon={<Wrench />}
        eyebrow={segment ? `/tools/${segment}` : undefined}
        title="There is no such tool"
        body="The calculators and timers are listed on the Tools screen."
        action={
          <Button asChild variant="primary">
            <Link to="/tools" replace>
              Open Tools
            </Link>
          </Button>
        }
      />
    </Screen>
  )
}
