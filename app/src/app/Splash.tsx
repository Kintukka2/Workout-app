import { Mark } from '@/ui/Logo'

/** Shown while the first screen's code loads. Black, the mark, nothing else. */
export function Splash() {
  return (
    <div className="grid h-full place-items-center bg-ground" role="status" aria-label="Loading SOMA">
      <Mark size={56} className="animate-fade-in text-accent" />
    </div>
  )
}
