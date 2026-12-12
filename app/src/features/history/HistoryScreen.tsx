import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/history`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="History"
      owner="history"
      back="/stats"
      summary="Past workouts as a list and a calendar."
      links={[
        { to: '/history/demo', label: 'Workout detail' },
      ]}
    />
  )
}
