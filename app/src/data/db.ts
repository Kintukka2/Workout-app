import Dexie, { type Table } from 'dexie'
import type {
  ActiveProgram,
  Attachment,
  BiomarkerResult,
  BodyEntry,
  BodyScan,
  CardioSession,
  DailyCheckin,
  Exercise,
  ExerciseMeta,
  Folder,
  Food,
  Goal,
  LabReport,
  MealEntry,
  NutritionTargets,
  PersonalRecord,
  Program,
  ProgressPhoto,
  Routine,
  Settings,
  Supplement,
  SupplementLog,
  WaterEntry,
  Workout,
} from './types'

export { isCustomExerciseId, newCustomExerciseId, newId } from './id'

/** A free-form key/value row for bookkeeping (last backup time, seed marker, ...). */
export interface MetaRow {
  key: string
  value: unknown
}

/**
 * The one database. Features do not query it directly: read through the hooks
 * in `@/data/hooks` and write through the repositories in `@/data/repos`.
 *
 * Index notes
 * - `workouts.*exerciseIds` is a multi-entry index: one look-up finds every
 *   workout containing an exercise.
 * - Booleans and `undefined` cannot be indexed in IndexedDB, so flags such as
 *   `archived` are filtered in memory.
 * - Calendar-day columns (`day`, `effectiveFrom`) sort correctly as strings.
 */
export class SomaDb extends Dexie {
  settings!: Table<Settings, string>
  /** Custom exercises only. Built-in ones come from `@/data/library`. */
  exercises!: Table<Exercise, string>
  exerciseMeta!: Table<ExerciseMeta, string>
  folders!: Table<Folder, string>
  routines!: Table<Routine, string>
  programs!: Table<Program, string>
  activeProgram!: Table<ActiveProgram, string>
  workouts!: Table<Workout, string>
  records!: Table<PersonalRecord, string>
  bodyEntries!: Table<BodyEntry, string>
  scans!: Table<BodyScan, string>
  photos!: Table<ProgressPhoto, string>
  attachments!: Table<Attachment, string>
  labReports!: Table<LabReport, string>
  biomarkerResults!: Table<BiomarkerResult, string>
  foods!: Table<Food, string>
  mealEntries!: Table<MealEntry, string>
  nutritionTargets!: Table<NutritionTargets, string>
  waterEntries!: Table<WaterEntry, string>
  supplements!: Table<Supplement, string>
  supplementLogs!: Table<SupplementLog, string>
  /** Keyed by `day`: one check-in per day. */
  checkins!: Table<DailyCheckin, string>
  cardioSessions!: Table<CardioSession, string>
  goals!: Table<Goal, string>
  meta!: Table<MetaRow, string>

  constructor(name = 'soma') {
    super(name)
    this.version(1).stores({
      settings: 'id',
      exercises: 'id, name',
      exerciseMeta: 'exerciseId, lastUsedAt',
      folders: 'id, order',
      routines: 'id, folderId, programId, order',
      programs: 'id',
      activeProgram: 'id',
      workouts: 'id, startedAt, day, routineId, *exerciseIds',
      records: 'id, exerciseId, type, ts',
      bodyEntries: 'id, day, ts',
      scans: 'id, day, ts',
      photos: 'id, day, ts',
      attachments: 'id, [ownerType+ownerId]',
      labReports: 'id, day',
      biomarkerResults: 'id, reportId, markerId, day',
      foods: 'id, name, barcode, lastUsedAt',
      mealEntries: 'id, day, ts, foodId',
      nutritionTargets: 'id, effectiveFrom',
      waterEntries: 'id, day',
      supplements: 'id, order',
      supplementLogs: 'id, day, supplementId',
      checkins: 'day',
      cardioSessions: 'id, day, startedAt',
      goals: 'id',
      meta: 'key',
    })
  }
}

/** The database instance. */
export const db = new SomaDb()

/**
 * Names of the tables that hold user data, in the order a backup lists them.
 * `meta` is bookkeeping and is not part of backups.
 */
export const DATA_TABLES = [
  'settings',
  'exercises',
  'exerciseMeta',
  'folders',
  'routines',
  'programs',
  'activeProgram',
  'workouts',
  'records',
  'bodyEntries',
  'scans',
  'photos',
  'attachments',
  'labReports',
  'biomarkerResults',
  'foods',
  'mealEntries',
  'nutritionTargets',
  'waterEntries',
  'supplements',
  'supplementLogs',
  'checkins',
  'cardioSessions',
  'goals',
] as const

export type DataTableName = (typeof DATA_TABLES)[number]
