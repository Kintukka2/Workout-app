import { useParams } from 'react-router'
import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/train/program/:id`. */
export function Component() {
  const params = useParams()
  return (
    <PlaceholderScreen
      title="Program"
      owner="train"
      back="/train"
      summary="A program: its weeks, routines and schedule."
      param={params.id}
    />
  )
}
