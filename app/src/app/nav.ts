/**
 * The five tab roots, and the logic that tells the shell which way a
 * navigation is travelling so the page transition can match it.
 */
import { Activity, ChartNoAxesColumn, Dumbbell, Flame, PersonStanding, type LucideIcon } from 'lucide-react'

export interface TabDef {
  id: 'today' | 'train' | 'stats' | 'body' | 'fuel'
  path: string
  label: string
  icon: LucideIcon
}

export const TABS: readonly TabDef[] = [
  { id: 'today', path: '/', label: 'Today', icon: Activity },
  { id: 'train', path: '/train', label: 'Train', icon: Dumbbell },
  { id: 'stats', path: '/stats', label: 'Stats', icon: ChartNoAxesColumn },
  { id: 'body', path: '/body', label: 'Body', icon: PersonStanding },
  { id: 'fuel', path: '/fuel', label: 'Fuel', icon: Flame },
]

function normalise(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
}

/** Index of the tab whose root is exactly this path, or -1. */
export function tabIndex(pathname: string): number {
  const path = normalise(pathname)
  return TABS.findIndex((tab) => tab.path === path)
}

/** True on the five screens that show the bottom navigation. */
export function isTabRoot(pathname: string): boolean {
  return tabIndex(pathname) !== -1
}

/** How far below a tab root a path sits. Tab roots are 0. */
export function depth(pathname: string): number {
  if (isTabRoot(pathname)) return 0
  return normalise(pathname).split('/').filter(Boolean).length
}

export type NavDirection = 'forward' | 'back' | 'tab'

/**
 * `forward` slides the new page in from the right, `back` from the left,
 * `tab` cross-fades. A history pop is always `back` unless it lands deeper.
 */
export function navDirection(from: string, to: string, action: 'POP' | 'PUSH' | 'REPLACE'): NavDirection {
  const a = depth(from)
  const b = depth(to)
  if (a === 0 && b === 0) return 'tab'
  if (b > a) return 'forward'
  if (b < a) return 'back'
  return action === 'POP' ? 'back' : 'tab'
}
