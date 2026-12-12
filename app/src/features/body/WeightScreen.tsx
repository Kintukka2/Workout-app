import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/body/weight`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Weight"
      owner="body"
      back="/body"
      summary="Body weight log and trend."
    />
  )
}
