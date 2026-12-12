/**
 * Zod schemas for the backup file.
 *
 * They validate, they do not transform: every object schema is loose, so
 * fields a schema does not list are kept. A backup therefore survives a
 * round trip through an app version whose schemas know fewer fields.
 *
 * Each schema checks the fields a row cannot work without, and the type of
 * the optional ones.
 */
import * as z from 'zod'
import {
  ATTACHMENT_OWNERS,
  CARDIO_ACTIVITIES,
  EQUIPMENT_IDS,
  EXERCISE_CATEGORIES,
  GOAL_KINDS,
  MEAL_SLOTS,
  MUSCLE_IDS,
  PHOTO_POSES,
  SCAN_SOURCES,
  SET_TYPES,
  SUPPLEMENT_TIMINGS,
  TRACKING_TYPES,
} from '../types'

const id = z.string().min(1)
const ts = z.number().finite()
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected a YYYY-MM-DD day')
const num = z.number().finite()
const optNum = num.optional()
const optStr = z.string().optional()
const optBool = z.boolean().optional()
const stamps = { createdAt: ts, updatedAt: ts }

const range = z.looseObject({ low: optNum, high: optNum })

const progressionRule = z.looseObject({
  kind: z.enum(['double', 'linear', 'rpe', 'bodyweight', 'none']),
})

const setType = z.enum(SET_TYPES)

const settings = z.looseObject({
  id: z.literal('settings'),
  units: z.looseObject({
    weight: z.enum(['kg', 'lb']),
    length: z.enum(['cm', 'in']),
    distance: z.enum(['km', 'mi']),
    energy: z.enum(['kcal', 'kJ']),
    volume: z.enum(['ml', 'fl_oz']),
  }),
  profile: z.looseObject({
    goals: z.array(z.string()),
    trainingDaysPerWeek: num,
    sex: z.enum(['male', 'female']).optional(),
    birthYear: optNum,
    heightCm: optNum,
  }),
  restTimer: z.looseObject({
    autoStart: z.boolean(),
    defaultSec: num,
    warmupSec: num,
    stepSec: num,
    vibrate: z.boolean(),
    sound: z.boolean(),
  }),
  equipment: z.looseObject({
    bars: z.array(z.looseObject({ id, name: z.string(), weightKg: num })),
    defaultBarId: z.string(),
    plates: z.array(z.looseObject({ weightKg: num, count: num })),
    incrementsKg: z.record(z.string(), num),
  }),
  haptics: z.boolean(),
  sound: z.boolean(),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]),
  keepAwake: z.boolean(),
  e1rmFormula: z.enum(['epley', 'brzycki']),
  defaultProgression: progressionRule,
  onboardedAt: ts.optional(),
  ...stamps,
})

const exercise = z.looseObject({
  id,
  name: z.string().min(1),
  aliases: z.array(z.string()).optional(),
  category: z.enum(EXERCISE_CATEGORIES),
  equipment: z.enum(EQUIPMENT_IDS),
  primary: z.array(z.enum(MUSCLE_IDS)),
  secondary: z.array(z.enum(MUSCLE_IDS)),
  tracking: z.enum(TRACKING_TYPES),
  instructions: z.array(z.string()),
  isCustom: optBool,
  archived: optBool,
})

const exerciseMeta = z.looseObject({
  exerciseId: id,
  favorite: optBool,
  hidden: optBool,
  note: optStr,
  lastUsedAt: ts.optional(),
  useCount: optNum,
})

const folder = z.looseObject({ id, name: z.string(), order: num, collapsed: optBool, ...stamps })

const setTemplate = z.looseObject({
  id,
  type: setType,
  repsMin: optNum,
  repsMax: optNum,
  targetWeightKg: optNum,
  targetRpe: optNum,
  durationSec: optNum,
  distanceM: optNum,
  restSec: optNum,
  note: optStr,
})

const routineExercise = z.looseObject({
  id,
  exerciseId: id,
  sets: z.array(setTemplate),
  restSec: optNum,
  note: optStr,
  supersetId: optStr,
  progression: progressionRule.optional(),
})

const routine = z.looseObject({
  id,
  name: z.string(),
  folderId: z.string().nullable().optional(),
  exercises: z.array(routineExercise),
  note: optStr,
  order: num,
  programId: optStr,
  lastPerformedAt: ts.optional(),
  archived: optBool,
  ...stamps,
})

const program = z.looseObject({
  id,
  name: z.string(),
  weeks: z.array(
    z.looseObject({
      id,
      name: optStr,
      deload: optBool,
      intensity: optNum,
      setDelta: optNum,
      days: z.array(z.looseObject({ id, name: z.string(), routineId: id })),
    }),
  ),
  archived: optBool,
  ...stamps,
})

