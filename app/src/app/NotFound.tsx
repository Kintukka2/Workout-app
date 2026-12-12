import { Compass } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { Screen } from '@/ui/Screen'

/** Any path the registry does not know. */
export function NotFound() {
  const location = useLocation()
  return (
    <Screen title="Not found" back="/">
      <EmptyState
        size="page"
        icon={<Compass />}
        eyebrow={location.pathname}
        title="Nothing at this address"
        body="The screen may have moved, or the link is incomplete."
        action={
          <Button asChild variant="primary">
            <Link to="/" replace>
              Go to Today
            </Link>
          </Button>
        }
      />
    </Screen>
  )
}
