import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/stats/muscles`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Muscles"
      owner="stats"
      back="/stats"
      summary="Sets and volume by muscle, on the body map."
    />
  )
}
