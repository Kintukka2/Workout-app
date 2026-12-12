import { PlaceholderScreen } from '@/app/Placeholder'

/** Placeholder for `/tools`. */
export function Component() {
  return (
    <PlaceholderScreen
      title="Tools"
      owner="tools"
      back="/"
      summary="Calculators and timers."
      links={[
        { to: '/tools/plates', label: 'Plate calculator' },
        { to: '/tools/one-rep-max', label: '1RM calculator' },
        { to: '/tools/timer', label: 'Interval timer' },
      ]}
    />
  )
}
