import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/fuel/add`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Add"
      owner="fuel"
      back="/fuel"
      summary="Add food, water or a supplement."
    />
  )
}
