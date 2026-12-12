import { useParams } from 'react-router'
import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/train/routine/:id/edit`. */
export function Component() {
  const params = useParams()
  return (
    <PlaceholderScreen
      title="Edit routine"
      owner="train"
      back="/train"
      summary="Edit a routine: order, sets, targets and rest."
      param={params.id}
    />
  )
}
