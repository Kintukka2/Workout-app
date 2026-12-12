/**
 * Routes of the `onboarding` feature: the first-run flow at `/onboarding`.
 * Its steps are the same route with `?step=`, so each is a history entry of
 * its own. The shell imports this array (src/app/router.tsx). The screen is
 * lazy: its module exports `Component`.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/onboarding', lazy: () => import('./OnboardingScreen') },
]
