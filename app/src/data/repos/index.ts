/**
 * Repositories: the only way features write to the database.
 *
 * ```ts
 * import { routinesRepo, workoutsRepo } from '@/data/repos'
 * ```
 */
export { attachmentsRepo, bodyRepo, photosRepo, scansRepo } from './body'
export type { BodyEntryInput, BodyScanInput, ProgressPhotoInput } from './body'
export { exercisesRepo } from './exercises'
export type { CustomExerciseInput } from './exercises'
export { labsRepo } from './labs'
export type { BiomarkerResultInput, LabReportInput, LabReportWithResults } from './labs'
export { META_KEYS, metaRepo } from './meta'
export { foodsRepo, nutritionRepo } from './nutrition'
export type {
  DayIntake,
  FoodInput,
  LogFoodInput,
  NutritionTargetsInput,
  QuickAddInput,
  SupplementInput,
} from './nutrition'
export { programsRepo } from './programs'
export type { ProgramInput, ProgramSession } from './programs'
export { recordsRepo } from './records'
export type { WorkoutRecordEvent } from './records'
export { foldersRepo, routinesRepo } from './routines'
export type { RoutineInput, RoutineListOptions } from './routines'
export { settingsRepo } from './settings'
export { cardioRepo, checkinsRepo, goalsRepo } from './tracking'
export type { CardioInput, CheckinPatch, GoalInput } from './tracking'
export { RecordNotFoundError } from './util'
export { workoutsRepo } from './workouts'
export type { FinishedWorkoutInput, SavedWorkout, WorkoutListOptions, WorkoutPatch } from './workouts'
