import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/body/recovery`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Recovery"
      owner="vitals"
      back="/body"
      summary="Daily check-ins: sleep, soreness, stress and readiness."
    />
  )
}
