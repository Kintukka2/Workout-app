import { useParams } from 'react-router'
import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/tools/:tool`. */
export function Component() {
  const params = useParams()
  return (
    <PlaceholderScreen
      title="Tool"
      owner="tools"
      back="/tools"
      summary="One calculator or timer."
      param={params.tool}
    />
  )
}
