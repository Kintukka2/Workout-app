/**
 * What the Data screen and the backup reminder need to know about the
 * database, as one live value: rows per table and the bookkeeping times.
 */
import { useMemo } from 'react'
import { useLive, useSettings } from '@/data/hooks'
import type { DataRowCounts } from '@/data/io'
// From its own module, not the `@/data/io` index: the Settings list uses this hook and should not pull in the importers.
import { countDataRows } from '@/data/io/overview'
import { META_KEYS, metaRepo } from '@/data/repos'
import { useNow } from '@/state'
import { backupStatus, userDataRows, type BackupStatus } from './backupStatus'

export interface DataOverview {
  counts: DataRowCounts
  /** Rows the user would lose with the device (see `userDataRows`). */
  rows: number
  lastBackupAt?: number
  lastImportAt?: number
  /** Set while the database holds the demo data set. */
  demoSeededAt?: number
}

/** `undefined` while the first read is under way. Updates whenever any table changes. */
export function useDataOverview(): DataOverview | undefined {
  return useLive(async () => {
    const counts = await countDataRows()
    const lastBackupAt = await metaRepo.get<number>(META_KEYS.lastBackupAt)
    const lastImportAt = await metaRepo.get<number>(META_KEYS.lastImportAt)
    const demoSeededAt = await metaRepo.get<number>(META_KEYS.demoSeededAt)
    const overview: DataOverview = { counts, rows: userDataRows(counts) }
    if (lastBackupAt !== undefined) overview.lastBackupAt = lastBackupAt
    if (lastImportAt !== undefined) overview.lastImportAt = lastImportAt
    if (demoSeededAt !== undefined) overview.demoSeededAt = demoSeededAt
    return overview
  }, 'settings.data-overview')
}

/** Whether a backup is due. `undefined` while loading. Re-evaluated every hour while the screen is open. */
export function useBackupStatus(overview: DataOverview | undefined): BackupStatus | undefined {
  const { createdAt } = useSettings()
  const now = useNow(3_600_000)
  return useMemo(() => {
    if (!overview) return undefined
    return backupStatus({
      lastBackupAt: overview.lastBackupAt,
      firstUseAt: createdAt,
      rows: overview.rows,
      demo: overview.demoSeededAt !== undefined,
      now,
    })
  }, [overview, createdAt, now])
}
