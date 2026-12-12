import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/stats/reports`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Reports"
      owner="stats"
      back="/stats"
      summary="Weekly and monthly training reports."
    />
  )
}
