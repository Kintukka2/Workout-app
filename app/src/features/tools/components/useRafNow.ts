import { useEffect, useState } from 'react'

/**
 * The current time, refreshed on every animation frame while `enabled`: for
 * displays that must move smoothly (a stopwatch's hundredths, a timer's
 * ring). When disabled it is refreshed once and then left alone, so a paused
 * screen does not keep rendering.
 */
export function useRafNow(enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!enabled) {
      setNow(Date.now())
      return
    }
    let frame = requestAnimationFrame(function loop() {
      setNow(Date.now())
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [enabled])
  return now
}
