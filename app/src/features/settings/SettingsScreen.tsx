import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/settings`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Settings"
      owner="settings"
      back="/"
      summary="Profile, preferences, data import and export, about."
      links={[
        { to: '/settings/profile', label: 'Profile' },
        { to: '/settings/units', label: 'Units' },
        { to: '/settings/data', label: 'Data' },
        { to: '/settings/about', label: 'About' },
      ]}
    />
  )
}
