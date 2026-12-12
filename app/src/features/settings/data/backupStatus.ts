/**
 * When a backup is due. Pure, so the rule can be tested and shared by the
 * Settings list, the Data screen and the start-up reminder.
 *
 * A backup is due when there is something to lose, it is not the demo data
 * set, and the last backup (or, if there never was one, the first use of the
 * app) is two weeks old or more.
 */
import type { DataRowCounts } from '@/data/io'

export const BACKUP_DUE_AFTER_DAYS = 14

const MS_PER_DAY = 86_400_000

/**
 * Tables that say nothing about whether the user has entered anything:
 * settings exist from the first tap, starter foods are installed by the app,
 * and records, usage and the program position are derived.
 */
const NOT_USER_DATA = new Set(['settings', 'foods', 'exerciseMeta', 'records', 'activeProgram'])

/** Rows the user would lose with the device. */
export function userDataRows(counts: DataRowCounts | undefined): number {
  if (!counts) return 0
  let total = 0
  for (const [name, count] of Object.entries(counts)) {
    if (!NOT_USER_DATA.has(name)) total += count
  }
  return total
}

export interface BackupStatusInput {
  /** When the last backup was exported. */
  lastBackupAt?: number | undefined
  /** When the app was first set up (`settings.createdAt`). 0 or absent when unknown. */
  firstUseAt?: number | undefined
  /** `userDataRows()` of what is stored. */
  rows: number
  /** The database holds the demo data set. */
  demo: boolean
  now: number
}

export interface BackupStatus {
  due: boolean
  /** No backup has ever been exported. */
  never: boolean
  /** Whole days since the last backup, or since first use when there never was one. */
  daysSince?: number
}

export function backupStatus({ lastBackupAt, firstUseAt, rows, demo, now }: BackupStatusInput): BackupStatus {
  const never = lastBackupAt === undefined
  const reference = lastBackupAt ?? (firstUseAt && firstUseAt > 0 ? firstUseAt : undefined)
  const status: BackupStatus = { due: false, never }
  if (reference === undefined) return status
  const daysSince = Math.max(0, Math.floor((now - reference) / MS_PER_DAY))
  status.daysSince = daysSince
  status.due = rows > 0 && !demo && daysSince >= BACKUP_DUE_AFTER_DAYS
  return status
}

/** "16 days ago", "today": how long ago the last backup was, for a sentence. */
export function describeDaysAgo(days: number): string {
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  return `${days} days ago`
}
