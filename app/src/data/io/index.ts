/**
 * Import and export.
 *
 * - Backup: `exportBackupBlob()`, `parseBackup()`, `restoreBackup()`
 * - Workout history from other apps: `importWorkoutsCsv()` (Strong and Hevy)
 * - Workout history out: `exportWorkoutsCsvBlob()`
 */
import { db } from '../db'
import { ensureLibrary, matchExerciseByName } from '../library'
import { parseCsvTable, type CsvImportOptions, type ImportSource, type ParsedImport } from './csv'
import { isHevyCsv, parseHevyCsv } from './hevy'
import { buildImportPlan, commitImportPlan, type ImportPlan, type ImportResult } from './importPlan'
import { isStrongCsv, parseStrongCsv } from './strong'

export {
  BACKUP_VERSION,
  backupFileName,
  blobToDataUrl,
  dataUrlToBlob,
  exportBackup,
  exportBackupBlob,
  parseBackup,
  restoreBackup,
  serializeBackup,
  summarizeBackup,
  type BackupData,
  type BackupFile,
  type BackupSummary,
  type ExportOptions,
  type ParsedBackup,
  type ParseOptions,
  type RestoreOptions,
} from './backup'
export {
  parseDateTime,
  parseDuration,
  type CsvImportOptions,
  type ImportedExercise,
  type ImportedSet,
  type ImportedWorkout,
  type ImportSource,
  type ParsedImport,
} from './csv'
export { exportWorkoutsCsv, exportWorkoutsCsvBlob, formatCsvDateTime, workoutsToCsv, type WorkoutCsvOptions } from './export'
export { isHevyCsv, parseHevyCsv } from './hevy'
export {
  buildImportPlan,
  commitImportPlan,
  inferCustomExercise,
  type ImportPlan,
  type ImportPlanOptions,
  type ImportResult,
  type ResolvedExerciseName,
} from './importPlan'
export { countDataRows, totalDataRows, type DataRowCounts } from './overview'
export { isStrongCsv, parseStrongCsv } from './strong'

/** Which app a CSV export came from, judged by its header row. `undefined` when it is neither. */
export function detectCsvFormat(text: string): ImportSource | undefined {
  const firstLine = text.replace(/^﻿/, '').split(/\r?\n/, 1)[0] ?? ''
  const { headers } = parseCsvTable(`${firstLine}\n`)
  if (isHevyCsv(headers)) return 'hevy'
  if (isStrongCsv(headers)) return 'strong'
  return undefined
}

/** Parse a Strong or Hevy CSV, whichever it is. `undefined` when the format is not recognised. */
export function parseWorkoutsCsv(text: string, options: CsvImportOptions = {}): ParsedImport | undefined {
  const format = detectCsvFormat(text)
  if (format === 'hevy') return parseHevyCsv(text)
  if (format === 'strong') return parseStrongCsv(text, options)
  return undefined
}

/**
 * Parse a CSV and work out what importing it would do, without writing
 * anything: show `plan.workouts.length`, `plan.exerciseNames` and
 * `plan.warnings` to the user, then call `commitImportPlan(plan)`.
 * `undefined` when the file is neither a Strong nor a Hevy export.
 */
export async function planWorkoutsImport(
  text: string,
  options: CsvImportOptions & { inferRoutines?: boolean } = {},
): Promise<ImportPlan | undefined> {
  const parsed = parseWorkoutsCsv(text, options)
  if (!parsed) return undefined
  await ensureLibrary()
  const existingRoutineNames = (await db.routines.toArray()).map((r) => r.name)
  return buildImportPlan(parsed, {
    match: matchExerciseByName,
    existingRoutineNames,
    ...(options.inferRoutines !== undefined ? { inferRoutines: options.inferRoutines } : {}),
  })
}

/**
 * Import a Strong or Hevy CSV in one step. Exercise names are matched to the
 * library, unknown ones become custom exercises, workouts are stored with
 * records rebuilt, and a routine is inferred from the latest workout of each
 * name. `undefined` when the file is neither format.
 */
export async function importWorkoutsCsv(
  text: string,
  options: CsvImportOptions & { inferRoutines?: boolean } = {},
): Promise<ImportResult | undefined> {
  const plan = await planWorkoutsImport(text, options)
  return plan ? commitImportPlan(plan) : undefined
}
