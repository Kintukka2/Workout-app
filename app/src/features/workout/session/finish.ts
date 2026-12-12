/**
 * Leaving a session: finishing it (with the questions that come first) or
 * discarding it. Both hold the screen in a quiet state while the store empties
 * and the next screen arrives.
 */
import type { NavigateFunction } from 'react-router'
import { routinesRepo } from '@/data/repos'
import { useActiveWorkout } from '@/state'
import { confirm } from '@/ui/confirm'
import { formatCount } from '@/ui/format'
import { sound } from '@/ui/sound'
import { toast } from '@/ui/toast'
import { sessionEntries } from '../lib/session'
import { diffShape, routineUpdateExercises, shapeOf } from '../lib/structure'
import { clearStopwatch, readBaseline, usePad, useSessionUi, writeRoutineOffer, type RoutineOffer } from '../lib/ui'

function closeOverlays(): void {
  usePad.getState().hide()
  useSessionUi.getState().closeSheet()
  clearStopwatch()
}

/** Back to where the logger was opened from, or to Today when it was opened directly. */
export function leaveLogger(navigate: NavigateFunction): void {
  const index = (window.history.state as { idx?: number } | null)?.idx ?? 0
  if (index > 0) void navigate(-1)
  else void navigate('/', { replace: true })
}

/** What changed in the session's structure, ready to be offered to the routine it came from. */
async function routineOffer(): Promise<RoutineOffer | null> {
  const workout = useActiveWorkout.getState().workout
  if (!workout?.routineId) return null
  const baseline = readBaseline(workout.id)
  if (!baseline) return null
  const diff = diffShape(baseline.shape, shapeOf(workout.exercises))
  if (!diff.changed) return null
  const routine = await routinesRepo.get(workout.routineId)
  if (!routine) return null
  return {
    workoutId: workout.id,
    routineId: routine.id,
    diff,
    exercises: routineUpdateExercises(routine, baseline.shape, sessionEntries()),
  }
}

/** Throw the session away without asking. */
function discardNow(navigate: NavigateFunction): void {
  closeOverlays()
  useSessionUi.getState().setPhase('leaving')
  useActiveWorkout.getState().discard()
  writeRoutineOffer(null)
  toast('Workout discarded')
  leaveLogger(navigate)
}

/** Ask, then discard. */
export async function discardWorkout(navigate: NavigateFunction): Promise<void> {
  const workout = useActiveWorkout.getState().workout
  if (!workout) return
  const done = workout.exercises.reduce((sum, entry) => sum + entry.sets.filter((set) => set.done).length, 0)
  const ok = await confirm({
    title: 'Discard this workout?',
    description: done > 0 ? `${formatCount(done, 'logged set')} will be lost.` : 'Nothing has been logged yet.',
    confirmLabel: 'Discard',
    cancelLabel: 'Keep going',
    tone: 'danger',
  })
  if (ok) discardNow(navigate)
}

/**
 * Finish the session. With nothing ticked there is nothing to save, so the
 * choice is to keep going or discard. With sets left unticked the question is
 * whether to finish anyway. Then the workout is saved and the summary opens.
 */
export async function finishWorkout(navigate: NavigateFunction): Promise<void> {
  // The tap on Finish is a gesture: let the closing cue play after the save.
  sound.unlock()
  const workout = useActiveWorkout.getState().workout
  if (!workout) return
  const sets = workout.exercises.flatMap((entry) => entry.sets)
  const done = sets.filter((set) => set.done).length
  const open = sets.length - done

  if (done === 0) {
    const discard = await confirm({
      title: 'Nothing to save yet',
      description: 'No set is ticked. Tick the sets you did, or discard this workout.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep going',
      tone: 'danger',
    })
    if (discard) discardNow(navigate)
    return
  }

  if (open > 0) {
    const ok = await confirm({
      title: open === 1 ? 'Finish with 1 set unticked?' : `Finish with ${open} sets unticked?`,
      description: 'Sets that are not ticked are not saved.',
      confirmLabel: 'Finish anyway',
      cancelLabel: 'Keep going',
    })
    if (!ok) return
  }

  closeOverlays()
  const ui = useSessionUi.getState()
  ui.setPhase('saving')
  try {
    const offer = await routineOffer()
    const result = await useActiveWorkout.getState().finish()
    if (!result.ok) {
      ui.setPhase('idle')
      if (result.reason !== 'busy') toast.error('The workout could not be saved')
      return
    }
    writeRoutineOffer(offer)
    sound.complete()
    await navigate(`/workout/summary/${result.workoutId}`, { replace: true, state: { fresh: true, records: result.records } })
  } catch {
    // The store keeps the workout when the write fails.
    ui.setPhase('idle')
    toast.error('The workout could not be saved', { description: 'It is still here. Try again.' })
  }
}
