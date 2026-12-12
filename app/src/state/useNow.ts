import { useEffect, useState } from 'react'

/**
 * The current time, re-rendering the component every `intervalMs` while
 * `enabled` is true. Use it for clocks and countdowns; pass `enabled: false`
 * when nothing is ticking so the component does not wake up for nothing.
 */
export function useNow(intervalMs = 1000, enabled = true): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!enabled) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs, enabled])
  return now
}
