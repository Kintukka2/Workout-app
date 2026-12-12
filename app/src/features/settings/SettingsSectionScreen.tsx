import { Compass } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { Screen } from '@/ui/Screen'

/**
 * `/settings/:section` for a section that does not exist. Every real section
 * has its own route (see routes.tsx), so this only answers stale or mistyped
 * links, and says so rather than showing an empty screen.
 */
export function Component() {
  const { section } = useParams()
  return (
    <Screen title="Settings" back="/settings">
      <EmptyState
        size="page"
        icon={<Compass />}
        eyebrow={section ? `/settings/${section}` : undefined}
        title="This section is not here"
        body="Settings has no section at this address, so the link is old or mistyped."
        action={
          <Button asChild>
            <Link to="/settings" replace>
              All settings
            </Link>
          </Button>
        }
      />
    </Screen>
  )
}
