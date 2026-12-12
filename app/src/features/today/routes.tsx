/**
 * Routes of the `today` feature: the dashboard at `/`, the first of the five
 * tab roots. The shell imports this array (src/app/router.tsx). The screen is
 * lazy: its module exports `Component`.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/', lazy: () => import('./TodayScreen') },
]
