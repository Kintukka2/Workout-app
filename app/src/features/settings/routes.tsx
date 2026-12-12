/**
 * Routes of the `settings` feature. The shell imports this array
 * (src/app/router.tsx). Each screen is lazy: its module exports `Component`.
 *
 * Every section has its own route, so its code is fetched when it is opened
 * and a navigation waits for it like any other screen. `/settings/:section`
 * itself only answers addresses that name no section.
 */
import type { RouteObject } from 'react-router'
// What must be in place from the first frame: the reduce-motion switch and the install-prompt listener.
import './startup'

export const routes: RouteObject[] = [
  { path: '/settings', lazy: () => import('./SettingsScreen') },
  { path: '/settings/profile', lazy: () => import('./sections/ProfileSection') },
  { path: '/settings/units', lazy: () => import('./sections/UnitsSection') },
  { path: '/settings/training', lazy: () => import('./sections/TrainingSection') },
  { path: '/settings/equipment', lazy: () => import('./sections/EquipmentSection') },
  { path: '/settings/feedback', lazy: () => import('./sections/FeedbackSection') },
  { path: '/settings/data', lazy: () => import('./sections/DataSection') },
  { path: '/settings/data/import/:source', lazy: () => import('./data/import/ImportScreen') },
  { path: '/settings/about', lazy: () => import('./sections/AboutSection') },
  { path: '/settings/install', lazy: () => import('./sections/InstallSection') },
  { path: '/settings/:section', lazy: () => import('./SettingsSectionScreen') },
]
