import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/body/photos`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Photos"
      owner="body"
      back="/body"
      summary="Progress photos by date and pose."
    />
  )
}
