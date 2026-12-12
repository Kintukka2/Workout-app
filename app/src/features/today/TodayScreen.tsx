import { Settings } from 'lucide-react'
import { Link } from 'react-router'
import { PlaceholderTab } from '@/app/Placeholder'
import { IconButton } from '@/ui/IconButton'

/** Placeholder for `/`. */
export function Component() {
  return (
    <PlaceholderTab
      title="Today"
      owner="today"
      summary="Readiness, today's session and the week at a glance."
      actions={
        <IconButton asChild label="Settings">
          <Link to="/settings">
            <Settings />
          </Link>
        </IconButton>
      }
      links={[
        { to: '/workout', label: 'Workout' },
        { to: '/history', label: 'History' },
        { to: '/tools', label: 'Tools' },
        { to: '/settings', label: 'Settings' },
        { to: '/onboarding', label: 'Onboarding' },
        { to: '/_kit', label: 'Design system gallery' },
      ]}
    />
  )
}
