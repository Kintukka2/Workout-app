import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/workout`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Workout"
      owner="workout"
      back="/"
      summary="The active session: sets, rest timer and notes."
      links={[
        { to: '/workout/summary/demo', label: 'Finish summary' },
      ]}
    />
  )
}
