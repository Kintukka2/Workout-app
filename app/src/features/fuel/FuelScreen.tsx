import { PlaceholderTab } from '@/app/Placeholder'

/** Placeholder for `/fuel`. */
export function Component() {
  return (
    <PlaceholderTab
      title="Fuel"
      owner="fuel"
      summary="Calories, macros, water and supplements for the day."
      links={[
        { to: '/fuel/add', label: 'Add' },
        { to: '/fuel/targets', label: 'Targets' },
      ]}
    />
  )
}
