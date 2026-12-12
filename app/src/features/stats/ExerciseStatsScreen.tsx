import { useParams } from 'react-router'
import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/stats/exercise/:id`. */
export function Component() {
  const params = useParams()
  return (
    <PlaceholderScreen
      title="Exercise stats"
      owner="stats"
      back="/stats"
      summary="Progress for one exercise: estimated 1RM, volume and best sets."
      param={params.id}
    />
  )
}
