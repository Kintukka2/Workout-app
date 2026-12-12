/**
 * Routes of the `tools` feature. The shell imports this array
 * (src/app/router.tsx). Each screen is lazy: its module exports `Component`.
 *
 * Every tool has its own route, so its code is fetched when it is opened.
 * `/tools/:tool` answers the remaining addresses: the aliases in
 * `registry.ts` are sent on to their tool, anything else says there is no
 * such tool.
 */
import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: '/tools', lazy: () => import('./ToolsScreen') },
  { path: '/tools/one-rep-max', lazy: () => import('./tools/OneRepMaxTool') },
  { path: '/tools/plates', lazy: () => import('./tools/PlatesTool') },
  { path: '/tools/warm-up', lazy: () => import('./tools/WarmupTool') },
  { path: '/tools/standards', lazy: () => import('./tools/StandardsTool') },
  { path: '/tools/rpe', lazy: () => import('./tools/RpeChartTool') },
  { path: '/tools/timer', lazy: () => import('./tools/IntervalTimerTool') },
  { path: '/tools/stopwatch', lazy: () => import('./tools/StopwatchTool') },
  { path: '/tools/body-fat', lazy: () => import('./tools/BodyFatTool') },
  { path: '/tools/energy', lazy: () => import('./tools/EnergyTool') },
  { path: '/tools/converter', lazy: () => import('./tools/ConverterTool') },
  { path: '/tools/:tool', lazy: () => import('./ToolScreen') },
]
