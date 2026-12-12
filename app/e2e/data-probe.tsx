/**
 * A React tree that calls the data layer's hooks, for `e2e/data-layer.mjs`.
 *
 * The unit tests run the hooks against a fake database in jsdom. This mounts
 * them in the real browser, on the real IndexedDB, and reports what each one
 * returned and how often the tree rendered, so the script can check that
 * every hook resolves, that a write reaches the screen, and that nothing
 * re-renders without a reason.
 */
import { useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import {
  useActiveProgram,
  useBiomarkerResults,
  useBodyEntries,
  useCardioSessions,
  useCheckin,
  useCheckins,
  useDailyIntake,
  useDailyWater,
  useExerciseBests,
  useExerciseHistory,
  useFolders,
  useFoods,
  useGoals,
  useLabReports,
  useLastPerformance,
  useLatestBiomarkers,
  useLatestScan,
  useLatestWeight,
  useLatestWorkout,
  useMuscleRecovery,
  useNextProgramSession,
  useNutritionDay,
  useNutritionTargets,
  usePhotos,
  usePrograms,
  useReadiness,
  useRecentFoods,
  useRecentRecords,
  useRecords,
  useRoutines,
  useScans,
  useSettings,
  useSettingsLoaded,
  useSupplements,
  useTargetsHistory,
  useTrainingStreak,
  useWeeklyVolume,
  useWorkoutCount,
  useWorkoutDays,
  useWorkouts,
  useWorkoutsOnDay,
} from '@/data/hooks'
import {
  useExercise,
  useExerciseMap,
  useExerciseMeta,
  useExercises,
  useExerciseSearch,
  useLibraryReady,
} from '@/data/library'
import {
  useElapsedSec,
  useIsWorkoutActive,
  useNextSet,
  useRestTimer,
  useSupersets,
  useUiPref,
  useWorkoutTotals,
} from '@/state'

const LIFT = 'barbell-bench-press'

export interface ProbeState {
  /** Times the tree has rendered. */
  renders: number
  /** The latest value of each hook, summarised. `loading` stands for `undefined`. */
  values: Record<string, string>
}

const state: ProbeState = { renders: 0, values: {} }
let root: Root | undefined
let host: HTMLElement | undefined

function summarise(value: unknown): string {
  if (value === undefined) return 'loading'
  if (value === null) return 'none'
  if (Array.isArray(value)) return `${value.length} rows`
  if (value instanceof Map) return `${value.size} entries`
  if (typeof value === 'object') return 'object'
  return String(value)
}

// The file exports the mount helpers next to the component on purpose: it is loaded once by the check script, never hot-reloaded.
// oxlint-disable-next-line react/only-export-components
function Probe() {
  const rest = useRestTimer()
  const values: Record<string, unknown> = {
    // settings
    settingsLoaded: useSettingsLoaded(),
    weightUnit: useSettings().units.weight,
    // training
    routines: useRoutines(),
    folders: useFolders(),
    programs: usePrograms(),
    activeProgram: useActiveProgram(),
    nextProgramSession: useNextProgramSession(),
    workouts: useWorkouts({ limit: 5 }),
    workoutCount: useWorkoutCount(),
    latestWorkout: useLatestWorkout(),
    workoutDays: useWorkoutDays(),
    workoutsToday: useWorkoutsOnDay(),
    history: useExerciseHistory(LIFT, { limit: 10 }),
    lastPerformance: useLastPerformance(LIFT),
    records: useRecords(LIFT),
    bests: useExerciseBests(LIFT),
    recentRecords: useRecentRecords(5),
    // body and labs
    bodyEntries: useBodyEntries(),
    latestWeight: useLatestWeight(),
    scans: useScans(),
    latestScan: useLatestScan(),
    photos: usePhotos(),
    labReports: useLabReports(),
    biomarkerResults: useBiomarkerResults({ markerId: 'ldl_cholesterol' }),
    latestBiomarkers: useLatestBiomarkers(),
    // nutrition and tracking
    nutritionDay: useNutritionDay(),
    dailyIntake: useDailyIntake(),
    foods: useFoods('chicken'),
    recentFoods: useRecentFoods(),
    nutritionTargets: useNutritionTargets(),
    targetsHistory: useTargetsHistory(),
    supplements: useSupplements(),
    dailyWater: useDailyWater(),
    checkins: useCheckins(),
    checkinToday: useCheckin(),
    cardio: useCardioSessions(),
    goals: useGoals(),
    // insights
    streak: useTrainingStreak(),
    recovery: useMuscleRecovery(),
    readiness: useReadiness(),
    weeklyVolume: useWeeklyVolume(),
    // exercise library
    libraryReady: useLibraryReady(),
    exercises: useExercises({ groups: ['chest'] }),
    exercise: useExercise(LIFT)?.name,
    exerciseMap: useExerciseMap(),
    search: useExerciseSearch('bench press'),
    exerciseMeta: useExerciseMeta(LIFT),
    // active workout
    workoutActive: useIsWorkoutActive(),
    elapsedSec: useElapsedSec(),
    completedSets: useWorkoutTotals().sets,
    nextSet: useNextSet(),
    supersets: useSupersets(),
    restActive: rest.active,
    restRemainingSec: rest.remainingSec,
    uiPref: useUiPref('probe.range', '12w')[0],
  }
  useEffect(() => {
    state.renders += 1
    state.values = Object.fromEntries(Object.entries(values).map(([name, value]) => [name, summarise(value)]))
  })
  return null
}

/** Render the probe into the page. */
export function mountProbe(): void {
  unmountProbe()
  state.renders = 0
  state.values = {}
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  root.render(<Probe />)
}

export function unmountProbe(): void {
  root?.unmount()
  host?.remove()
  root = undefined
  host = undefined
}

/** A copy of what the probe has seen so far. */
export function probeState(): ProbeState {
  return { renders: state.renders, values: { ...state.values } }
}

/**
 * Wait until no hook is loading any more. Resolves to the names of the hooks
 * that were still loading when the time ran out: an empty list is the pass.
 */
export async function probeLoaded(timeoutMs = 15_000): Promise<string[]> {
  const started = performance.now()
  for (;;) {
    const names = Object.keys(state.values)
    const loading = names.filter((name) => state.values[name] === 'loading')
    if (names.length > 0 && loading.length === 0) return []
    if (performance.now() - started > timeoutMs) return names.length > 0 ? loading : ['nothing rendered']
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
}
