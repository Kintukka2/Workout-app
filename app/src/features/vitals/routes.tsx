/**
 * Routes of the `vitals` feature. The shell imports this array
 * (src/app/router.tsx). Each screen is lazy: its module exports `Component`.
 *
 * These are placeholders. Replace this folder with the real feature.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/body/vitals', lazy: () => import('./VitalsScreen') },
  { path: '/body/vitals/:markerId', lazy: () => import('./MarkerScreen') },
  { path: '/body/recovery', lazy: () => import('./RecoveryScreen') },
]
