/**
 * Routes of the `fuel` feature. The shell imports this array
 * (src/app/router.tsx). Each screen is lazy: its module exports `Component`.
 *
 *   /fuel           the day's diary: energy, macros, meals, water, supplements, insights
 *   /fuel/add       add food to a meal        ?day=YYYY-MM-DD &meal=breakfast|lunch|dinner|snack &scan=1
 *   /fuel/targets   goal, expenditure, macro split, training and rest days, history
 *   /fuel/trends    seven and thirty days: energy and protein against target, intake against weight
 *
 * `/fuel?day=YYYY-MM-DD` opens the diary on that day.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/fuel', lazy: () => import('./FuelScreen') },
  { path: '/fuel/add', lazy: () => import('./FuelAddScreen') },
  { path: '/fuel/targets', lazy: () => import('./FuelTargetsScreen') },
  { path: '/fuel/trends', lazy: () => import('./FuelTrendsScreen') },
]
