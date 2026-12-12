import { PlaceholderTab } from '@/app/Placeholder'

/** Placeholder for `/body`. */
export function Component() {
  return (
    <PlaceholderTab
      title="Body"
      owner="body"
      summary="Composition, weight, measurements, photos and vitals."
      links={[
        { to: '/body/scans', label: 'Scans' },
        { to: '/body/scans/demo', label: 'Scan' },
        { to: '/body/scans/compare', label: 'Compare scans' },
        { to: '/body/weight', label: 'Weight' },
        { to: '/body/measurements', label: 'Measurements' },
        { to: '/body/photos', label: 'Photos' },
        { to: '/body/vitals', label: 'Vitals' },
        { to: '/body/vitals/ferritin', label: 'Biomarker' },
        { to: '/body/recovery', label: 'Recovery' },
      ]}
    />
  )
}