const activeProgram = z.looseObject({
  id: z.literal('active'),
  programId: id,
  startedAt: ts,
  weekIndex: num,
  dayIndex: num,
  cycle: num,
  completed: z.array(z.looseObject({ weekIndex: num, dayIndex: num, workoutId: id, ts })),
})

const workoutSet = z.looseObject({
  id,
  type: setType,
  weightKg: optNum,
  reps: optNum,
  rpe: optNum,
  durationSec: optNum,
  distanceM: optNum,
  done: z.boolean(),
  completedAt: ts.optional(),
  prs: z.array(z.string()).optional(),
  note: optStr,
})

const workout = z.looseObject({
  id,
  name: z.string(),
  startedAt: ts,
  endedAt: ts,
  day,
  durationSec: num,
  routineId: optStr,
  deload: optBool,
  exercises: z.array(
    z.looseObject({
      id,
      exerciseId: id,
      sets: z.array(workoutSet),
      note: optStr,
      supersetId: optStr,
      restSec: optNum,
      sessionVolumePR: optBool,
    }),
  ),
  note: optStr,
  exerciseIds: z.array(z.string()),
  totals: z.looseObject({ exercises: num, sets: num, reps: num, volumeKg: num, prs: num }),
  bodyweightKg: optNum,
  source: z.enum(['soma', 'strong', 'hevy', 'demo']),
  ...stamps,
})

const record = z.looseObject({
  id,
  exerciseId: id,
  type: z.enum(['weight', 'e1rm', 'volume', 'reps', 'duration', 'distance', 'session_volume']),
  value: num,
  weightKg: optNum,
  reps: optNum,
  workoutId: id,
  setId: optStr,
  ts,
  day,
})

const bodyEntry = z.looseObject({
  id,
  day,
  ts,
  weightKg: optNum,
  bodyFatPct: optNum,
  measurementsCm: z.record(z.string(), num).optional(),
  note: optStr,
  ...stamps,
})

const segmental = z.looseObject({
  leftArm: optNum,
  rightArm: optNum,
  torso: optNum,
  leftLeg: optNum,
  rightLeg: optNum,
})

const scan = z.looseObject({
  id,
  day,
  ts,
  source: z.enum(SCAN_SOURCES),
  device: optStr,
  weightKg: optNum,
  heightCm: optNum,
  bmi: optNum,
  leanBodyMassKg: optNum,
  skeletalMuscleMassKg: optNum,
  fatMassKg: optNum,
  bodyFatPct: optNum,
  subcutaneousFatKg: optNum,
  visceralFatKg: optNum,
  visceralFatLevel: optNum,
  visceralFatAreaCm2: optNum,
  totalBodyWaterMl: optNum,
  intracellularFluidMl: optNum,
  extracellularFluidMl: optNum,
  proteinKg: optNum,
  mineralKg: optNum,
  bmrKcal: optNum,
  teeKcal: optNum,
  abdominalCircumferenceCm: optNum,
  waistHipRatio: optNum,
  wellnessScore: optNum,
  wellnessScoreMax: optNum,
  bioAge: optNum,
  segmentalLeanKg: segmental.optional(),
  segmentalFatKg: segmental.optional(),
  dexa: z
    .looseObject({
      boneMineralContentKg: optNum,
      boneDensityGCm2: optNum,
      tScore: optNum,
      zScore: optNum,
      androidFatPct: optNum,
      gynoidFatPct: optNum,
      agRatio: optNum,
      rsmi: optNum,
      regions: z.array(z.looseObject({ region: z.string() })).optional(),
    })
    .optional(),
  referenceRanges: z.record(z.string(), z.looseObject({ low: optNum, high: optNum, label: optStr })).optional(),
  notes: optStr,
  attachmentId: optStr,
  ...stamps,
})

/** A Blob travels in the backup as a data URL. */
const dataUrl = z.string().regex(/^data:[^,]*,/, 'expected a data URL')

const photo = z.looseObject({
  id,
  day,
  ts,
  pose: z.enum(PHOTO_POSES),
  blob: dataUrl,
  thumb: dataUrl.optional(),
  width: optNum,
  height: optNum,
  weightKg: optNum,
  note: optStr,
  createdAt: ts,
})

const attachment = z.looseObject({
  id,
  ownerType: z.enum(ATTACHMENT_OWNERS),
  ownerId: id,
  name: z.string(),
  mime: z.string(),
  size: num,
  blob: dataUrl,
  createdAt: ts,
})

