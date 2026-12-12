import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/body/scans/compare`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Compare scans"
      owner="body"
      back="/body/scans"
      summary="Two scans side by side."
    />
  )
}
