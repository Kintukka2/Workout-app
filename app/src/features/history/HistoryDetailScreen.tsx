import { useParams } from 'react-router'
import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/history/:id`. */
export function Component() {
  const params = useParams()
  return (
    <PlaceholderScreen
      title="Workout"
      owner="history"
      back="/history"
      summary="One past workout, set by set."
      param={params.id}
    />
  )
}