const labReport = z.looseObject({
  id,
  day,
  lab: optStr,
  source: z.enum(['manual', 'pdf', 'demo']),
  fasting: optBool,
  note: optStr,
  attachmentId: optStr,
  ...stamps,
})

const biomarkerResult = z.looseObject({
  id,
  reportId: id,
  markerId: id,
  day,
  value: num,
  unit: z.string(),
  rawValue: optNum,
  rawUnit: optStr,
  comparator: z.enum(['<', '>']).optional(),
  refLow: optNum,
  refHigh: optNum,
  name: optStr,
  note: optStr,
})

const macros = z.looseObject({
  kcal: num,
  proteinG: num,
  carbsG: num,
  fatG: num,
  fiberG: optNum,
  sugarG: optNum,
  saturatedFatG: optNum,
  saltG: optNum,
})

const food = z.looseObject({
  id,
  name: z.string(),
  brand: optStr,
  barcode: optStr,
  per100: macros,
  liquid: optBool,
  servings: z.array(z.looseObject({ label: z.string(), grams: num })),
  isCustom: optBool,
  favorite: optBool,
  lastUsedAt: ts.optional(),
  useCount: optNum,
  archived: optBool,
  ...stamps,
})

const mealEntry = z.looseObject({
  id,
  day,
  ts,
  meal: z.enum(MEAL_SLOTS),
  foodId: optStr,
  name: z.string(),
  amountG: num,
  servingLabel: optStr,
  macros,
  note: optStr,
  ...stamps,
})

const nutritionTargets = z.looseObject({
  id,
  effectiveFrom: day,
  kcal: num,
  proteinG: num,
  carbsG: num,
  fatG: num,
  fiberG: optNum,
  waterMl: optNum,
  goal: optStr,
  tdeeKcal: optNum,
  note: optStr,
  createdAt: ts,
})

const waterEntry = z.looseObject({ id, day, ts, amountMl: num })

const supplement = z.looseObject({
  id,
  name: z.string(),
  doseAmount: optNum,
  doseUnit: optStr,
  timing: z.enum(SUPPLEMENT_TIMINGS),
  daysOfWeek: z.array(num).optional(),
  active: z.boolean(),
  order: num,
  note: optStr,
  ...stamps,
})

const supplementLog = z.looseObject({ id, supplementId: id, day, ts })

const rating = z.number().int().min(1).max(5).optional()

const checkin = z.looseObject({
  day,
  sleepHours: optNum,
  sleepQuality: rating,
  energy: rating,
  soreness: rating,
  stress: rating,
  mood: rating,
  restingHr: optNum,
  hrvMs: optNum,
  steps: optNum,
  note: optStr,
  ...stamps,
})

const cardioSession = z.looseObject({
  id,
  day,
  startedAt: ts,
  activity: z.enum(CARDIO_ACTIVITIES),
  durationSec: num,
  distanceM: optNum,
  avgHr: optNum,
  maxHr: optNum,
  kcal: optNum,
  elevationGainM: optNum,
  rpe: optNum,
  note: optStr,
  ...stamps,
})

const goal = z.looseObject({
  id,
  kind: z.enum(GOAL_KINDS),
  title: z.string(),
  exerciseId: optStr,
  measurementSite: optStr,
  startValue: optNum,
  targetValue: num,
  currentValue: optNum,
  unit: optStr,
  startDay: day,
  targetDay: day.optional(),
  achievedAt: ts.optional(),
  archived: optBool,
  note: optStr,
  ...stamps,
})

/** One schema per table, keyed by the table's name in the database. */
export const TABLE_SCHEMAS = {
  settings,
  exercises: exercise,
  exerciseMeta,
  folders: folder,
  routines: routine,
  programs: program,
  activeProgram,
  workouts: workout,
  records: record,
  bodyEntries: bodyEntry,
  scans: scan,
  photos: photo,
  attachments: attachment,
  labReports: labReport,
  biomarkerResults: biomarkerResult,
  foods: food,
  mealEntries: mealEntry,
  nutritionTargets,
  waterEntries: waterEntry,
  supplements: supplement,
  supplementLogs: supplementLog,
  checkins: checkin,
  cardioSessions: cardioSession,
  goals: goal,
} as const

/** The envelope around the tables. Table contents are validated row by row for better error messages. */
export const backupEnvelope = z.looseObject({
  app: z.literal('soma'),
  version: z.number().int().min(1),
  exportedAt: ts,
  data: z.record(z.string(), z.array(z.unknown())),
})

export { range as rangeSchema }
