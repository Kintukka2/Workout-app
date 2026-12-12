/**
 * Routes of the `stats` feature: the training dashboard and the screens under
 * it. The shell imports this array (src/app/router.tsx). Each screen is lazy:
 * its module exports `Component`.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/stats', lazy: () => import('./StatsScreen') },
  { path: '/stats/muscles', lazy: () => import('./MusclesScreen') },
  { path: '/stats/exercise/:id', lazy: () => import('./ExerciseStatsScreen') },
  { path: '/stats/records', lazy: () => import('./RecordsScreen') },
  { path: '/stats/reports', lazy: () => import('./ReportsScreen') },
]
