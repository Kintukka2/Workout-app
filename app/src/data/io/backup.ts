/**
 * Full backup and restore.
 *
 * A backup is one JSON document holding every table. Images and documents
 * travel inside it as base64 data URLs, so the file is self-contained (and can
 * be large when there are many photos; `includePhotos: false` leaves them
 * out).
 *
 * ```ts
 * const blob = await exportBackupBlob()                 // save or share this
 * const parsed = parseBackup(await file.text())         // validate first
 * if (parsed.ok) await restoreBackup(parsed.backup)     // replaces everything
 * ```
 */
import { toDay } from '@/domain/dates'
import { DATA_TABLES, db, type DataTableName } from '../db'
import { exercisesRepo } from '../repos/exercises'
import { META_KEYS } from '../repos/meta'
import { recordsRepo } from '../repos/records'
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
  Ts,
  WaterEntry,
  Workout,
} from '../types'
import { backupEnvelope, TABLE_SCHEMAS } from './schemas'

export const BACKUP_APP = 'soma'
/** Format version written by this build. Older versions are migrated on read; newer ones are refused. */
export const BACKUP_VERSION = 1

/** A photo or attachment with its Blobs turned into data URLs. */
export type EncodedPhoto = Omit<ProgressPhoto, 'blob' | 'thumb'> & { blob: string; thumb?: string }
export type EncodedAttachment = Omit<Attachment, 'blob'> & { blob: string }

/** The rows of every table, as they appear in a backup file. */
export interface BackupData {
  settings: Settings[]
  exercises: Exercise[]
  exerciseMeta: ExerciseMeta[]
  folders: Folder[]
  routines: Routine[]
  programs: Program[]
  activeProgram: ActiveProgram[]
  workouts: Workout[]
  records: PersonalRecord[]
  bodyEntries: BodyEntry[]
  scans: BodyScan[]
  photos: EncodedPhoto[]
  attachments: EncodedAttachment[]
  labReports: LabReport[]
  biomarkerResults: BiomarkerResult[]
  foods: Food[]
  mealEntries: MealEntry[]
  nutritionTargets: NutritionTargets[]
  waterEntries: WaterEntry[]
  supplements: Supplement[]
  supplementLogs: SupplementLog[]
  checkins: DailyCheckin[]
  cardioSessions: CardioSession[]
  goals: Goal[]
}

// Compile-time check: the backup lists exactly the data tables.
type Missing = Exclude<DataTableName, keyof BackupData> | Exclude<keyof BackupData, DataTableName>
const _tablesMatch: Missing extends never ? true : false = true
void _tablesMatch

export interface BackupFile {
  app: 'soma'
  version: number
  exportedAt: Ts
  data: BackupData
}

/** Row counts per table, for showing what a backup holds before restoring it. */
export type BackupSummary = {
  exportedAt: Ts
  version: number
  /** Rows per table. */
  counts: Record<DataTableName, number>
  /** All rows. */
  total: number
}

export interface ExportOptions {
  /** Include progress photos. Default true. */
  includePhotos?: boolean
  /** Include stored original documents (scan and lab PDFs). Default true. */
  includeAttachments?: boolean
}

// --- Blob <-> data URL -------------------------------------------------------

