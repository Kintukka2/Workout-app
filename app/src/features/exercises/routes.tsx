/**
 * Routes of the `exercises` feature. The shell imports this array
 * (src/app/router.tsx). Each screen is lazy: its module exports `Component`.
 *
 * `/exercises/:id` takes `?tab=history|charts|records` to open on a tab. The
 * library itself has no route of its own: it is the Exercises tab of `/train`.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/exercises/:id', lazy: () => import('./ExerciseScreen') },
]
