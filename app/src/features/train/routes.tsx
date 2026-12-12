/**
 * Routes of the `train` feature. The shell imports this array
 * (src/app/router.tsx). Each screen is lazy: its module exports `Component`.
 *
 * These are placeholders. Replace this folder with the real feature.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/train', lazy: () => import('./TrainScreen') },
  { path: '/train/routine/:id', lazy: () => import('./RoutineScreen') },
  { path: '/train/routine/:id/edit', lazy: () => import('./RoutineEditScreen') },
  { path: '/train/program/:id', lazy: () => import('./ProgramScreen') },
]
