import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { useActiveWorkout, useIsWorkoutActive } from '@/state'
import { confirm } from '@/ui/confirm'
import { Spinner } from '@/ui/Spinner'
import { toast } from '@/ui/toast'
import { hasInteracted } from './lib/effects'
import { emptyWorkoutName } from './lib/session'
import { useSessionUi } from './lib/ui'
import { ActiveSession } from './session/ActiveSession'
import { StartScreen } from './start/StartScreen'
import './workout.css'

/** A request to start a workout, carried by the URL so that any screen can link to it. */
type Intent =
  | { kind: 'routine'; id: string }
  | { kind: 'repeat'; id: string }
  | { kind: 'program' }
  | { kind: 'empty' }

/**
 * `/workout?routine=<id>` starts a routine, `?repeat=<workoutId>` a copy of a
 * past workout, `?program=next` the next session of the running program and
 * `?start=empty` an empty workout.
 */
function readIntent(params: URLSearchParams): Intent | null {
  const routine = params.get('routine')
  if (routine) return { kind: 'routine', id: routine }
  const repeat = params.get('repeat')
  if (repeat) return { kind: 'repeat', id: repeat }
  if (params.has('program')) return { kind: 'program' }
  if (params.get('start') === 'empty') return { kind: 'empty' }
  return null
}

function begin(intent: Intent, replace: boolean): Promise<boolean> {
  const store = useActiveWorkout.getState()
  switch (intent.kind) {
    case 'routine':
      return store.startFromRoutine(intent.id, { replace })
    case 'repeat':
      return store.repeatWorkout(intent.id, { replace })
    case 'program':
      return store.startProgramSession({ replace })
    case 'empty':
      return store.startEmpty({ replace, name: emptyWorkoutName() })
  }
}

const FAILURES: Record<Intent['kind'], string> = {
  routine: 'That routine no longer exists.',
  repeat: 'That workout no longer exists.',
  program: 'No program is running.',
  empty: 'The workout could not be started.',
}

/**
 * Carries out a start request found in the URL, then removes it from the URL.
 * Returns true while a new workout is being prepared, so the screen can wait
 * instead of flashing the start screen.
 */
function useStartIntent(): boolean {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const key = params.toString()
  const intent = readIntent(params)
  const handled = useRef<string | null>(null)
  const [preparing, setPreparing] = useState(() => intent !== null && useActiveWorkout.getState().workout === null)

  useEffect(() => {
    if (!intent || handled.current === key) return
    handled.current = key
    void (async () => {
      let replace = false
      const running = useActiveWorkout.getState().workout
      if (running) {
        replace = await confirm({
          title: 'A workout is in progress',
          description: `Discard ${running.name} and start the new one?`,
          confirmLabel: 'Discard it',
          cancelLabel: 'Keep going',
          tone: 'danger',
        })
      }
      if (!running || replace) {
        setPreparing(true)
        let started = false
        try {
          started = await begin(intent, replace)
        } catch {
          started = false
        }
        if (!started) {
          // An error toast vibrates, which the browser refuses (and logs) on a page nobody has touched yet.
          const notify = hasInteracted() ? toast.error : toast.info
          notify('Could not start the workout', { description: FAILURES[intent.kind] })
        }
      }
      setPreparing(false)
      // The request is spent: a reload must not start another workout.
      void navigate('/workout', { replace: true, viewTransition: false })
    })()
    // The intent is read from `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return preparing
}

/** A held frame while the session is saved, discarded or prepared: nothing at first, then a short label. */
function Quiet({ label }: { label?: string }) {
  return (
    <div className="grid h-full place-items-center bg-ground" role={label ? 'status' : undefined}>
      {label ? (
        <div className="flex animate-fade-in flex-col items-center gap-3 [animation-delay:260ms]">
          <Spinner size={22} className="text-fg-2" />
          <span className="eyebrow">{label}</span>
        </div>
      ) : null}
    </div>
  )
}

/** `/workout`: the session being logged, or the start screen when there is none. */
export function Component() {
  const active = useIsWorkoutActive()
  const phase = useSessionUi((state) => state.phase)
  const preparing = useStartIntent()
  const location = useLocation()

  // The phase belongs to one visit of this screen.
  useEffect(() => () => useSessionUi.getState().setPhase('idle'), [location.key])

  if (phase === 'saving') return <Quiet label="Saving workout" />
  if (phase === 'leaving') return <Quiet />
  if (preparing && !active) return <Quiet label="Preparing workout" />
  return active ? <ActiveSession /> : <StartScreen />
}
