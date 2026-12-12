/**
 * Starting a workout from the Train tab: an empty one, a routine, or the next
 * session of the running program. Asks before replacing a workout that is
 * already in progress, then moves to `/workout`.
 */
import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useActiveWorkout, type StartOptions } from '@/state'
import { confirm } from '@/ui/confirm'
import { haptics } from '@/ui/haptics'
import { toast } from '@/ui/toast'

export interface WorkoutStarter {
  /** Key of the start in flight (`empty`, `program` or a routine id), for a spinner on the right button. */
  starting: string | null
  startEmpty: () => Promise<void>
  startRoutine: (routineId: string, name: string) => Promise<void>
  /** The running program's next session, with that week's intensity and set changes. */
  startProgramSession: (name: string) => Promise<void>
  /** Return to the workout in progress. */
  resume: () => void
}

export function useWorkoutStarter(): WorkoutStarter {
  const navigate = useNavigate()
  const [starting, setStarting] = useState<string | null>(null)
  const busy = useRef(false)

  const run = useCallback(
    async (key: string, what: string, start: (options?: StartOptions) => Promise<boolean>) => {
      if (busy.current) return
      const current = useActiveWorkout.getState().workout
      let options: StartOptions | undefined
      if (current) {
        const replace = await confirm({
          title: 'Replace the workout in progress?',
          description: `“${current.name}” is not finished. Starting ${what} discards what has been logged in it.`,
          confirmLabel: 'Discard and start',
          cancelLabel: 'Keep it',
          tone: 'danger',
        })
        if (!replace) return
        options = { replace: true }
      }
      busy.current = true
      setStarting(key)
      try {
        const started = await start(options)
        if (started) {
          haptics.success()
          await navigate('/workout')
        } else {
          toast.error('Could not start the workout')
        }
      } catch {
        toast.error('Could not start the workout')
      } finally {
        busy.current = false
        setStarting(null)
      }
    },
    [navigate],
  )

  return {
    starting,
    startEmpty: () => run('empty', 'an empty workout', (options) => useActiveWorkout.getState().startEmpty(options)),
    startRoutine: (routineId, name) =>
      run(routineId, name, (options) => useActiveWorkout.getState().startFromRoutine(routineId, options)),
    startProgramSession: (name) =>
      run('program', name, (options) => useActiveWorkout.getState().startProgramSession(options)),
    resume: () => {
      haptics.tap()
      void navigate('/workout')
    },
  }
}
