/**
 * Routes of the `train` feature. The shell imports this array
 * (src/app/router.tsx). Each screen is lazy: its module exports `Component`.
 *
 * - `/train` takes `?tab=routines|programs|exercises` to open on a tab.
 * - `/train/routine/new/edit` creates a routine (`?folder=<id>` puts it in a folder).
 * - `/train/program/:id` takes a built-in template id (`upper-lower-4`) or a stored program's id.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/train', lazy: () => import('./TrainScreen') },
  { path: '/train/routine/:id', lazy: () => import('./RoutineScreen') },
  { path: '/train/routine/:id/edit', lazy: () => import('./RoutineEditScreen') },
  { path: '/train/program/:id', lazy: () => import('./ProgramScreen') },
]
