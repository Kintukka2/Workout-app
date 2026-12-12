import { PlaceholderTab } from '@/app/Placeholder'

/** Placeholder for `/train`. */
export function Component() {
  return (
    <PlaceholderTab
      title="Train"
      owner="train"
      summary="Routines, programs and the exercise library, as three tabs."
      links={[
        { to: '/train/routine/demo', label: 'Routine' },
        { to: '/train/routine/demo/edit', label: 'Edit routine' },
        { to: '/train/program/demo', label: 'Program' },
        { to: '/exercises/barbell-bench-press', label: 'Exercise' },
      ]}
    />
  )
}