/** A Blob as a base64 data URL. */
export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(binary)}`
}

/** The Blob a data URL describes. */
export function dataUrlToBlob(url: string): Blob {
  const comma = url.indexOf(',')
  if (!url.startsWith('data:') || comma < 0) throw new Error('Not a data URL')
  const header = url.slice(5, comma)
  const base64 = header.endsWith(';base64')
  const type = (base64 ? header.slice(0, -7) : header) || 'application/octet-stream'
  const body = url.slice(comma + 1)
  if (!base64) return new Blob([decodeURIComponent(body)], { type })
  const binary = atob(body)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type })
}

// --- export ------------------------------------------------------------------

/** Read every table into a backup object. */
export async function exportBackup(options: ExportOptions = {}): Promise<BackupFile> {
  const { includePhotos = true, includeAttachments = true } = options
  const raw = {} as Record<DataTableName, unknown[]>
  // One read transaction, so the backup is a consistent snapshot.
  await db.transaction('r', db.tables, async () => {
    for (const name of DATA_TABLES) {
      if ((name === 'photos' && !includePhotos) || (name === 'attachments' && !includeAttachments)) {
        raw[name] = []
        continue
      }
      raw[name] = await db.table(name).toArray()
    }
  })

  const photos: EncodedPhoto[] = []
  for (const photo of raw.photos as ProgressPhoto[]) {
    const { blob, thumb, ...rest } = photo
    const encoded: EncodedPhoto = { ...rest, blob: await blobToDataUrl(blob) }
    if (thumb) encoded.thumb = await blobToDataUrl(thumb)
    photos.push(encoded)
  }
  const attachments: EncodedAttachment[] = []
  for (const attachment of raw.attachments as Attachment[]) {
    attachments.push({ ...attachment, blob: await blobToDataUrl(attachment.blob) })
  }

  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: Date.now(),
    data: { ...raw, photos, attachments } as unknown as BackupData,
  }
}

/** The backup as JSON text. */
export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup)
}

/** The backup as a downloadable JSON Blob. Also records the time of the backup. */
export async function exportBackupBlob(options: ExportOptions = {}): Promise<Blob> {
  const backup = await exportBackup(options)
  await db.meta.put({ key: META_KEYS.lastBackupAt, value: backup.exportedAt })
  return new Blob([serializeBackup(backup)], { type: 'application/json' })
}

/** A file name for a backup made now: `soma-backup-2026-12-12.json`. */
export function backupFileName(now: Ts = Date.now()): string {
  return `soma-backup-${toDay(now)}.json`
}

/** Row counts of a backup. */
export function summarizeBackup(backup: BackupFile): BackupSummary {
  const counts = {} as Record<DataTableName, number>
  let total = 0
  for (const name of DATA_TABLES) {
    const n = backup.data[name]?.length ?? 0
    counts[name] = n
    total += n
  }
  return { exportedAt: backup.exportedAt, version: backup.version, counts, total }
}

// --- parse and validate --------------------------------------------------------

export type ParsedBackup =
  | {
      ok: true
      backup: BackupFile
      summary: BackupSummary
      /** Rows left out because they were invalid (only with `skipInvalid`). */
      skipped: string[]
    }
  | {
      ok: false
      /** One sentence for the user. */
      error: string
      /** Details: which rows and fields failed, at most 50. */
      issues: string[]
    }

export interface ParseOptions {
  /** Drop invalid rows instead of refusing the whole file. Default false. */
  skipInvalid?: boolean
}

const MAX_ISSUES = 50

/**
 * Validate backup text (or an already parsed object) against the schemas.
 * Nothing is written. With the default options any invalid row fails the
 * whole file, so a restore never half-succeeds.
 */
export function parseBackup(input: string | unknown, options: ParseOptions = {}): ParsedBackup {
  let raw: unknown = input
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input)
    } catch {
      return { ok: false, error: 'This file is not valid JSON.', issues: [] }
    }
  }

  const envelope = backupEnvelope.safeParse(raw)
  if (!envelope.success) {
    return {
      ok: false,
      error: 'This is not a SOMA backup file.',
      issues: envelope.error.issues.slice(0, MAX_ISSUES).map((issue) => `${issue.path.join('.') || 'file'}: ${issue.message}`),
    }
  }
  const file = envelope.data
  if (file.version > BACKUP_VERSION) {
    return {
      ok: false,
      error: `This backup was made by a newer version of SOMA (format ${file.version}). Update the app and try again.`,
      issues: [],
    }
  }

  const issues: string[] = []
  const data = {} as Record<DataTableName, unknown[]>
  for (const name of DATA_TABLES) {
    const rows = file.data[name] ?? []
    const schema = TABLE_SCHEMAS[name]
    const valid: unknown[] = []
    rows.forEach((row, index) => {
      const result = schema.safeParse(row)
      if (result.success) {
        // Keep the original row: validation must never drop a field.
        valid.push(row)
        return
      }
      for (const issue of result.error.issues) {
        if (issues.length < MAX_ISSUES) issues.push(`${name}[${index}].${issue.path.join('.')}: ${issue.message}`)
      }
    })
    data[name] = valid
  }

  if (issues.length > 0 && !options.skipInvalid) {
    return { ok: false, error: 'The backup contains rows that are not valid, so nothing was restored.', issues }
  }

  const backup: BackupFile = {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: file.exportedAt,
    data: data as unknown as BackupData,
  }
  return { ok: true, backup, summary: summarizeBackup(backup), skipped: issues }
}

// --- restore -----------------------------------------------------------------

export interface RestoreOptions {
  /**
   * `replace` (default) wipes the database and loads the backup. `merge` keeps
   * what is there and adds the backup's rows, overwriting rows with the same
   * id.
   */
  mode?: 'replace' | 'merge'
}

/**
 * Write a validated backup into the database, then rebuild what is derived
 * (records and exercise usage). Pass the `backup` from a successful
 * `parseBackup()`. A workout in progress is left alone: it lives outside the
 * database and is not part of a backup.
 */
export async function restoreBackup(backup: BackupFile, options: RestoreOptions = {}): Promise<BackupSummary> {
  const mode = options.mode ?? 'replace'
  const photos: ProgressPhoto[] = backup.data.photos.map((photo) => {
    const { blob, thumb, ...rest } = photo
    const decoded: ProgressPhoto = { ...rest, blob: dataUrlToBlob(blob) }
    if (thumb) decoded.thumb = dataUrlToBlob(thumb)
    return decoded
  })
  const attachments: Attachment[] = backup.data.attachments.map((a) => ({ ...a, blob: dataUrlToBlob(a.blob) }))
  const rows: Record<DataTableName, unknown[]> = { ...backup.data, photos, attachments }

  await db.transaction('rw', db.tables, async () => {
    if (mode === 'replace') {
      for (const name of DATA_TABLES) await db.table(name).clear()
      await db.meta.clear()
    }
    for (const name of DATA_TABLES) {
      if (rows[name].length > 0) await db.table(name).bulkPut(rows[name])
    }
    // Foods in the backup are the user's food list as it was: do not re-add starter foods they removed.
    if (rows.foods.length > 0) await db.meta.put({ key: META_KEYS.starterFoods, value: Date.now() })
    await db.meta.put({ key: META_KEYS.lastImportAt, value: Date.now() })
  })

  await recordsRepo.rebuild()
  await exercisesRepo.rebuildUsage()
  return summarizeBackup(backup)
}
