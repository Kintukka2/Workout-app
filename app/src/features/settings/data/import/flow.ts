/** What the writing steps of the import flow share that is not a component. */
import { useEffect } from 'react'
import { useBlocker } from 'react-router'

/** Keep the user on the screen while something is being written. */
export function useBlockLeaving(active: boolean): void {
  const blocker = useBlocker(active)
  useEffect(() => {
    if (blocker.state === 'blocked') blocker.reset()
  }, [blocker])
}

/** A little longer than the work itself when that was instant, so the step is seen rather than flashed. */
export async function atLeast<T>(ms: number, work: Promise<T>): Promise<T> {
  const [result] = await Promise.all([work, new Promise((resolve) => window.setTimeout(resolve, ms))])
  return result
}
