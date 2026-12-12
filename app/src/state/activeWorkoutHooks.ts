/**
 * Ready-made hooks over the active-workout store. They return stable values,
 * so they are safe to use directly in components.
 */
import { useShallow } from 'zustand/react/shallow'
import {
  selectElapsedSec,
  selectIsActive,
  selectNextSet,
  selectRestProgress,
  selectRestRemainingSec,
  selectTotals,
  useActiveWorkout,
  type ActiveExercise,
  type ActiveTotals,
  type NextSet,
  type RestTimer,
} from './activeWorkout'
import { useNow } from './useNow'

/** True while a workout is in progress. For the mini-bar and for "start" buttons. */
export function useIsWorkoutActive(): boolean {
  return useActiveWorkout(selectIsActive)
}

/** Seconds since the workout started, ticking once a second while one is active. */
export function useElapsedSec(): number {
  const startedAt = useActiveWorkout((s) => s.workout?.startedAt)
  // The tick only schedules re-renders; the value is always read from the clock.
  useNow(1000, startedAt !== undefined)
  return startedAt === undefined ? 0 : Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
}

/** Running totals: exercises, sets done and planned, reps, volume, records, completion. */
export function useWorkoutTotals(): ActiveTotals {
  return useActiveWorkout(useShallow(selectTotals))
}

/** The next open set (superset-aware), or `null`. */
export function useNextSet(): NextSet | null {
  return useActiveWorkout(useShallow(selectNextSet))
}

/** One entry of the active workout by its entry id. */
export function useActiveExercise(id: string | undefined): ActiveExercise | undefined {
  return useActiveWorkout((s) => (id === undefined ? undefined : s.workout?.exercises.find((e) => e.id === id)))
}

export interface RestTimerView {
  /** A timer exists (it may have run out). */
  active: boolean
  /** The timer exists and has reached zero. */
  finished: boolean
  remainingSec: number
  totalSec: number
  /** Elapsed share, 0-1. */
  progress: number
  /** The underlying timer, with the entry and set that started it. */
  timer: RestTimer | null
}

/**
 * The rest timer as a ticking view, updated four times a second while it
 * runs. Use `finished` to fire the end-of-rest haptic once, and the store's
 * `addRest`, `subtractRest` and `skipRest` for the buttons.
 */
export function useRestTimer(): RestTimerView {
  const timer = useActiveWorkout((s) => s.rest)
  const now = Date.now()
  // The tick only schedules re-renders while the timer runs; the value is always read from the clock.
  useNow(250, timer !== null && timer.endsAt > now)
  if (!timer) return { active: false, finished: false, remainingSec: 0, totalSec: 0, progress: 0, timer: null }
  const state = { rest: timer }
  const remainingSec = selectRestRemainingSec(state, now)
  return {
    active: true,
    finished: remainingSec <= 0,
    remainingSec,
    totalSec: timer.totalSec,
    progress: selectRestProgress(state, now),
    timer,
  }
}

export { selectElapsedSec }
