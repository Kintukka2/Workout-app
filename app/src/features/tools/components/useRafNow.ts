import { useEffect, useState } from 'react'

/**
 * The current time, refreshed on every animation frame while `enabled`: for
 * displays that must move smoothly (a stopwatch's hundredths, a timer's
 * ring). When disabled it stops, so a paused screen does not keep rendering;
 * the value is then stale and callers should not read the clock from it
 * (a paused timer has its elapsed time stored).
 */
export function useRafNow(enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!enabled) return
    let frame = requestAnimationFrame(function loop() {
      setNow(Date.now())
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [enabled])
  return now
}
