/**
 * Routes of the `body` feature. The shell imports this array
 * (src/app/router.tsx). Each screen is lazy: its module exports `Component`.
 *
 * These are placeholders. Replace this folder with the real feature.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/body', lazy: () => import('./BodyScreen') },
  { path: '/body/scans', lazy: () => import('./ScansScreen') },
  { path: '/body/scans/compare', lazy: () => import('./ScanCompareScreen') },
  { path: '/body/scans/:id', lazy: () => import('./ScanScreen') },
  { path: '/body/weight', lazy: () => import('./WeightScreen') },
  { path: '/body/measurements', lazy: () => import('./MeasurementsScreen') },
  { path: '/body/photos', lazy: () => import('./PhotosScreen') },
]
