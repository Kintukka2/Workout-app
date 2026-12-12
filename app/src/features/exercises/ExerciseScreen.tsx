import { useParams } from 'react-router'
import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/exercises/:id`. */
export function Component() {
  const params = useParams()
  return (
    <PlaceholderScreen
      title="Exercise"
      owner="exercises"
      back="/train"
      summary="An exercise: how to do it, history, records and charts."
      param={params.id}
      links={[
        { to: '/stats/exercise/barbell-bench-press', label: 'Exercise stats' },
      ]}
    />
  )
}
