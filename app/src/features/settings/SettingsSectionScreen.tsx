import { useParams } from 'react-router'
import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/settings/:section`. */
export function Component() {
  const params = useParams()
  return (
    <PlaceholderScreen
      title="Settings"
      owner="settings"
      back="/settings"
      summary="One settings section."
      param={params.section}
    />
  )
}
