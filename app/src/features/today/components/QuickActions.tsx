import { HeartPulse, Play, Plus, Scale, Utensils, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useActiveWorkout, useIsWorkoutActive } from '@/state'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'
import { toast } from '@/ui/toast'

const tile =
  'press hl flex h-[72px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-md border border-line bg-surface-1 px-1 text-fg active:bg-surface-3 disabled:opacity-40'

/** `short` stands in for the label on screens too narrow for it. */
function Tile({ icon: Icon, label, short }: { icon: LucideIcon; label: string; short?: string }) {
  return (
    <>
      <Icon aria-hidden className="size-5" strokeWidth={1.75} />
      <span className="max-w-full truncate text-xs leading-4 font-medium text-fg-2">
        {short ? (
          <>
            <span className="min-[400px]:hidden">{short}</span>
            <span className="hidden min-[400px]:inline">{label}</span>
          </>
        ) : (
          label
        )}
      </span>
    </>
  )
}

export interface QuickActionsProps {
  /** Opens the weight keypad. */
  onLogWeight: () => void
  className?: string
}

/**
 * The four things done most days, one tap each: a session outside the plan,
 * a weigh-in, a meal and the check-in.
 */
export function QuickActions({ onLogWeight, className }: QuickActionsProps) {
  const navigate = useNavigate()
  const active = useIsWorkoutActive()
  const [starting, setStarting] = useState(false)

  const workout = (): void => {
    haptics.tap()
    if (active) {
      useActiveWorkout.getState().resume()
      void navigate('/workout')
      return
    }
    if (starting) return
    setStarting(true)
    useActiveWorkout
      .getState()
      .startEmpty()
      .then((started) => {
        if (started) void navigate('/workout')
        else toast.error('Could not start a workout')
      })
      .catch(() => toast.error('Could not start a workout'))
      .finally(() => setStarting(false))
  }

  return (
    <nav aria-label="Quick actions" className={cn('grid grid-cols-4 gap-2', className)}>
      <button
        type="button"
        className={tile}
        onClick={workout}
        disabled={starting}
        aria-label={active ? 'Resume the workout in progress' : 'Start an empty workout'}
      >
        {active ? <Tile icon={Play} label="Resume" /> : <Tile icon={Plus} label="New workout" short="Workout" />}
      </button>
      <button
        type="button"
        className={tile}
        onClick={() => {
          haptics.tap()
          onLogWeight()
        }}
      >
        <Tile icon={Scale} label="Log weight" />
      </button>
      <Link to="/fuel/add" className={tile} onClick={() => haptics.tap()}>
        <Tile icon={Utensils} label="Add food" />
      </Link>
      <Link to="/body/recovery" className={tile} onClick={() => haptics.tap()}>
        <Tile icon={HeartPulse} label="Check in" />
      </Link>
    </nav>
  )
}
