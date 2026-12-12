/**
 * Routes of the `workout` feature. The shell imports this array
 * (src/app/router.tsx). Each screen is lazy: its module exports `Component`.
 *
 * - `/workout` is the session being logged, or the start screen when there is
 *   none. A link can ask it to start something: `/workout?routine=<id>`,
 *   `/workout?repeat=<workoutId>`, `/workout?program=next`, `/workout?start=empty`.
 * - `/workout/summary/:id` is the summary of a finished workout.
 *
 * The mini-bar (`./MiniBar`) is rendered by the shell on every other screen.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/workout', lazy: () => import('./WorkoutScreen') },
  { path: '/workout/summary/:id', lazy: () => import('./WorkoutSummaryScreen') },
]
