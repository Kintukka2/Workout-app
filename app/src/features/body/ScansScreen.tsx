import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/body/scans`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Scans"
      owner="body"
      back="/body"
      summary="Body composition scans over time."
      links={[
        { to: '/body/scans/demo', label: 'Scan' },
        { to: '/body/scans/compare', label: 'Compare scans' },
      ]}
    />
  )
}
