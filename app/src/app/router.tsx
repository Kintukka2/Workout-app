/**
 * Route registry. Every feature exports `routes: RouteObject[]` from
 * `src/features/<name>/routes.tsx`; this file only stitches them together
 * under the shell. Screens are lazy: a route's `lazy` imports a module that
 * exports `Component`.
 *
 * To add a screen, add a route in your feature's `routes.tsx`. Do not edit
 * this file unless you are adding a new feature folder.
 */
import { createBrowserRouter, createMemoryRouter, type RouteObject, type RouterNavigateOptions, type To } from 'react-router'
import { routes as body } from '@/features/body/routes'
import { routes as exercises } from '@/features/exercises/routes'
import { routes as fuel } from '@/features/fuel/routes'
import { routes as history } from '@/features/history/routes'
import { routes as onboarding } from '@/features/onboarding/routes'
import { routes as settings } from '@/features/settings/routes'
import { routes as stats } from '@/features/stats/routes'
import { routes as today } from '@/features/today/routes'
import { routes as tools } from '@/features/tools/routes'
import { routes as train } from '@/features/train/routes'
import { routes as vitals } from '@/features/vitals/routes'
import { routes as workout } from '@/features/workout/routes'
import { AppShell } from './AppShell'
import { navDirection } from './nav'
import { NotFound } from './NotFound'
import { RouteError } from './RouteError'
import { Splash } from './Splash'

export const featureRoutes: RouteObject[] = [
  ...today,
  ...onboarding,
  ...train,
  ...exercises,
  ...workout,
  ...history,
  ...stats,
  ...body,
  ...vitals,
  ...fuel,
  ...tools,
  ...settings,
]

/*
 * The live preview (vite.preview.config.ts) runs inside a frame whose address
 * must not change, so there the history is kept in memory.
 */
const createRouter = import.meta.env.VITE_SOMA_PREVIEW ? createMemoryRouter : createBrowserRouter

export const router = createRouter([
  {
    id: 'shell',
    Component: AppShell,
    // A failure of the shell itself: nothing else is left to draw.
    ErrorBoundary: RouteError,
    HydrateFallback: Splash,
    children: [
      {
        // A failure inside a screen: the shell and its navigation stay up.
        id: 'screens',
        ErrorBoundary: RouteError,
        children: [
          ...featureRoutes,
          // Design-system gallery, for visual QA. Not linked from the app.
          { path: '/_kit', lazy: () => import('./kit/KitScreen') },
          { path: '*', Component: NotFound },
        ],
      },
    ],
  },
])

/*
 * Every navigation is a view transition.
 *
 * The router can wrap the commit of a new location in
 * `document.startViewTransition()` when a navigation asks for it with
 * `viewTransition: true`, and it remembers the pair so that Back animates
 * too. Rather than have every `<Link>` and `navigate()` in the app opt in,
 * the option is switched on here for all of them. A caller can still pass
 * `viewTransition: false`.
 *
 * React's `<ViewTransition>` is deliberately not used for this: it cannot
 * animate history pops, and it would cross-fade the whole screen on any
 * `startTransition` or `useDeferredValue` update inside one.
 */
type Navigate = (to: To | number | null, options?: RouterNavigateOptions) => Promise<void>
const navigate = router.navigate.bind(router) as Navigate
router.navigate = ((to, options) =>
  typeof to === 'number'
    ? navigate(to)
    : navigate(to, { ...options, viewTransition: options?.viewTransition ?? true })) as Navigate as typeof router.navigate

/*
 * Tell the stylesheet which way each navigation travels. The attribute is set
 * when the router commits a new location, before the transition starts, so
 * the matching animation is picked up (see "Page transitions" in base.css).
 */
let previous = router.state.location
router.subscribe((state) => {
  if (state.location.key === previous.key) return
  document.documentElement.dataset.nav = navDirection(previous.pathname, state.location.pathname, state.historyAction)
  previous = state.location
})
