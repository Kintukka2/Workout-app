/**
 * Live-query hooks: how features read data. Every hook re-renders its
 * component when the underlying tables change.
 *
 * Conventions
 * - A hook returns `undefined` while its first result is loading.
 * - Hooks for a single row return `null` when the row does not exist, so
 *   "loading" and "not found" can be told apart.
 * - `useSettings()` is the exception: it always returns a complete object.
 * - Results are never stale for other parameters: when a hook's arguments
 *   change it returns `undefined` until the new result arrives.
 *
 * Exercise hooks (`useExercises`, `useExercise`, `useExerciseSearch`, ...)
 * live in `@/data/library` and are re-exported here for convenience.
 */
export {
  useExercise,
  useExerciseMap,
  useExerciseMeta,
  useExerciseMetaMap,
  useExercises,
  useExerciseSearch,
  useLibraryReady,
} from '../library'
export {
  useAttachments,
  useBiomarkerResults,
  useBodyEntries,
  useLabReport,
  useLabReports,
  useLatestBiomarkers,
  useLatestScan,
  useLatestWeight,
  usePhoto,
  usePhotos,
  useScan,
  useScans,
  type BiomarkerResultsQuery,
} from './body'
export {
  useInsightsReady,
  useMuscleRecovery,
  useReadiness,
  useTrainingStreak,
  useWeeklyVolume,
} from './insights'
export { useLive, useLiveOne } from './live'
export {
  useCardioSessions,
  useCheckin,
  useCheckins,
  useDailyIntake,
  useDailyWater,
  useFood,
  useFoods,
  useGoals,
  useNutritionDay,
  useNutritionTargets,
  useRecentFoods,
  useSupplements,
  useTargetsHistory,
} from './nutrition'
export { preloadSettings, useSettings, useSettingsLoaded } from './settings'
export {
  useActiveProgram,
  useExerciseBests,
  useExerciseHistory,
  useFolders,
  useLastPerformance,
  useLatestWorkout,
  useNextProgramSession,
  useProgram,
  usePrograms,
  useRecentRecords,
  useRecords,
  useRoutine,
  useRoutines,
  useWorkout,
  useWorkoutCount,
  useWorkoutDays,
  useWorkouts,
  useWorkoutsOnDay,
} from './training'
