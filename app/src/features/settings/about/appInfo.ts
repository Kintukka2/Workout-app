/** What the About screen says about this build. */
import { isNative } from '@/ui/native'
import { version } from '../../../../package.json'

/** The app's version, from package.json. */
export const APP_VERSION: string = version

/** The day this build was made (`YYYY-MM-DD`), or `undefined` in development. */
export const APP_BUILD_DAY: string | undefined = import.meta.env.VITE_SOMA_BUILD || undefined

/** How this copy of the app runs: the installed or in-browser web app, the Android package, or the preview. */
export function appPlatform(): string {
  if (isNative()) return 'Android package'
  if (import.meta.env.VITE_SOMA_PREVIEW) return 'Preview'
  return 'Web app'
}
