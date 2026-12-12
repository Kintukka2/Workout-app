import { useLocation, useParams } from 'react-router'
import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/train/routine/:id`. */
export function Component() {
  const params = useParams()
  const location = useLocation()
  return (
    <PlaceholderScreen
      title="Routine"
      owner="train"
      back="/train"
      summary="A routine: its exercises, targets and last performance."
      param={params.id}
      links={[
        { to: `${location.pathname}/edit`, label: 'Edit routine' },
        { to: '/workout', label: 'Start workout' },
      ]}
    />
  )
}
