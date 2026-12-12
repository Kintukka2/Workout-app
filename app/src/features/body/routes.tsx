/**
 * Routes of the `body` feature. The shell imports this array
 * (src/app/router.tsx). Each screen is lazy: its module exports `Component`.
 *
 * Beyond the screens of the route map, scans have three screens of their own
 * under `/body/scans`: importing report PDFs (with a screen to review one
 * parsed scan), entering a scan by hand, and editing a stored one.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/body', lazy: () => import('./BodyScreen') },
  { path: '/body/scans', lazy: () => import('./ScansScreen') },
  { path: '/body/scans/compare', lazy: () => import('./ScanCompareScreen') },
  { path: '/body/scans/import', lazy: () => import('./ImportScreen') },
  { path: '/body/scans/import/:draftId', lazy: () => import('./ImportDraftScreen') },
  { path: '/body/scans/new', lazy: () => import('./ScanEditScreen') },
  { path: '/body/scans/:id', lazy: () => import('./ScanScreen') },
  { path: '/body/scans/:id/edit', lazy: () => import('./ScanEditScreen') },
  { path: '/body/weight', lazy: () => import('./WeightScreen') },
  { path: '/body/measurements', lazy: () => import('./MeasurementsScreen') },
  { path: '/body/photos', lazy: () => import('./PhotosScreen') },
]
