/**
 * A minimal notification channel from the data layer to anything holding data
 * in memory outside the database (the active-workout store, for one), so that
 * wiping or replacing the database can reset it too.
 */
type Listener = () => void

const listeners = new Set<Listener>()

/** Run `listener` whenever all data has been cleared or replaced. Returns the unsubscribe function. */
export function onDataReset(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Tell listeners that all data has been cleared or replaced. */
export function emitDataReset(): void {
  for (const listener of listeners) listener()
}
