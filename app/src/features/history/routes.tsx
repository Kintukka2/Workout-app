/**
 * Routes of the `history` feature: past workouts as a list and a calendar,
 * and one workout in full. The shell imports this array (src/app/router.tsx).
 * Each screen is lazy: its module exports `Component`.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/history', lazy: () => import('./HistoryScreen') },
  { path: '/history/:id', lazy: () => import('./HistoryDetailScreen') },
]
