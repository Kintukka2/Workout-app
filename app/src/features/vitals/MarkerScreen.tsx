import { useParams } from 'react-router'
import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/body/vitals/:markerId`. */
export function Component() {
  const params = useParams()
  return (
    <PlaceholderScreen
      title="Biomarker"
      owner="vitals"
      back="/body/vitals"
      summary="One biomarker: history, range and trend."
      param={params.markerId}
    />
  )
}
