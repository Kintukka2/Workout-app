import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/body/vitals`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Vitals"
      owner="vitals"
      back="/body"
      summary="Biomarkers from lab results, each against its range."
      links={[
        { to: '/body/vitals/ferritin', label: 'Biomarker' },
      ]}
    />
  )
}
