/**
 * The three preferences that are optional on the settings row, with what
 * their absence means spelled out in one place.
 */
import type { Settings, TimeFormat } from '@/data/types'

/** Clock style. 24-hour unless the user chose otherwise. */
export function timeFormatOf(settings: Pick<Settings, 'timeFormat'>): TimeFormat {
  return settings.timeFormat ?? '24h'
}

/** True when times of day should be shown as `6:30 pm`. The `hour12` argument of `formatTime()`. */
export function hour12Of(settings: Pick<Settings, 'timeFormat'>): boolean {
  return settings.timeFormat === '12h'
}

/** RPE is offered while logging unless it was switched off. */
export function showRpeOf(settings: Pick<Settings, 'showRpe'>): boolean {
  return settings.showRpe !== false
}

/** The in-app "reduce motion" switch. The system setting is honoured either way. */
export function reducedMotionOf(settings: Pick<Settings, 'reducedMotion'>): boolean {
  return settings.reducedMotion === true
}
