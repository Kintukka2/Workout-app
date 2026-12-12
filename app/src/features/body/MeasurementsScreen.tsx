import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/body/measurements`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Measurements"
      owner="body"
      back="/body"
      summary="Tape measurements by site."
    />
  )
}
