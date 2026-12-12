/**
 * Routes of the `vitals` feature. The shell imports this array
 * (src/app/router.tsx). Each screen is lazy: its module exports `Component`.
 *
 * - `/body/vitals`             blood markers against their ranges
 * - `/body/vitals/import`      review of a pathology PDF before it is saved
 * - `/body/vitals/:markerId`   one marker: history, range, results
 * - `/body/recovery`           daily check-in, readiness, trends, muscle freshness, cardio
 *
 * `import` is listed before `:markerId`; no marker id can be `import`
 * (catalogue ids are fixed slugs and custom ones start with `custom:`).
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/body/vitals', lazy: () => import('./VitalsScreen') },
  { path: '/body/vitals/import', lazy: () => import('./ImportScreen') },
  { path: '/body/vitals/:markerId', lazy: () => import('./MarkerScreen') },
  { path: '/body/recovery', lazy: () => import('./RecoveryScreen') },
]
