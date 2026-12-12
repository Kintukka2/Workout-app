/**
 * Routes of the `workout` feature. The shell imports this array
 * (src/app/router.tsx). Each screen is lazy: its module exports `Component`.
 *
 * These are placeholders. Replace this folder with the real feature.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/workout', lazy: () => import('./WorkoutScreen') },
  { path: '/workout/summary/:id', lazy: () => import('./WorkoutSummaryScreen') },
]
