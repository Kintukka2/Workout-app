import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/fuel/targets`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Targets"
      owner="fuel"
      back="/fuel"
      summary="Daily targets for energy, macros and water."
    />
  )
}
