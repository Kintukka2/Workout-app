import { useParams } from 'react-router'
import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/workout/summary/:id`. */
export function Component() {
  const params = useParams()
  return (
    <PlaceholderScreen
      title="Summary"
      owner="workout"
      back="/"
      summary="What the session added: volume, records and muscles worked."
      param={params.id}
    />
  )
}
