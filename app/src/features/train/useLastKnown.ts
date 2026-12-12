import { useEffect } from 'react'
import { onDataReset } from '@/data/events'

const known = new Map<string, unknown>()

// "Delete all data" and a restore must not leave the old data showing for a moment.
onDataReset(() => known.clear())

/**
 * A live value that does not blank while it reloads. A live-query hook starts
 * every mount at `undefined` (loading), so coming back to a tab would flash
 * its skeleton and shift the layout under a restored scroll position. This
 * hands back what the value last was until the fresh result arrives.
 *
 * @param key names the value across mounts; it must also identify the query's arguments
 */
export function useLastKnown<T>(key: string, value: T | undefined): T | undefined {
  useEffect(() => {
    if (value !== undefined) known.set(key, value)
  }, [key, value])
  return value !== undefined ? value : (known.get(key) as T | undefined)
}
