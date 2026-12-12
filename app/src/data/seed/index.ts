/**
 * Demo data and the "delete everything" switch.
 *
 * `seedDemoData()` replaces whatever is in the database with about nine
 * months of believable history for one person: an upper / lower program with
 * progressive overload, body weight, tape measurements, ten body scans,
 * check-ins, food, water, supplements, cardio, three lab reports, goals and a
 * few placeholder photos. Everything is synthetic.
 *
 * The data is deterministic: the same `now` and `seed` always produce the
 * same rows, ids included. It ends at `now`, so charts look current whenever
 * it is seeded.
 *
 * ```ts
 * const { seedDemoData, clearAllData } = await import('@/data/seed')
 * await seedDemoData()
 * ```
 */
import { addDays, dayAt, diffDays, startOfWeek, toDay } from '@/domain/dates'
import { db, type DataTableName } from '../db'
import { defaultSettings } from '../defaults'
import { emitDataReset } from '../events'
import { ensureLibrary, getLibrarySnapshot } from '../library/store'
import { META_KEYS } from '../repos/meta'
import { workoutsRepo } from '../repos/workouts'
import type {
  ActiveProgram,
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
import { buildBody } from './body'
import { buildLabs } from './labs'
import { buildLifestyle } from './lifestyle'
import { createRng } from './rng'
import { buildTraining } from './training'

export interface SeedOptions {
  /** The moment the data ends. Default now. */
  now?: Ts
  /** Seed for the random generator. Default a fixed number, so repeated seeding gives identical data. */
  seed?: number
  /** Include placeholder progress photos. Default true. */
  includePhotos?: boolean
}

/** Every row of the demo data set, by table. */
export interface DemoData {
  settings: Settings[]
  exercises: Exercise[]
  exerciseMeta: ExerciseMeta[]
  folders: Folder[]
  routines: Routine[]
  programs: Program[]
  activeProgram: ActiveProgram[]
  /** Without record flags: those are stamped when the workouts are stored. */
  workouts: Workout[]
  bodyEntries: BodyEntry[]
  scans: BodyScan[]
  photos: ProgressPhoto[]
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

/** Rows written per table. */
export type SeedSummary = Partial<Record<DataTableName, number>>

export const DEFAULT_SEED = 20_260_101
/** Weeks of history before the current week. */
const WEEKS_BACK = 39

/**
 * Build the demo data without touching the database. Pure apart from creating
 * Blobs for the placeholder photos.
 */
export function buildDemoData(options: {
  now: Ts
  seed?: number
  library: ReadonlyMap<string, Exercise>
  includePhotos?: boolean
}): DemoData {
  const { now, library } = options
  const rng = createRng(options.seed ?? DEFAULT_SEED)
  let counter = 0
  const id = (): string => `demo${(counter++).toString(36).padStart(5, '0')}`

  const today = toDay(now)
  const start = addDays(startOfWeek(today, 1), -7 * WEEKS_BACK)
  const days = diffDays(start, today) + 1
  const startTs = dayAt(start, 9)

  const training = buildTraining({ rng, id, library, monday: start, now })
  const body = buildBody({ rng, id, start, days, now, includePhotos: options.includePhotos ?? true })
  const lifestyle = buildLifestyle({ rng, id, start, days, now, legDays: training.legDays, trainingDays: training.trainingDays })
  const labs = buildLabs({ rng, id, start, days, now })

  const settings: Settings = {
    ...defaultSettings(startTs),
    profile: {
      name: 'Demo',
      sex: 'male',
      birthYear: new Date(now).getFullYear() - 31,
      heightCm: 181,
      experience: 'intermediate',
      goals: ['hypertrophy', 'strength'],
      activityLevel: 'moderate',
      trainingDaysPerWeek: 4,
    },
    onboardedAt: startTs,
  }

  const exerciseMeta: ExerciseMeta[] = [
    { exerciseId: 'barbell-bench-press', favorite: true },
    { exerciseId: 'barbell-squat', favorite: true, note: 'Brace hard, knees out, hip crease below the knee.' },
    { exerciseId: 'barbell-deadlift', favorite: true },
    { exerciseId: 'pull-up', favorite: true },
  ].filter((meta) => library.has(meta.exerciseId))

  return {
    settings: [settings],
    exercises: training.customExercises,
    exerciseMeta,
    folders: training.folders,
    routines: training.routines,
    programs: training.programs,
    activeProgram: training.activeProgram,
    workouts: training.workouts,
    bodyEntries: body.bodyEntries,
    scans: body.scans,
    photos: body.photos,
    labReports: labs.labReports,
    biomarkerResults: labs.biomarkerResults,
    foods: lifestyle.foods,
    mealEntries: lifestyle.mealEntries,
    nutritionTargets: lifestyle.nutritionTargets,
    waterEntries: lifestyle.waterEntries,
    supplements: lifestyle.supplements,
    supplementLogs: lifestyle.supplementLogs,
    checkins: lifestyle.checkins,
    cardioSessions: lifestyle.cardioSessions,
    goals: lifestyle.goals,
  }
}

/**
 * Delete everything: every table, the workout in progress and saved UI
 * preferences. The app is back to its first-run state afterwards.
 */
export async function clearAllData(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear()
  })
  // Stores that are loaded reset themselves; the keys are removed as well for stores that are not.
  emitDataReset()
  try {
    for (const key of ['soma.active-workout', 'soma.ui']) localStorage.removeItem(key)
  } catch {
    // No localStorage (tests in the node environment) or access blocked.
  }
}

/**
 * Replace all data with the demo data set. Resolves to the number of rows
 * written per table.
 */
export async function seedDemoData(options: SeedOptions = {}): Promise<SeedSummary> {
  await ensureLibrary()
  const now = options.now ?? Date.now()
  // Built-in exercises only: custom ones are about to be deleted.
  const library = new Map([...getLibrarySnapshot().byId].filter(([, exercise]) => !exercise.isCustom))
  const data = buildDemoData({
    now,
    library,
    ...(options.seed !== undefined ? { seed: options.seed } : {}),
    ...(options.includePhotos !== undefined ? { includePhotos: options.includePhotos } : {}),
  })

  await clearAllData()
  const { workouts, ...tables } = data
  await db.transaction('rw', db.tables, async () => {
    for (const [name, rows] of Object.entries(tables) as [DataTableName, unknown[]][]) {
      if (rows.length > 0) await db.table(name).bulkPut(rows)
    }
    await db.meta.bulkPut([
      { key: META_KEYS.demoSeededAt, value: now },
      { key: META_KEYS.starterFoods, value: now },
    ])
  })
  // Stores the workouts, stamps record flags in date order and builds the records cache and usage counts.
  await workoutsRepo.bulkImport(workouts)

  const summary: SeedSummary = { workouts: workouts.length, records: await db.records.count() }
  for (const [name, rows] of Object.entries(tables) as [DataTableName, unknown[]][]) summary[name] = rows.length
  summary.exerciseMeta = await db.exerciseMeta.count()
  return summary
}

/** When the demo data was seeded, or `undefined` if the database does not hold demo data. */
export async function demoSeededAt(): Promise<Ts | undefined> {
  return (await db.meta.get(META_KEYS.demoSeededAt))?.value as Ts | undefined
}
