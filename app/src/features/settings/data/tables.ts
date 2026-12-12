/**
 * How the database tables are named to the user, and in which order and
 * groups they are listed: on the Data screen ("what is stored") and in the
 * preview and summary of a backup restore.
 */
import { DATA_TABLES, type DataTableName } from '@/data/db'
import type { DataRowCounts } from '@/data/io'

export type TableGroup = 'training' | 'body' | 'health' | 'fuel' | 'other'

export const TABLE_GROUP_LABELS: Record<TableGroup, string> = {
  training: 'Training',
  body: 'Body',
  health: 'Health',
  fuel: 'Fuel',
  other: 'Other',
}

interface TableInfo {
  /** Plural name of what a row is. */
  label: string
  group: TableGroup
  /** Derived or bookkeeping rows: counted in a backup, but not worth a line of their own. */
  quiet?: boolean
}

export const TABLE_INFO: Record<DataTableName, TableInfo> = {
  workouts: { label: 'Workouts', group: 'training' },
  routines: { label: 'Routines', group: 'training' },
  folders: { label: 'Folders', group: 'training', quiet: true },
  programs: { label: 'Programs', group: 'training' },
  activeProgram: { label: 'Running program', group: 'training', quiet: true },
  exercises: { label: 'Custom exercises', group: 'training' },
  exerciseMeta: { label: 'Exercise notes and favourites', group: 'training', quiet: true },
  records: { label: 'Personal records', group: 'training' },
  bodyEntries: { label: 'Body entries', group: 'body' },
  scans: { label: 'Body scans', group: 'body' },
  photos: { label: 'Progress photos', group: 'body' },
  attachments: { label: 'Stored documents', group: 'body' },
  labReports: { label: 'Lab reports', group: 'health' },
  biomarkerResults: { label: 'Lab results', group: 'health' },
  checkins: { label: 'Check-ins', group: 'health' },
  cardioSessions: { label: 'Cardio sessions', group: 'health' },
  foods: { label: 'Foods', group: 'fuel' },
  mealEntries: { label: 'Meals logged', group: 'fuel' },
  nutritionTargets: { label: 'Target changes', group: 'fuel', quiet: true },
  waterEntries: { label: 'Water entries', group: 'fuel' },
  supplements: { label: 'Supplements', group: 'fuel' },
  supplementLogs: { label: 'Supplement doses', group: 'fuel', quiet: true },
  goals: { label: 'Goals', group: 'other' },
  settings: { label: 'Settings and profile', group: 'other', quiet: true },
}

/** Display order: by group, then as listed above. */
const ORDER: readonly DataTableName[] = (Object.keys(TABLE_INFO) as DataTableName[]).filter((name) => DATA_TABLES.includes(name))

export interface TableCount {
  name: DataTableName
  label: string
  group: TableGroup
  count: number
}

/**
 * The tables that hold something, in display order. Quiet tables are left out
 * unless `includeQuiet` is set.
 */
export function listTableCounts(counts: Partial<DataRowCounts>, options: { includeQuiet?: boolean } = {}): TableCount[] {
  const rows: TableCount[] = []
  for (const name of ORDER) {
    const info = TABLE_INFO[name]
    const count = counts[name] ?? 0
    if (count <= 0 || (info.quiet && !options.includeQuiet)) continue
    rows.push({ name, label: info.label, group: info.group, count })
  }
  return rows
}

/** `listTableCounts()` split into its groups, empty groups left out. */
export function groupTableCounts(counts: Partial<DataRowCounts>, options: { includeQuiet?: boolean } = {}): { group: TableGroup; label: string; rows: TableCount[] }[] {
  const rows = listTableCounts(counts, options)
  const groups: TableGroup[] = ['training', 'body', 'health', 'fuel', 'other']
  return groups
    .map((group) => ({ group, label: TABLE_GROUP_LABELS[group], rows: rows.filter((row) => row.group === group) }))
    .filter((entry) => entry.rows.length > 0)
}
