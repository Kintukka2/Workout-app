import { useEffect, useState } from 'react'

/**
 * The current time, re-rendering the component every `intervalMs` while
 * `enabled` is true. Use it for clocks and countdowns; pass `enabled: false`
 * when nothing is ticking so the component does not wake up for nothing.
 *
 * With `until`, ticking stops by itself once that moment has passed (after
 * one last update), which suits countdowns.
 *
 * The value is refreshed as soon as the hook is enabled and then on every
 * tick, so it is never more than one interval old while ticking.
 */
export function useNow(intervalMs = 1000, enabled = true, until?: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!enabled) return
    let timer: ReturnType<typeof setInterval> | undefined
    const tick = (): void => {
      const current = Date.now()
      setNow(current)
      if (until !== undefined && current >= until && timer !== undefined) {
        clearInterval(timer)
        timer = undefined
      }
    }
    // Catch up straight away (the stored value may be from long ago), then keep ticking.
    const first = setTimeout(tick, 0)
    timer = setInterval(tick, intervalMs)
    return () => {
      clearTimeout(first)
      if (timer !== undefined) clearInterval(timer)
    }
  }, [intervalMs, enabled, until])
  return now
}
