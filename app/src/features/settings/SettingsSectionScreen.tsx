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
        title="There is no such section"
        body="Settings has Profile, Units, Training, Feedback, Data, Install and About."
        action={
          <Button asChild variant="primary">
            <Link to="/settings" replace>
              Open Settings
            </Link>
          </Button>
        }
      />
    </Screen>
  )
}
