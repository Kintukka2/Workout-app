import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/stats/records`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Records"
      owner="stats"
      back="/stats"
      summary="Personal records by exercise and rep range."
    />
  )
}
