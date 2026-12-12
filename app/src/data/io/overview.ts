/**
 * What is stored: rows per table. Used by the storage screen in Settings, and
 * to check that a restore brought back what the backup held.
 */
import { DATA_TABLES, db, type DataTableName } from '../db'

/** Rows per data table, in backup order. */
export type DataRowCounts = Record<DataTableName, number>

/**
 * Count the rows of every data table. Cheap (index counts, no rows are read)
 * and safe inside a live query: `useLive(() => countDataRows(), 'data-rows')`.
 */
export async function countDataRows(): Promise<DataRowCounts> {
  const counts = {} as DataRowCounts
  await db.transaction('r', db.tables, async () => {
    for (const name of DATA_TABLES) counts[name] = await db.table(name).count()
  })
  return counts
}

/** All rows across the data tables. */
export function totalDataRows(counts: DataRowCounts): number {
  let total = 0
  for (const name of DATA_TABLES) total += counts[name]
  return total
}
