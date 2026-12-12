import type { Collection, Table } from 'dexie'
import type { DayRange } from '../types'

/** Rows of a table with an indexed `day` column that fall inside an inclusive day range. */
export function inDayRange<T>(table: Table<T, string>, range: DayRange = {}, column = 'day'): Collection<T, string> {
  const { from, to } = range
  if (from !== undefined && to !== undefined) return table.where(column).between(from, to, true, true)
  if (from !== undefined) return table.where(column).aboveOrEqual(from)
  if (to !== undefined) return table.where(column).belowOrEqual(to)
  return table.orderBy(column)
}

/** Copy of an object without keys whose value is `undefined`, so a patch can clear nothing by accident. */
export function defined<T extends object>(value: T): T {
  const out = {} as Record<string, unknown>
  for (const [key, v] of Object.entries(value)) if (v !== undefined) out[key] = v
  return out as T
}

/**
 * Thrown by repositories when an update targets a row that does not exist.
 *
 * The name is deliberately not `NotFoundError`: Dexie maps any error with an
 * IndexedDB exception name to its own error class when it crosses a
 * transaction boundary, which would break `instanceof` checks.
 */
export class RecordNotFoundError extends Error {
  constructor(entity: string, id: string) {
    super(`${entity} ${id} does not exist`)
    this.name = 'RecordNotFoundError'
  }
}
