import { useParams } from 'react-router'
import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/body/scans/:id`. */
export function Component() {
  const params = useParams()
  return (
    <PlaceholderScreen
      title="Scan"
      owner="body"
      back="/body/scans"
      summary="One scan: composition, segments and ratios."
      param={params.id}
    />
  )
}
