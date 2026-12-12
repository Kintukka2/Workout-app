/**
 * Side effects of a workout that must run on every screen, not only on the
 * logger: the end-of-rest cue, the screen wake lock and the snapshot of the
 * session's starting shape. Mounted once, by the mini-bar, which the shell
 * keeps on every route.
 */
import { useEffect, useRef } from 'react'
import { useSettings } from '@/data/hooks'
import { useActiveWorkout, useIsWorkoutActive, useRestTimer } from '@/state'
import { haptics } from '@/ui/haptics'
import { sound } from '@/ui/sound'
import { useWakeLock } from '@/ui/wakeLock'
import { shapeOf } from './structure'
import { readBaseline, writeBaseline } from './ui'

/** How long a finished rest stays on screen before it clears itself. */
export const REST_LINGER_MS = 6000

/** A cue for a rest that ended longer ago than this would only confuse. */
const CUE_FRESH_MS = 4000

/**
 * True once the page has been touched. Before that (a reload in the middle of
 * a rest) the browser refuses to vibrate or play sound, and says so in the
 * console, so the cue is not attempted.
 */
export function hasInteracted(): boolean {
  if (typeof navigator === 'undefined') return false
  return navigator.userActivation?.hasBeenActive ?? true
}

function useRestCues(): void {
  const { restTimer } = useSettings()
  const rest = useRestTimer()
  const endsAt = rest.timer?.endsAt
  const cued = useRef<number | undefined>(undefined)
  const ticked = useRef('')

  // Three soft ticks into zero, then the cue itself.
  useEffect(() => {
    if (endsAt === undefined) return
    if (!rest.finished) {
      if (rest.remainingSec >= 1 && rest.remainingSec <= 3) {
        const key = `${endsAt}:${rest.remainingSec}`
        if (ticked.current !== key) {
          ticked.current = key
          if (restTimer.sound && hasInteracted()) sound.tick()
        }
      }
      return
    }
    if (cued.current === endsAt) return
    cued.current = endsAt
    if (Date.now() - endsAt > CUE_FRESH_MS || !hasInteracted()) return
    if (restTimer.vibrate) haptics.pattern([70, 90, 70, 90, 180])
    if (restTimer.sound) sound.done()
  }, [endsAt, rest.finished, rest.remainingSec, restTimer.sound, restTimer.vibrate])

  // A spent timer says "go" for a moment and then gets out of the way.
  useEffect(() => {
    if (!rest.finished || endsAt === undefined) return
    const timer = window.setTimeout(
      () => {
        const state = useActiveWorkout.getState()
        if (state.rest && state.rest.endsAt === endsAt) state.skipRest()
      },
      Math.max(0, endsAt + REST_LINGER_MS - Date.now()),
    )
    return () => window.clearTimeout(timer)
  }, [rest.finished, endsAt])
}

/** Remember the shape a session started with, to tell later what was changed in it. */
function useBaselineSnapshot(): void {
  const workoutId = useActiveWorkout((state) => state.workout?.id)
  useEffect(() => {
    if (!workoutId || readBaseline(workoutId)) return
    const workout = useActiveWorkout.getState().workout
    if (workout) writeBaseline({ workoutId, shape: shapeOf(workout.exercises) })
  }, [workoutId])
}

export function useSessionEffects(): void {
  const active = useIsWorkoutActive()
  const { keepAwake } = useSettings()
  useWakeLock(active && keepAwake)
  useRestCues()
  useBaselineSnapshot()
}
