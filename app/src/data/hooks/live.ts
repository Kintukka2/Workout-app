import { useLiveQuery } from 'dexie-react-hooks'

/**
 * A live query that never shows results for other parameters.
 *
 * `useLiveQuery` keeps returning the previous result while a query with new
 * dependencies is running, which would briefly show, say, Monday's meals under
 * Tuesday's heading. This wrapper tags each result with the parameters it was
 * computed for and returns `undefined` (loading) until the result for the
 * current parameters arrives.
 *
 * @param params anything JSON-serialisable that identifies the query
 */
export function useLive<T>(querier: () => Promise<T> | T, params: unknown): T | undefined {
  const key = JSON.stringify(params ?? null)
  const result = useLiveQuery(async () => ({ key, value: await querier() }), [key])
  return result !== undefined && result.key === key ? result.value : undefined
}

/**
 * Like `useLive`, for a single row that may not exist: `undefined` while
 * loading, `null` when there is no such row.
 */
export function useLiveOne<T>(querier: () => Promise<T | undefined> | T | undefined, params: unknown): T | null | undefined {
  return useLive(async () => (await querier()) ?? null, params)
}
