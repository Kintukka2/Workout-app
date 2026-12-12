import { PlaceholderTab } from '@/app/Placeholder'

/** Placeholder for `/stats`. */
export function Component() {
  return (
    <PlaceholderTab
      title="Stats"
      owner="stats"
      summary="Training analytics: volume, frequency, strength and consistency."
      links={[
        { to: '/stats/muscles', label: 'Muscles' },
        { to: '/stats/exercise/barbell-bench-press', label: 'Exercise stats' },
        { to: '/stats/records', label: 'Records' },
        { to: '/stats/reports', label: 'Reports' },
        { to: '/history', label: 'History' },
      ]}
    />
  )
}
