# SOMA data layer

The API that feature screens read, write and compute with:

- `src/data`: entity types, the database, repositories, live-query hooks, the
  exercise library, import and export, demo data
- `src/state`: the workout in progress and a few persisted UI preferences
- `src/domain`: pure logic (progression, records, volume, readiness, ...)

The source carries doc comments on every type and on every function whose
behaviour is not plain from its name, and it is the final word if this file
and the code ever disagree. Owner: `foundation-data`. If you need something
that is not here, report it rather than querying `db` from a feature.

Contents: [Where things are](#where-things-are) ·
[Ground rules](#ground-rules) · [How to](#how-to) · [Types](#types) ·
[Hooks](#hooks) · [Repositories](#repositories) ·
[Exercise library](#exercise-library) · [Active workout](#active-workout) ·
[Domain](#domain) · [Import and export](#import-and-export) ·
[Demo data, reset and tests](#demo-data-reset-and-tests) ·
[Not obvious](#not-obvious) · [Known gaps](#known-gaps)

## Where things are

| Import from | What you get |
| --- | --- |
| `@/data/types` | Every entity type, plus option lists and labels (`MUSCLES`, `SET_TYPE_LABELS`, `SCAN_METRICS`, ...) |
| `@/data/hooks` | Live-query hooks: how screens read |
| `@/data/repos` | Repositories: how screens write, and how to read outside React |
| `@/data/library` | Exercise library: look-up, search, name matching, hooks |
| `@/data/library/programs` | Built-in program templates |
| `@/data/biomarkers` | Biomarker catalogue (81 markers) |
| `@/data/builders` | Routine entries, planned sets and logged sets with sensible defaults |
| `@/data/defaults` | Default settings and equipment |
| `@/data/io` | Backup and restore, Strong and Hevy CSV import, CSV export |
| `@/data/seed` | `seedDemoData()`, `clearAllData()` |
| `@/data/db` | `db` (Dexie) and `newId()` |
| `@/state` | Active-workout store and its hooks, `useUiPref`, `useNow` |
| `@/domain`, `@/domain/<module>` | Pure logic. No storage, no DOM |
| `@/test/db`, `@/test/factories` | Test helpers |

## Ground rules

**Units.** Everything is stored in SI and the field name says which unit.
Convert only where the user types or reads a value.

| Quantity | Stored as | Field suffix | To and from the user's unit |
| --- | --- | --- | --- |
| Load, body weight, mass | kg | `Kg` | `toDisplayWeight`, `fromDisplayWeight` |
| Height, tape measurements | cm | `Cm` | `toDisplayLength`, `fromDisplayLength` |
| Distance | metres | `M` | `toDisplayDistance`, `fromDisplayDistance` |
| Energy | kcal | `Kcal`, `kcal` | `toDisplayEnergy`, `fromDisplayEnergy` |
| Water, body water | ml | `Ml` | `toDisplayVolume`, `fromDisplayVolume` |
| Durations, rest | seconds | `Sec` | |
| Food amounts, macros | grams | `G` | |
| Percentages | 0-100 | `Pct` | |
| Shares in computed results (`freshness`, `progress`, `share`, `fraction`) | 0-1 | | |

For text on screen use the `format*` helpers in `@/ui/format`, which take the
stored value and the user's unit.

**Time.** `Ts` is an instant in epoch milliseconds. `Day` is a local calendar
day, `YYYY-MM-DD`; days compare and sort correctly as strings. Get one with
`toDay()` and do arithmetic with `addDays()` and friends from `@/domain/dates`,
never with milliseconds. A `DayRange` is `{ from?, to? }`, inclusive.

**Ids.** `newId()` gives 16 lowercase letters and digits. Built-in exercises
have slug ids (`barbell-bench-press`), custom ones `custom_<id>`. Biomarkers
have slug ids (`ldl_cholesterol`) or `custom:<slug>`. Check-ins are keyed by
their `day`. Settings and the active program are single rows.

**Loading, empty, missing.** A hook returns `undefined` while its first result
is loading. A hook for one row returns `null` when there is no such row. A list
that is empty is `[]`. When a hook's arguments change it returns `undefined`
again until the result for the new arguments arrives, so you never see data
for the previous arguments. `useSettings()` is the exception: always a
complete object.

**Read with hooks, write with repositories.** Repositories keep derived data
in step (workout totals, record flags, the records cache, exercise usage, the
running program). Writing to `db` directly skips that. Functions that change
or copy one particular row (`update`, `duplicate`, `start`, ...) throw
`RecordNotFoundError` when it does not exist; `get()` returns `undefined` and
`remove()` of a missing row does nothing.

**Domain functions are pure.** Anything that needs the current time takes it
as an optional `now` or `today` argument.

## How to

### 1. Show stored data in a screen

```tsx
import { useSettings, useWorkout, useWorkouts } from '@/data/hooks'
import { formatWeight } from '@/ui/format'

export function RecentWorkouts() {
  const { units } = useSettings() // always complete
  const workouts = useWorkouts({ limit: 20 }) // newest first

  if (workouts === undefined) return null // loading: render the skeleton
  if (workouts.length === 0) return null // empty: say what the screen is for and offer the first action
  return (
    <ul>
      {workouts.map((w) => (
        <li key={w.id}>
          {w.name} · {w.totals.sets} sets · {formatWeight(w.totals.volumeKg, units.weight)}
        </li>
      ))}
    </ul>
  )
}

export function WorkoutTitle({ id }: { id: string }) {
  const workout = useWorkout(id)
  if (workout === undefined) return null // loading
  if (workout === null) return <p>Workout not found</p> // deleted, or a stale link
  return <h1>{workout.name}</h1>
}
```

### 2. Save and edit

```tsx
import { buildRoutineExercise } from '@/data/builders'
import { bodyRepo, checkinsRepo, RecordNotFoundError, routinesRepo, settingsRepo } from '@/data/repos'
import type { Exercise, WeightUnit } from '@/data/types'
import { fromDisplayWeight } from '@/domain/units'

/** The user typed a body weight in their own unit. */
export async function saveWeight(typed: number, unit: WeightUnit) {
  await bodyRepo.logWeight(fromDisplayWeight(typed, unit)) // kg; a day has one weight, so this updates today's
}

export async function saveCheckin() {
  await checkinsRepo.save({ sleepHours: 7.5, energy: 4 }) // merged into today's check-in
}

/** `picked` is what ExercisePicker hands to onPick. */
export async function createRoutine(name: string, picked: Exercise[]) {
  return routinesRepo.create({
    name,
    exercises: picked.map((exercise) => buildRoutineExercise(exercise)), // default sets for the kind of exercise
  })
}

export async function renameRoutine(id: string, name: string) {
  try {
    await routinesRepo.update(id, { name })
  } catch (error) {
    if (error instanceof RecordNotFoundError) return // deleted in the meantime
    throw error
  }
}

export async function changePreferences() {
  await settingsRepo.update({ restTimer: { defaultSec: 150 } }) // groups merge key by key
  await settingsRepo.setWeightUnit('lb') // also swaps an untouched default plate set for a pound one
}
```

### 3. Run a workout

The session being logged lives in the `useActiveWorkout` store (persisted to
localStorage on every change). Nothing reaches the database until `finish()`.

```tsx
import { useSettings } from '@/data/hooks'
import { fromDisplayWeight, round, toDisplayWeight } from '@/domain/units'
import { useActiveWorkout, useElapsedSec, useNextSet, useRestTimer, useWorkoutTotals } from '@/state'
import type { ActiveExercise, ActiveSet } from '@/state'

// Start. Actions are called on the store, outside render. False means a workout is already running.
export async function startRoutine(routineId: string, navigate: (to: string) => void) {
  const started = await useActiveWorkout.getState().startFromRoutine(routineId)
  if (started) navigate('/workout')
}

// Log. Select narrowly; the ready-made hooks return stable values.
export function Logger() {
  const workout = useActiveWorkout((s) => s.workout) // ActiveWorkout | null
  const elapsedSec = useElapsedSec() // ticks once a second
  const totals = useWorkoutTotals() // { exercises, sets, plannedSets, reps, volumeKg, prs, completion }
  const next = useNextSet() // the next open set, superset-aware
  const rest = useRestTimer() // { active, finished, remainingSec, totalSec, progress, timer }
  if (!workout) return null
  return (
    <>
      <p>
        {elapsedSec} s · {totals.sets}/{totals.plannedSets} sets · rest {rest.remainingSec} s
      </p>
      {workout.exercises.map((entry) =>
        entry.sets.map((set) => <SetRow key={set.id} entry={entry} set={set} isNext={next?.setId === set.id} />),
      )}
    </>
  )
}

function SetRow({ entry, set, isNext }: { entry: ActiveExercise; set: ActiveSet; isNext: boolean }) {
  const unit = useSettings().units.weight
  const { updateSet, toggleSet } = useActiveWorkout.getState()
  const shown = (kg: number | undefined) => (kg === undefined ? '' : String(round(toDisplayWeight(kg, unit), 2)))
  // Actions take the id of the entry (entry.id), never the library id (entry.exerciseId).
  const onWeight = (typed: string) =>
    updateSet(entry.id, set.id, { weightKg: typed === '' ? undefined : fromDisplayWeight(Number(typed), unit) })
  return (
    <div data-next={isNext}>
      <input
        inputMode="decimal"
        placeholder={shown(set.target?.weightKg)} // the suggestion, until a value is typed
        defaultValue={shown(set.weightKg)}
        onBlur={(event) => onWeight(event.target.value)} // emptying the field clears the weight
      />
      <button onClick={() => toggleSet(entry.id, set.id)}>{set.done ? 'Done' : 'Complete'}</button>
      {set.prs?.map((record) => <span key={record}>{record}</span>)}
    </div>
  )
}

// Finish. Sets that were not ticked off are dropped.
export async function finishWorkout(navigate: (to: string) => void) {
  const result = await useActiveWorkout.getState().finish()
  if (result.ok) navigate(`/workout/summary/${result.workoutId}`) // result.records: the records to celebrate
  else if (result.reason === 'no_completed_sets') return // nothing to save; the workout stays active
}
```

`completeSet()` copies the target into any field still empty, stamps the time
and starts the rest timer. Each entry of a workout started from a routine
carries `suggestion` (`action`, `reasons`, `wouldChange`, `rule`): show it as
the "why" behind the targets.

### 4. Work with exercises

```tsx
import { useMemo } from 'react'
import { useExerciseHistory, useLastPerformance, useSettings } from '@/data/hooks'
import { useExercise, useExerciseMap, useExerciseSearch } from '@/data/library'
import type { RoutineExercise } from '@/data/types'
import { toPastSessions } from '@/domain/history'
import { resolveIncrementKg, suggestNextSession } from '@/domain/progression'
import { formatWeight } from '@/ui/format'

// Resolve ids to exercises. The map is empty until the library has loaded.
export function ExerciseNames({ ids }: { ids: string[] }) {
  const byId = useExerciseMap()
  return <>{ids.map((id) => <span key={id}>{byId.get(id)?.name ?? 'Unknown exercise'}</span>)}</>
}

// Search as the user types: prefixes, typos, word order, "cable chest".
export function SearchResults({ text }: { text: string }) {
  const results = useExerciseSearch(text, { groups: ['chest'], equipment: ['dumbbell', 'cable'] })
  if (results === undefined) return null // library still loading
  return <>{results.map((exercise) => <p key={exercise.id}>{exercise.name}</p>)}</>
}

// History, the "previous" column and what the engine would suggest next.
export function NextSession({ entry }: { entry: RoutineExercise }) {
  const settings = useSettings()
  const exercise = useExercise(entry.exerciseId)
  const history = useExerciseHistory(entry.exerciseId, { limit: 6 }) // newest first
  const last = useLastPerformance(entry.exerciseId) // null when never done

  const suggestion = useMemo(() => {
    if (!exercise || !history) return undefined
    const unit = settings.units.weight
    return suggestNextSession({
      templates: entry.sets,
      rule: entry.progression ?? settings.defaultProgression,
      history: toPastSessions(history),
      tracking: exercise.tracking,
      incrementKg: resolveIncrementKg(exercise.equipment, settings.equipment.incrementsKg, unit),
      formatWeight: (kg) => formatWeight(kg, unit),
    })
  }, [entry, exercise, history, settings])

  if (!suggestion) return null
  return (
    <section>
      <p>Last time: {last ? `${last.sets.length} sets, top ${formatWeight(last.topWeightKg, settings.units.weight)}` : 'never'}</p>
      <p>{suggestion.action}</p>
      {suggestion.reasons.map((reason) => <p key={reason}>{reason}</p>)}
      {suggestion.wouldChange.map((line) => <p key={line}>{line}</p>)}
    </section>
  )
}
```

To pick exercises use `<ExercisePicker>` from `@/features/exercises/ExercisePicker`
and pass the result to `addExercises()` (active workout) or
`buildRoutineExercise()` (routine editor).

### 5. Turn stored data into numbers and charts

The insight hooks combine stored data and domain logic, so a number shown on
two screens is the same number. For anything else, read with a hook and
derive with a domain function inside `useMemo`.

```tsx
import { useMemo } from 'react'
import {
  useBodyEntries,
  useExerciseHistory,
  useMuscleRecovery,
  useReadiness,
  useTrainingStreak,
  useWeeklyVolume,
} from '@/data/hooks'
import { addDays } from '@/domain/dates'
import { toPerformancePoints } from '@/domain/history'
import { detectPlateau } from '@/domain/plateau'
import { weightTrend } from '@/domain/trend'
import { useToday } from '@/ui'

export function Dashboard() {
  const today = useToday() // changes at midnight
  const readiness = useReadiness(today) // undefined loading, null nothing to score
  const training = useTrainingStreak() // { streak, consistency }
  const weeks = useWeeklyVolume(12) // one row per week, oldest first, no gaps
  const recovery = useMuscleRecovery() // freshness 0-1 per muscle, for the body map
  return (
    <p>
      {readiness?.score} · {training?.streak.current} weeks · {weeks?.at(-1)?.sets} sets · chest{' '}
      {recovery ? Math.round(recovery.chest.freshness * 100) : ''}%
    </p>
  )
}

export function WeightChart() {
  const today = useToday()
  const entries = useBodyEntries({ from: addDays(today, -90), to: today })
  const trend = useMemo(() => weightTrend(entries ?? []), [entries])
  // trend.points: { day, value, trend }[] oldest first; trend.trendKg; trend.ratePerWeekKg
  return <p>{trend.points.length} weigh-ins</p>
}

export function LiftChart({ exerciseId }: { exerciseId: string }) {
  const history = useExerciseHistory(exerciseId)
  const points = useMemo(() => toPerformancePoints(history ?? [], 'bestE1rmKg'), [history]) // oldest first
  const plateau = useMemo(() => detectPlateau(points), [points])
  return <p>{plateau.summary}</p>
}
```

## Types

All in `@/data/types` (one file per area under `src/data/types/`, each field
documented there).

| Type | Stored in | What to know |
| --- | --- | --- |
| `Settings` | `settings`, one row | `units`, `profile`, `restTimer`, `equipment`, `haptics`, `sound`, `weekStartsOn`, `keepAwake`, `e1rmFormula`, `defaultProgression`, `onboardedAt` (absent until onboarding is done). Optional, set in Settings: `timeFormat` (`24h` when absent; pass `settings.timeFormat === '12h'` as `hour12` to `formatTime()`), `showRpe` (offer RPE while logging; only `false` hides it), `reducedMotion` (the in-app switch; the system setting is honoured either way) |
| `Exercise` | built-in: `library/exercises.json`; custom: `exercises` | `tracking` decides which set fields are used. `primary` muscles count a full set, `secondary` half |
| `ExerciseMeta` | `exerciseMeta` | Per-exercise user state: `favorite`, `hidden`, `note`, `lastUsedAt`, `useCount`, and the user's own defaults `restSec` and `incrementKg`. Both are copied into a routine entry when the exercise is added in the routine editor; `restSec` also goes into the entry of an exercise added to (or swapped into) the workout in progress, and the logger steps weights by `incrementKg` |
| `Routine` > `RoutineExercise` > `SetTemplate` | `routines` | Planned sets: `type`, `repsMin`, `repsMax`, `targetWeightKg`, `targetRpe`, `durationSec`, `distanceM`, `restSec`. Each exercise may set `restSec`, `supersetId`, `note` and its own `progression` rule |
| `Folder` | `folders` | `name`, `order`, `collapsed` |
| `Program` > `ProgramWeek` > `ProgramDay` | `programs` | A day points at a routine. A week may set `deload`, `intensity` (multiplier on suggested weights) and `setDelta` |
| `ActiveProgram` | `activeProgram`, one row | Position of the next session (`weekIndex`, `dayIndex`), `cycle`, `completed` |
| `Workout` > `WorkoutExercise` > `WorkoutSet` | `workouts` | Finished sessions only. The repository derives `day`, `durationSec`, `exerciseIds`, `totals`, the `prs` flags on sets and `sessionVolumePR`. `note` and `effort` (session effort, 1-10) are optional and set on the finish summary |
| `ExerciseHistoryEntry` | computed | One past session of one exercise: `sets`, `topWeightKg`, `bestE1rmKg`, `volumeKg`, `reps`, `deload` |
| `PersonalRecord` | `records` | A cache derived from workouts. One row per exercise and record type, and one `reps` row per weight |
| `BodyEntry` | `bodyEntries` | Any mix of `weightKg`, `bodyFatPct` and `measurementsCm` (the 14 `MEASUREMENT_SITES`) |
| `BodyScan` | `scans` | `source` is `evolt`, `dexa`, `inbody` or `manual`. 22 optional metrics (described by `SCAN_METRICS`), `segmentalLeanKg` and `segmentalFatKg` per body segment, `dexa` (`DexaDetails`: bone, android and gynoid fat, regions), `referenceRanges` as printed |
| `ProgressPhoto` | `photos` | `blob`, optional `thumb`, `pose`. `ProgressPhotoMeta` is the same without the images |
| `Attachment` | `attachments` | The original PDF of a scan or lab report: `ownerType`, `ownerId`, `blob` |
| `LabReport`, `BiomarkerResult` | `labReports`, `biomarkerResults` | `value` is in the marker's canonical unit; `rawValue` and `rawUnit` keep what was printed; `refLow` and `refHigh` are the report's own range |
| `BiomarkerDef` | constant `BIOMARKERS` | `unit`, `altUnits`, `reference`, `optimal`, `better`, `aliases`, `decimals`, `caveat` |
| `Food`, `MealEntry` | `foods`, `mealEntries` | `Food.per100` is per 100 g, or per 100 ml when `liquid`. `MealEntry.macros` is a snapshot of what was eaten |
| `NutritionTargets` | `nutritionTargets` | A history: the row with the latest `effectiveFrom` on or before a day applies to it |
| `WaterEntry`, `Supplement`, `SupplementLog` | `waterEntries`, `supplements`, `supplementLogs` | One log row per dose taken |
| `NutritionDay` | computed | `entries`, `meals` (per slot, with totals), `totals`, `waterMl`, `water`, `targets`, `supplements` (with `taken`) |
| `DailyCheckin` | `checkins`, keyed by `day` | `sleepHours`, ratings 1-5 (`sleepQuality`, `energy`, `soreness`, `stress`, `mood`), `restingHr`, `hrvMs`, `steps` |
| `CardioSession` | `cardioSessions` | `activity`, `durationSec`, `distanceM`, `avgHr`, `maxHr`, `kcal`, `elevationGainM`, `rpe` |
| `Goal` | `goals` | `kind` is `lift`, `body_weight`, `body_fat`, `lean_mass`, `measurement`, `frequency` or `custom`; `targetValue`, `startValue`, `startDay`, `targetDay`, `achievedAt` |

Which fields a set uses depends on the exercise's `tracking`:

| `tracking` | Set fields |
| --- | --- |
| `weight_reps` | `weightKg`, `reps` |
| `bodyweight_reps`, `reps_only` | `reps` |
| `weighted_bodyweight` | `weightKg` (added load), `reps` |
| `assisted_bodyweight` | `weightKg` (assistance; lower is harder), `reps` |
| `duration` | `durationSec` |
| `distance_duration` | `distanceM`, `durationSec` |
| `weight_distance` | `weightKg`, `distanceM` |

Set types: `normal`, `failure` (working sets), `warmup` (counts for nothing),
`drop` (counts for volume, cannot hold a set record).

Progression rules (`ProgressionRule`, set per routine exercise, falling back to
`settings.defaultProgression`): `double`, `linear`, `rpe`, `bodyweight`, `none`.

Labels and option lists to use instead of inventing your own: `MUSCLES`,
`MUSCLE_GROUPS`, `EQUIPMENT`, `SET_TYPE_LABELS`, `RECORD_LABELS`,
`PROGRESSION_LABELS`, `TRAINING_GOAL_LABELS`, `ACTIVITY_LEVEL_LABELS`,
`MEASUREMENT_SITE_INFO`, `SCAN_SOURCE_LABELS`, `BODY_SEGMENT_LABELS`,
`SCAN_METRICS`, `BIOMARKER_CATEGORY_LABELS`, `MEAL_SLOT_LABELS`,
`NUTRITION_GOAL_LABELS`, `SUPPLEMENT_TIMING_LABELS`, `CHECKIN_RATING_LABELS`,
`CARDIO_ACTIVITY_LABELS` (types); `STANDARD_LIFT_LABELS`,
`STRENGTH_LEVEL_LABELS`, `READINESS_LEVEL_LABELS`, `FFMI_CATEGORY_LABELS`,
`BIOMARKER_STATUS_LABELS` (domain).

## Hooks

`import { ... } from '@/data/hooks'`. Lists return `T[] | undefined`, single
rows `T | null | undefined` (see [Ground rules](#ground-rules)).

Settings

```ts
useSettings(): Settings          // always complete: defaults until the database has answered
useSettingsLoaded(): boolean     // false until settings were read once; gate the onboarding redirect on it
preloadSettings(): Promise<Settings>  // await before the first render so the first frame has the stored values
```

Training

```ts
useRoutines(options?: RoutineListOptions): Routine[] | undefined  // display order; options: includeArchived, includeProgram
useRoutine(id: string | undefined): Routine | null | undefined
useFolders(): Folder[] | undefined  // display order
usePrograms(options?: { includeArchived?: boolean }): Program[] | undefined  // newest first
useProgram(id: string | undefined): Program | null | undefined
useActiveProgram(): ActiveProgram | null | undefined  // null when no program is running
useNextProgramSession(): ProgramSession | null | undefined  // the next session with its week, day and routine
useWorkouts(options?: WorkoutListOptions): Workout[] | undefined  // newest first; options: from, to, limit, offset, routineId, exerciseId
useWorkout(id: string | undefined): Workout | null | undefined
useWorkoutCount(): number | undefined
useLatestWorkout(): Workout | null | undefined
useWorkoutDays(range?: DayRange): Day[] | undefined  // one entry per workout, oldest first; index only, cheap
useWorkoutsOnDay(day?: Day): Workout[] | undefined  // default today; earliest first
useExerciseHistory(exerciseId: string | undefined, options?: { limit?: number }): ExerciseHistoryEntry[] | undefined  // newest first
useLastPerformance(exerciseId: string | undefined): ExerciseHistoryEntry | null | undefined  // the logger's "previous" column
useRecords(exerciseId?: string): PersonalRecord[] | undefined  // one exercise, or every record when no id is given
useExerciseBests(exerciseId: string | undefined): ExerciseBests | undefined  // the bests in the shape liveSetRecords() takes
useRecentRecords(limit?: number): PersonalRecord[] | undefined  // newest first; default 20
```

Body and labs

```ts
useBodyEntries(range?: DayRange): BodyEntry[] | undefined  // oldest first
useLatestWeight(): number | null | undefined  // kg
useScans(range?: DayRange): BodyScan[] | undefined  // newest first
useScan(id: string | undefined): BodyScan | null | undefined
useLatestScan(): BodyScan | null | undefined
usePhotos(range?: DayRange): ProgressPhoto[] | undefined  // newest first, with image Blobs
usePhoto(id: string | undefined): ProgressPhoto | null | undefined
useAttachments(ownerType: AttachmentOwner, ownerId: string | undefined): Attachment[] | undefined  // stored originals of a scan or report
useLabReports(range?: DayRange): LabReport[] | undefined  // newest first
useLabReport(id: string | undefined): LabReportWithResults | null | undefined  // { report, results }
useBiomarkerResults(query?: BiomarkerResultsQuery): BiomarkerResult[] | undefined  // oldest first; query: markerId, reportId, from, to
useLatestBiomarkers(): Map<string, BiomarkerResult> | undefined  // latest result per marker id
```

Nutrition, check-ins, cardio, goals

```ts
useNutritionDay(day?: Day): NutritionDay | undefined  // default today: meals, totals, water, targets, supplements
useDailyIntake(range?: DayRange): DayIntake[] | undefined  // { day, totals, entries } per logged day, oldest first
useFoods(query?: string, limit?: number): Food[] | undefined  // most used first; installs the starter foods on first use; default limit 50
useRecentFoods(limit?: number): Food[] | undefined  // default 20
useFood(id: string | undefined): Food | null | undefined
useNutritionTargets(day?: Day): NutritionTargets | null | undefined  // targets in force on the day; null when never set
useTargetsHistory(): NutritionTargets[] | undefined  // newest first
useSupplements(): Supplement[] | undefined  // display order, inactive included
useDailyWater(range?: DayRange): Map<Day, number> | undefined  // ml per day
useCheckins(range?: DayRange): DailyCheckin[] | undefined  // oldest first
useCheckin(day?: Day): DailyCheckin | null | undefined  // default today
useCardioSessions(range?: DayRange): CardioSession[] | undefined  // newest first
useGoals(options?: { includeArchived?: boolean }): Goal[] | undefined  // newest first
```

Insights (stored data combined with domain logic)

```ts
useInsightsReady(): boolean  // true once the exercise library is loaded, which the next hooks need
useTrainingStreak(): { streak: WeekStreak; consistency: Consistency } | undefined  // weekly streak and 12-week consistency from settings
useMuscleRecovery(now?: number): Record<MuscleId, MuscleRecovery> | undefined  // freshness per muscle now; refreshes every minute
useReadiness(day?: Day): Readiness | null | undefined  // default today; null when there is nothing to score
useWeeklyVolume(weeks?: number): WeekVolume[] | undefined  // default 12 weeks, oldest first, empty weeks included
```

Exercise hooks (`useExercises`, `useExercise`, `useExerciseMap`,
`useExerciseSearch`, `useExerciseMeta`, `useExerciseMetaMap`,
`useLibraryReady`) are re-exported here from `@/data/library`; see
[Exercise library](#exercise-library).

Building blocks, for a query no hook covers:

```ts
useLive<T>(querier: () => Promise<T> | T, params: unknown): T | undefined  // live query; undefined until the result for these params arrives
useLiveOne<T>(querier: () => Promise<T | undefined> | T | undefined, params: unknown): T | null | undefined  // same, null when there is no row
```

The querier may only await Dexie promises (repository read functions qualify,
except `workoutsRepo.exerciseHistory` and `lastPerformance`, which load the
exercise library first). `params` must be JSON-serialisable and identify the
query.

## Repositories

`import { ... } from '@/data/repos'`. All functions are async. Input types
(`RoutineInput`, `BodyScanInput`, ...) list the required fields; ids,
timestamps and the defaults in the table are filled in.

| Input type | Required | Filled in when left out |
| --- | --- | --- |
| `CustomExerciseInput` | `name`, `equipment`, `primary` | `category` strength, `tracking` weight_reps, `secondary` and `instructions` empty |
| `RoutineInput` | `name` | `exercises` empty, `order` last in its folder |
| `ProgramInput` | `name`, `weeks` | |
| `FinishedWorkoutInput` | `name`, `startedAt`, `endedAt`, `exercises` | `id`, `source` soma, `bodyweightKg` the latest logged on or before the day |
| `BodyEntryInput` | none | `ts` now, `day` from `ts` |
| `BodyScanInput` | `source` | `ts` now, `day` from `ts` |
| `ProgressPhotoInput` | `blob` | `pose` front, `ts` now |
| `LabReportInput` | none | `day` today, `source` manual |
| `BiomarkerResultInput` | `markerId`, `value`, `unit` | `reportId` and `day` come from the report |
| `FoodInput` | `name`, `per100` | `servings` empty, `isCustom` true |
| `LogFoodInput` | `food`, `amountG`, `meal` | `day` today, `ts` now |
| `QuickAddInput` | `name`, `macros`, `meal` | `day` today, `ts` now |
| `NutritionTargetsInput` | `kcal`, `proteinG`, `carbsG`, `fatG` | `effectiveFrom` today |
| `SupplementInput` | `name` | `timing` any, `active` true, `order` last |
| `CheckinPatch` | none | |
| `CardioInput` | `activity`, `durationSec` | `startedAt` now, `day` from it |
| `GoalInput` | `kind`, `title`, `targetValue` | `startDay` today |

### `settingsRepo`

```ts
get(): Promise<Settings>  // complete; defaults fill anything not stored
update(patch: SettingsPatch): Promise<Settings>  // units, profile, restTimer and equipment merge key by key; the rest is replaced
setWeightUnit(unit: WeightUnit): Promise<Settings>  // kg or lb; an untouched default bar and plate set follows the unit
completeOnboarding(): Promise<Settings>  // sets onboardedAt
reset(): Promise<void>  // back to defaults, onboarding included
```

### `exercisesRepo`

Built-in exercises are read-only data. Custom exercises and per-exercise user
state live here.

```ts
createCustom(input: CustomExerciseInput): Promise<Exercise>  // id custom_<id>
update(id: string, patch: Partial<Omit<Exercise, 'id'>>): Promise<Exercise>  // custom: patches it; built-in: stores an edited copy under the same id
restoreBuiltIn(id: string): Promise<void>  // drops the edited copy of a built-in
remove(id: string): Promise<'deleted' | 'archived' | 'missing'>  // archived instead of deleted when workouts or routines use it
setArchived(id: string, archived: boolean): Promise<void>
listCustom(): Promise<Exercise[]>  // stored exercises, edited copies of built-ins included
getMeta(exerciseId: string): Promise<ExerciseMeta | undefined>
setFavorite(exerciseId: string, favorite: boolean): Promise<ExerciseMeta>
setHidden(exerciseId: string, hidden: boolean): Promise<ExerciseMeta>  // hide from pickers and lists
setNote(exerciseId: string, note: string): Promise<ExerciseMeta>  // personal cue; empty string clears it
setDefaults(exerciseId: string, defaults: { restSec?: number; incrementKg?: number }): Promise<ExerciseMeta>  // usual rest and weight step; undefined clears one
rebuildUsage(): Promise<void>  // recount useCount and lastUsedAt from workouts
```

### `routinesRepo`, `foldersRepo`

```ts
// routinesRepo
get(id: string): Promise<Routine | undefined>
list(options?: RoutineListOptions): Promise<Routine[]>  // by order; archived left out, program routines included by default
create(input: RoutineInput): Promise<Routine>
update(id: string, patch: Partial<Omit<Routine, 'id' | 'createdAt'>>): Promise<Routine>
put(routine: Routine): Promise<void>  // store a complete routine as is
remove(id: string): Promise<void>
duplicate(id: string): Promise<Routine>  // same folder, named "<name> copy"
move(id: string, folderId: string | null): Promise<Routine>  // null is the top level; placed last
reorder(orderedIds: readonly string[]): Promise<void>  // positions follow the list
setArchived(id: string, archived: boolean): Promise<void>
createFromWorkout(workout: Pick<Workout, 'name' | 'exercises'>, name?: string): Promise<Routine>  // "save as routine"
updateFromWorkout(routineId: string, workout: Pick<Workout, 'exercises'>): Promise<Routine>  // follow the session: exercises, order, set counts

// foldersRepo
get(id: string): Promise<Folder | undefined>
list(): Promise<Folder[]>
create(name: string): Promise<Folder>
rename(id: string, name: string): Promise<void>
setCollapsed(id: string, collapsed: boolean): Promise<void>
reorder(orderedIds: readonly string[]): Promise<void>
remove(id: string, options?: { deleteRoutines?: boolean }): Promise<void>  // routines move to the top level unless deleteRoutines
```

### `programsRepo`

```ts
get(id: string): Promise<Program | undefined>
list(options?: { includeArchived?: boolean }): Promise<Program[]>  // newest first
create(input: ProgramInput): Promise<Program>
update(id: string, patch: Partial<Omit<Program, 'id' | 'createdAt'>>): Promise<Program>
remove(id: string, options?: { keepRoutines?: boolean }): Promise<void>  // also deletes the routines made for it, and stops it if running
getActive(): Promise<ActiveProgram | undefined>
start(programId: string): Promise<ActiveProgram>  // from the first day; replaces a running program
stop(): Promise<void>  // the workouts stay
setPosition(weekIndex: number, dayIndex: number): Promise<ActiveProgram | undefined>  // jump to a week and day
advance(workoutId?: string, ts?: number): Promise<ActiveProgram | undefined>  // next session; without workoutId the day is skipped
next(): Promise<ProgramSession | undefined>  // { active, program, weekIndex, dayIndex, week, day, routine }
installTemplate(templateId: string): Promise<Program>  // creates the program and its routines from PROGRAM_TEMPLATES; not started
```

`workoutsRepo.saveFinished()` advances the running program by itself when the
saved workout was its next session, so screens call `advance()` only to skip.

### `workoutsRepo`

```ts
get(id: string): Promise<Workout | undefined>
list(options?: WorkoutListOptions): Promise<Workout[]>  // newest first
count(): Promise<number>
latest(): Promise<Workout | undefined>
days(range?: DayRange): Promise<Day[]>  // one entry per workout, oldest first
saveFinished(input: FinishedWorkoutInput): Promise<SavedWorkout>  // { workout, records }; what finish() calls. Use directly to log a past workout
update(id: string, patch: WorkoutPatch): Promise<Workout>  // name, note, effort, startedAt, endedAt, exercises, routineId, bodyweightKg, deload
remove(id: string): Promise<void>
bulkImport(workouts: readonly Workout[]): Promise<number>  // imports and restore; rebuilds records and usage afterwards
exerciseHistory(exerciseId: string, options?: { limit?: number; before?: Ts }): Promise<ExerciseHistoryEntry[]>  // newest first
lastPerformance(exerciseId: string, before?: Ts): Promise<ExerciseHistoryEntry | undefined>
```

Saving, editing and deleting keep everything derived in step: totals, record
flags on sets, the records cache and exercise usage. Saving also sets the
routine's `lastPerformedAt` and moves the running program on.

### `recordsRepo`

The records cache is maintained by `workoutsRepo`; screens only read it.

```ts
forExercise(exerciseId: string): Promise<PersonalRecord[]>
bests(exerciseId: string): Promise<ExerciseBests>
all(): Promise<PersonalRecord[]>
recent(limit?: number): Promise<PersonalRecord[]>  // newest first; default 20
rebuild(exerciseIds?: readonly string[]): Promise<{ exercises: number; workoutsUpdated: number }>  // needed only after changing settings.e1rmFormula
```

### `bodyRepo`, `scansRepo`, `photosRepo`, `attachmentsRepo`

```ts
// bodyRepo
get(id: string): Promise<BodyEntry | undefined>
list(range?: DayRange): Promise<BodyEntry[]>  // oldest first
add(input: BodyEntryInput): Promise<BodyEntry>
update(id: string, patch: BodyEntryInput): Promise<BodyEntry>
remove(id: string): Promise<void>
logWeight(weightKg: number, options?: { day?: Day; ts?: Ts }): Promise<BodyEntry>  // one weight per day: updates that day's, else adds
logMeasurements(measurementsCm: Measurements, options?: { day?: Day; ts?: Ts }): Promise<BodyEntry>  // merged into that day's; undefined removes a site
clearWeight(id: string): Promise<void>  // the entry goes too if nothing else is on it
latest(): Promise<BodyEntry | undefined>
latestWeight(onOrBefore?: Day): Promise<number | undefined>  // kg

// scansRepo
get(id: string): Promise<BodyScan | undefined>
list(range?: DayRange): Promise<BodyScan[]>  // newest first
latest(): Promise<BodyScan | undefined>
add(input: BodyScanInput): Promise<BodyScan>
update(id: string, patch: Partial<Omit<BodyScan, 'id' | 'createdAt'>>): Promise<BodyScan>
remove(id: string): Promise<void>  // and its stored original report

// photosRepo
get(id: string): Promise<ProgressPhoto | undefined>
list(range?: DayRange): Promise<ProgressPhoto[]>  // newest first, with Blobs
listMeta(range?: DayRange): Promise<ProgressPhotoMeta[]>  // without Blobs, for counts and timelines
add(input: ProgressPhotoInput): Promise<ProgressPhoto>
update(id: string, patch: Partial<Omit<ProgressPhoto, 'id' | 'blob' | 'createdAt'>>): Promise<void>
remove(id: string): Promise<void>

// attachmentsRepo
get(id: string): Promise<Attachment | undefined>
forOwner(ownerType: AttachmentOwner, ownerId: string): Promise<Attachment[]>
add(ownerType: AttachmentOwner, ownerId: string, file: Blob, details?: { name?: string; mime?: string }): Promise<Attachment>
remove(id: string): Promise<void>
```

An attachment belongs to its owner: `attachmentsRepo.add('scan', scan.id, file)`
keeps the original PDF, `useAttachments('scan', scan.id)` finds it again, and
deleting the scan deletes it. `attachmentId` on a scan or lab report is
optional, for marking which attachment is the report itself.

### `labsRepo`

```ts
getReport(id: string): Promise<LabReport | undefined>
getReportWithResults(id: string): Promise<LabReportWithResults | undefined>
listReports(range?: DayRange): Promise<LabReport[]>  // newest first
createReport(input: LabReportInput, results?: readonly BiomarkerResultInput[]): Promise<LabReportWithResults>  // report and results in one step
updateReport(id: string, patch: LabReportInput): Promise<LabReport>  // a changed day is copied to its results
removeReport(id: string): Promise<void>  // with its results and stored original
addResult(reportId: string, input: BiomarkerResultInput): Promise<BiomarkerResult>
updateResult(id: string, patch: Partial<Omit<BiomarkerResult, 'id' | 'reportId' | 'day'>>): Promise<void>
removeResult(id: string): Promise<void>
resultsForReport(reportId: string): Promise<BiomarkerResult[]>
resultsForMarker(markerId: string): Promise<BiomarkerResult[]>  // oldest first
results(range?: DayRange): Promise<BiomarkerResult[]>  // oldest first
latest(): Promise<Map<string, BiomarkerResult>>  // latest result per marker id
```

Values must already be in the marker's canonical unit: convert with
`toCanonicalUnit()` and keep the printed value in `rawValue` and `rawUnit`.

### `foodsRepo`, `nutritionRepo`

```ts
// foodsRepo
get(id: string): Promise<Food | undefined>
list(options?: { includeArchived?: boolean }): Promise<Food[]>  // A-Z
search(query: string, limit?: number): Promise<Food[]>  // every word must match the name or brand; most used first; default limit 50
byBarcode(barcode: string): Promise<Food | undefined>
recent(limit?: number): Promise<Food[]>  // default 20
create(input: FoodInput): Promise<Food>
update(id: string, patch: Partial<Omit<Food, 'id' | 'createdAt'>>): Promise<Food>  // logged meals keep their values
remove(id: string): Promise<void>  // logged meals are kept
setFavorite(id: string, favorite: boolean): Promise<void>
ensureStarter(): Promise<void>  // copies the starter foods in once; useFoods() calls it

// nutritionRepo
logFood(input: LogFoodInput): Promise<MealEntry>  // stores a snapshot of the macros for the amount
quickAdd(input: QuickAddInput): Promise<MealEntry>  // energy and macros without a food
updateEntry(id: string, patch: Partial<Omit<MealEntry, 'id' | 'createdAt'>>): Promise<MealEntry>  // changing amountG rescales the macros
removeEntry(id: string): Promise<void>
copyEntries(fromDay: Day, toDay_: Day, meal?: MealSlot): Promise<MealEntry[]>  // one meal or the whole day to another day
entriesForDay(day: Day): Promise<MealEntry[]>
dailyIntake(range?: DayRange): Promise<DayIntake[]>  // oldest first; days with nothing logged are absent
day(day: Day): Promise<NutritionDay>
targetsFor(day?: Day): Promise<NutritionTargets | undefined>  // default today
targetsHistory(): Promise<NutritionTargets[]>  // newest first
setTargets(input: NutritionTargetsInput): Promise<NutritionTargets>  // from effectiveFrom on; same day replaces
removeTargets(id: string): Promise<void>
addWater(amountMl: number, options?: { day?: Day; ts?: Ts }): Promise<WaterEntry>
removeWater(id: string): Promise<void>
undoLastWater(day?: Day): Promise<WaterEntry | undefined>  // removes and returns the day's latest entry
dailyWater(range?: DayRange): Promise<Map<Day, number>>  // ml per day
supplements(): Promise<Supplement[]>
createSupplement(input: SupplementInput): Promise<Supplement>
updateSupplement(id: string, patch: Partial<Omit<Supplement, 'id' | 'createdAt'>>): Promise<Supplement>
removeSupplement(id: string): Promise<void>  // with its log
setSupplementTaken(supplementId: string, taken: boolean, day?: Day): Promise<boolean>  // returns whether it is now taken
supplementLogs(range?: DayRange): Promise<SupplementLog[]>
```

### `checkinsRepo`, `cardioRepo`, `goalsRepo`

```ts
// checkinsRepo
get(day: Day): Promise<DailyCheckin | undefined>
list(range?: DayRange): Promise<DailyCheckin[]>  // oldest first
save(patch: CheckinPatch, day?: Day): Promise<DailyCheckin>  // create or merge; default today; undefined clears a field
remove(day: Day): Promise<void>

// cardioRepo
get(id: string): Promise<CardioSession | undefined>
list(range?: DayRange): Promise<CardioSession[]>  // newest first
add(input: CardioInput): Promise<CardioSession>
update(id: string, patch: Partial<Omit<CardioSession, 'id' | 'createdAt'>>): Promise<CardioSession>
remove(id: string): Promise<void>

// goalsRepo
get(id: string): Promise<Goal | undefined>
list(options?: { includeArchived?: boolean }): Promise<Goal[]>  // newest first
create(input: GoalInput): Promise<Goal>
update(id: string, patch: Partial<Omit<Goal, 'id' | 'createdAt'>>): Promise<Goal>
setAchieved(id: string, achieved: boolean): Promise<void>
remove(id: string): Promise<void>
```

### `metaRepo`

Bookkeeping values that are not user data and not part of backups.

```ts
get<T>(key: string): Promise<T | undefined>
set(key: string, value: unknown): Promise<void>
remove(key: string): Promise<void>
```

`META_KEYS`: `starterFoods`, `demoSeededAt`, `lastBackupAt`, `lastImportAt`.

### Other pieces of `@/data`

```ts
// @/data/db (also @/data/id)
newId(): string  // 16 lowercase letters and digits
newCustomExerciseId(): string  // custom_<id>
isCustomExerciseId(id: string): boolean

// @/data/builders: objects with sensible defaults, not yet stored
buildSetTemplate(overrides?: Partial<Omit<SetTemplate, 'id'>>): SetTemplate  // a planned working set
defaultSetTargets(exercise: Pick<Exercise, 'tracking' | 'mechanics'>): Pick<SetTemplate, 'repsMin' | 'repsMax' | 'durationSec' | 'distanceM'>
buildRoutineExercise(exercise: Pick<Exercise, 'id' | 'tracking' | 'mechanics'>, options?: BuildRoutineExerciseOptions): RoutineExercise  // 3 x 6-10 compound, 3 x 10-15 isolation, 3 x 45 s hold
buildWorkoutSet(overrides?: Partial<Omit<WorkoutSet, 'id'>>): WorkoutSet  // a logged set, not yet done
templatesFromSets(sets: readonly WorkoutSet[]): SetTemplate[]  // planned sets that reproduce what was done
routineExercisesFromWorkout(exercises: readonly WorkoutExercise[]): RoutineExercise[]
routineFromWorkout(workout: Pick<Workout, 'name' | 'exercises'>, overrides?: Partial<Routine>, now?: number): Routine

// @/data/defaults
defaultSettings(now?: number): Settings  // metric, Monday weeks
completeSettings(stored: Partial<Settings> | undefined): Settings  // fill what is missing from the defaults
defaultEquipment(unit?: WeightUnit): EquipmentPrefs  // a typical gym's bars and plates for kg or lb, stored in kg
isDefaultEquipment(equipment: EquipmentPrefs, unit: WeightUnit): boolean

// @/data/events
onDataReset(listener: Listener): () => void  // called after all data is cleared or replaced; returns unsubscribe
emitDataReset(): void
```

`BuildRoutineExerciseOptions`: `sets`, `repsMin`, `repsMax`, `warmups`,
`restSec`, `supersetId`, `note`. Also exported: `DEFAULT_SETTINGS`, `db`,
`DATA_TABLES`, `CUSTOM_EXERCISE_PREFIX` (`custom_`).

## Exercise library

`import { ... } from '@/data/library'`. About 600 built-in exercises load
lazily from `exercises.json` (a staple list of 44 stands in if the file is
missing), merged with the user's custom exercises. How the file is generated:
`library/README.md`.

Hooks

```ts
useExercises(filters?: ExerciseFilters): Exercise[] | undefined  // most used first, then most popular, then A-Z
useExercise(id: string | undefined): Exercise | undefined  // undefined while loading and for an unknown id
useExerciseMap(): ReadonlyMap<string, Exercise>  // every exercise by id, archived included; empty while loading
useExerciseSearch(query: string, filters?: ExerciseFilters): Exercise[] | undefined  // memoised; empty text lists everything passing the filters
useExerciseMeta(id: string | undefined): ExerciseMeta | undefined  // favourite, hidden, note, usage
useExerciseMetaMap(): ReadonlyMap<string, ExerciseMeta>
useLibraryReady(): boolean
useLibrary(): LibrarySnapshot  // { ready, version, all, byId, meta, source }
```

Outside React

```ts
ensureLibrary(): Promise<void>  // load if needed; after it the synchronous functions below work
loadExercises(): Promise<readonly Exercise[]>
getExercise(id: string): Promise<Exercise | undefined>  // loads the library first
peekExercise(id: string): Exercise | undefined  // from memory; undefined before the library has loaded
peekExerciseMap(): ReadonlyMap<string, Exercise>
exerciseName(id: string): string  // the name, or "Unknown exercise"
searchExercises(query: string, filters?: ExerciseFilters): Exercise[]  // synchronous; [] before the library has loaded
matchExerciseByName(name: string): Exercise | undefined  // "Bench Press (Barbell)", "BB Bench Press" and the like
getLibrarySnapshot(): LibrarySnapshot
subscribeLibrary(listener: () => void): () => void
```

`ExerciseFilters`: `muscles`, `groups` (matched against primary muscles;
`includeSecondary` widens it), `equipment`, `categories`, `tracking`,
`customOnly`, `favoritesOnly`, `ids`, `includeArchived`, `includeHidden`,
`limit`. Archived and hidden exercises are left out unless asked for.

Search matches prefixes as you type, tolerates small typos, ignores plurals
and word order, and treats muscle and equipment words as filters
("cable chest"). It takes well under a millisecond per query on the full
library.

Pure pieces, for tests and tools

```ts
matchesFilters(exercise: Exercise, filters?: ExerciseFilters, usage?: ExerciseUsage): boolean
filterExercises(exercises: readonly Exercise[], filters?: ExerciseFilters, usage?: ExerciseUsage): Exercise[]
createExerciseSearch(exercises: readonly Exercise[], usage?: ExerciseUsage): ExerciseSearch  // { search(query, filters), size }
compareByUsage(usage?: ExerciseUsage): (a: Exercise, b: Exercise) => number
compareByName(a: Exercise, b: Exercise): number
createNameMatcher(exercises: readonly Exercise[]): NameMatcher  // { match(name) }
nameTokens(name: string): string[]  // lower-case, singular, abbreviations expanded
sortedNameKey(name: string): string  // word-order-independent key
squashedNameKey(name: string): string  // spacing-independent key
```

Also exported: `UNKNOWN_EXERCISE_NAME`.

Program templates, `@/data/library/programs`

```ts
getProgramTemplate(id: string): ProgramTemplate | undefined
buildProgramFromTemplate(template: ProgramTemplate, library: ReadonlyMap<string, Exercise>, makeId: () => string, now: number): BuiltProgram  // pure; installTemplate() uses it
```

`PROGRAM_TEMPLATES`: `upper-lower-4`, `full-body-3`, `push-pull-legs-6`,
`strength-5x5`. Each has `name`, `description`, `level`, `goal`,
`daysPerWeek`, `weeks`, `routines`, `schedule` and `deloadEvery`. Install one
with `programsRepo.installTemplate(id)`, then `programsRepo.start(program.id)`.

Biomarker catalogue, `@/data/biomarkers`

```ts
getBiomarker(id: string): BiomarkerDef | undefined  // undefined for custom markers
findBiomarker(name: string): BiomarkerDef | undefined  // by a name as printed on a report: "fP-Kol-LDL", "LDL-C"
biomarkersByCategory(): { category: BiomarkerCategory; markers: BiomarkerDef[] }[]  // display order, every category present
customMarkerId(name: string): string  // custom:<slug>, for a marker the catalogue does not know
isCustomMarkerId(id: string): boolean
```

`BIOMARKERS` is the catalogue itself: 81 markers in 12 categories, canonical
units SI, with US conventional units in `altUnits` and Finnish lab codes among
the aliases. `CUSTOM_MARKER_PREFIX` is `custom:`.

Starter foods, `@/data/library/foods`: `starterFoods(now?: number): Food[]`
(71 common foods; their ids start with `STARTER_FOOD_PREFIX`, `food-`).
`useFoods()` installs them.

## Active workout

`import { ... } from '@/state'`. One store, `useActiveWorkout`, holds the
session being logged. It is saved to localStorage (`soma.active-workout`) on
every change and survives reloads and the tab being killed.

State

```ts
workout: ActiveWorkout | null  // id, name, startedAt, routineId?, program?, deload?, note?, exercises, prefs
rest: RestTimer | null  // startedAt, endsAt, totalSec, exerciseId?, setId?; stays (expired) until skipped or replaced
minimised: boolean  // the logger is collapsed to the mini-bar
```

`ActiveExercise`: `id` (the entry id that actions take), `exerciseId`,
`tracking`, `sets`, `note?`, `supersetId?`, `restSec?`, `suggestion?`.
`ActiveSet` is a `WorkoutSet` plus `target?` (`weightKg`, `reps`, `repsMin`,
`repsMax`, `rpe`, `durationSec`, `distanceM`) and `restSec?`. Its `prs` flags
are kept up to date as sets are completed.

Actions: call them on `useActiveWorkout.getState()`. In every action below,
`exerciseId` and `id` mean the entry id, `ActiveExercise.id`.

```ts
// lifecycle. A start action resolves false when a workout is already running (pass { replace: true } to discard it)
// or when there is nothing to start from (no such routine or workout, no running program)
startEmpty(options?: StartOptions): Promise<boolean>
startFromRoutine(routineId: string, options?: StartOptions): Promise<boolean>  // targets from the progression engine
startProgramSession(options?: StartOptions): Promise<boolean>  // next session of the running program, with the week's intensity and set changes
repeatWorkout(workoutId: string, options?: StartOptions): Promise<boolean>  // what was done then becomes the targets
finish(options?: FinishOptions): Promise<FinishResult>  // save, detect records, clear the store
discard(): void  // nothing is saved
minimise(): void
resume(): void

// workout fields
setName(name: string): void
setNote(note: string): void

// exercises
addExercises(exercises: readonly Exercise[]): Promise<string[]>  // targets from each exercise's last session, rest from its ExerciseMeta.restSec; resolves to the new entry ids
removeExercise(id: string): void
moveExercise(fromIndex: number, toIndex: number): void  // for drag and drop
replaceExercise(id: string, exercise: Exercise): Promise<void>  // keeps position, set count and superset; the rest becomes the new exercise's ExerciseMeta.restSec when it has one
setExerciseNote(id: string, note: string): void
setExerciseRest(id: string, restSec: number | undefined): void  // undefined returns to the default

// supersets
createSuperset(ids: readonly string[]): void  // two or more entries
removeFromSuperset(id: string): void  // a superset left with one entry is dissolved

// sets
addSet(exerciseId: string, init?: Partial<Omit<ActiveSet, 'id'>>): string | undefined  // copies the previous set's type and numbers as targets; returns the set id
removeSet(exerciseId: string, setId: string): void
updateSet(exerciseId: string, setId: string, patch: Partial<Omit<ActiveSet, 'id'>>): void  // undefined clears a field
completeSet(exerciseId: string, setId: string, options?: { rest?: boolean }): void  // fills blanks from the target, starts the rest timer
uncompleteSet(exerciseId: string, setId: string): void  // cancels the rest timer if this set started it
toggleSet(exerciseId: string, setId: string): void

// rest timer
startRest(seconds: number, origin?: { exerciseId: string; setId: string }): void
addRest(seconds: number): void  // negative subtracts; never ends before now
subtractRest(seconds: number): void
skipRest(): void
```

- `StartOptions`: `name`, `replace`. `FinishOptions`: `name`, `endedAt`,
  `keepUnfinishedSets`.
- `FinishResult` is `{ ok: true, workoutId, workout, records }` or
  `{ ok: false, reason }` with `reason` `no_active_workout`,
  `no_completed_sets` or `busy`. If the database write fails the promise
  rejects and the workout stays in the store.
- After completing a set the rest timer starts on its own, except when rest is
  switched off in settings, `rest: false` was passed, a drop set follows, a
  superset partner is still to do in that round, or it was the last set.
  Its length is the set's `restSec`, else the entry's, else the settings
  default (warm-ups use `restTimer.warmupSec`). The rest settings and the
  e1RM formula are read when the workout starts (`workout.prefs`).

Hooks: stable values, safe to use directly

```ts
useIsWorkoutActive(): boolean  // for the mini-bar and "start" buttons
useElapsedSec(): number  // ticks once a second while a workout is active
useWorkoutTotals(): ActiveTotals  // { exercises, sets, plannedSets, reps, volumeKg, prs, completion }
useNextSet(): NextSet | null  // { exerciseId, exerciseIndex, setId, setIndex }, going round by round through supersets
useSupersets(): string[][]  // entry ids per superset, in workout order; the same array until the grouping changes
useActiveExercise(id: string | undefined): ActiveExercise | undefined
useRestTimer(): RestTimerView  // { active, finished, remainingSec, totalSec, progress, timer }; updates 4 times a second while running
```

Selectors: pure functions of the state, for use outside React and in tests

```ts
selectIsActive(state: Pick<ActiveWorkoutState, 'workout'>): boolean
selectElapsedSec(state: Pick<ActiveWorkoutState, 'workout'>, now?: Ts): number
selectTotals(state: Pick<ActiveWorkoutState, 'workout'>): ActiveTotals
selectNextSet(state: Pick<ActiveWorkoutState, 'workout'>): NextSet | null
selectRestRemainingSec(state: Pick<ActiveWorkoutState, 'rest'>, now?: Ts): number  // rounded up; 0 when over
selectRestProgress(state: Pick<ActiveWorkoutState, 'rest'>, now?: Ts): number  // 0-1
selectExercise(state: Pick<ActiveWorkoutState, 'workout'>, id: string): ActiveExercise | undefined
selectSupersets(state: Pick<ActiveWorkoutState, 'workout'>): string[][]  // entry ids per superset, in workout order
```

`selectTotals`, `selectNextSet` and `selectSupersets` build a new object on
every call. Passed straight to `useActiveWorkout(...)` they make React loop,
so use the hooks above. For a selector of your own that returns a new flat
object or array, wrap it in `useShallow` from `zustand/react/shallow`; a
nested result (like the superset groups) is not stable even then.

Also in `@/state`

```ts
useUiPref<T>(key: string, initial: T): [T, (value: T) => void]  // a persisted UI preference, used like useState; prefix keys with the feature name
useNow(intervalMs?: number, enabled?: boolean, until?: number): number  // the current time, re-rendering every interval while enabled
```

Also exported: `useUiStore`, `ACTIVE_WORKOUT_STORAGE_KEY`, `UI_STORAGE_KEY`.

## Domain

Import from `@/domain` or from the module. Everything is pure and unit
tested.

### `@/domain/units`

```ts
toDisplayWeight(kg: number, unit: WeightUnit): number  // stored kg to the display unit
fromDisplayWeight(value: number, unit: WeightUnit): number  // a typed weight to stored kg
toDisplayLength(cm: number, unit: LengthUnit): number
fromDisplayLength(value: number, unit: LengthUnit): number
toDisplayDistance(m: number, unit: DistanceUnit): number  // metres to km or miles
fromDisplayDistance(value: number, unit: DistanceUnit): number
toDisplayEnergy(kcal: number, unit: EnergyUnit): number
fromDisplayEnergy(value: number, unit: EnergyUnit): number
toDisplayVolume(ml: number, unit: VolumeUnit): number
fromDisplayVolume(value: number, unit: VolumeUnit): number
kgToLb(kg: number): number
lbToKg(lb: number): number
cmToIn(cm: number): number
inToCm(inches: number): number
mToKm(m: number): number
kmToM(km: number): number
mToMi(m: number): number
miToM(mi: number): number
kcalToKj(kcal: number): number
kjToKcal(kj: number): number
mlToFlOz(ml: number): number
flOzToMl(flOz: number): number
cmToFeetInches(cm: number): { feet: number; inches: number }
feetInchesToCm(feet: number, inches: number): number
round(value: number, decimals?: number): number  // half away from zero, without binary noise
roundToStep(value: number, step: number, mode?: 'nearest' | 'down' | 'up'): number  // roundToStep(81.3, 2.5) is 82.5
roundWeightForUnit(kg: number, unit: WeightUnit, stepInUnit: number): number  // snap to a step in the display unit; result in kg
describeWeight(kg: number, unit?: WeightUnit): string  // "81.25 kg" for explanations built in the domain; screens use @/ui/format
clamp(value: number, min: number, max: number): number
```

Constants: `KG_PER_LB`, `CM_PER_IN`, `M_PER_KM`, `M_PER_MI`, `KJ_PER_KCAL`,
`ML_PER_FL_OZ`.

### `@/domain/dates`

```ts
toDay(at?: Ts | Date): Day  // local day of an instant; today when omitted
today(now?: Ts): Day
isDay(value: unknown): value is Day  // a well-formed day that names a real date
dayToDate(day: Day): Date  // local midnight
dayStart(day: Day): Ts
dayEnd(day: Day): Ts  // the day's last millisecond
dayAt(day: Day, hours: number, minutes?: number, seconds?: number): Ts  // an instant on a day at a local clock time
addDays(day: Day, n: number): Day
diffDays(from: Day, to: Day): number  // whole calendar days; negative when to is earlier
weekday(day: Day): number  // 0 Sunday to 6 Saturday
startOfWeek(day: Day, weekStartsOn?: 0 | 1): Day
endOfWeek(day: Day, weekStartsOn?: 0 | 1): Day
startOfMonth(day: Day): Day
endOfMonth(day: Day): Day
monthKey(day: Day): string  // YYYY-MM
addMonths(day: Day, n: number): Day  // clamped to the end of a shorter month
eachDay(from: Day, to: Day): Day[]  // inclusive
lastDays(n: number, end?: Day): Day[]  // the n days ending on end, oldest first
lastWeeks(n: number, end?: Day, weekStartsOn?: 0 | 1): Day[]  // first days of the n weeks ending with end's week
rangeLastDays(n: number, end?: Day): Required<DayRange>  // a range covering the n days ending on end
isInRange(day: Day, range: DayRange): boolean
ageFromBirthYear(birthYear: number, now?: Ts): number
secondsBetween(from: Ts, to: Ts): number  // never negative
splitDuration(totalSec: number): { hours: number; minutes: number; seconds: number }
durationParts(totalSec: number, smallest?: 'min' | 's'): DurationPart[]  // { value, unit } with unit h, min or s: the numbers a duration is written with
describeDuration(totalSec: number, smallest?: 'min' | 's'): string  // "38 h 12 min", "46 min"; with 's', "1 min 15 s"
```

`describeDuration()` is how a length of time is written out: hours and minutes,
never decimal hours, and a zero part after a larger one is dropped (`5 h`).
The default is for the time a workout took and for totals (whole minutes; under
a minute counts as one). `'s'` is for one set or hold and keeps the seconds
until the hour. Use `durationParts()` where the numbers and their units are
set in different type.

Constants: `MS_PER_SECOND`, `MS_PER_MINUTE`, `MS_PER_HOUR`, `MS_PER_DAY`. Day
arithmetic works on calendar fields, so it is right across daylight-saving
changes.

### `@/domain/e1rm`

```ts
estimate1RM(weightKg: number, reps: number, options?: E1rmOptions): number  // options: formula (epley default, brzycki), rpe
epley1RM(weightKg: number, reps: number): number
brzycki1RM(weightKg: number, reps: number): number
rpeToRir(rpe: number): number  // reps in reserve: RPE 8 leaves 2
rpePercent(reps: number, rpe?: number): number  // share of 1RM (0-1) that reps at an RPE represent
percentOf1RM(reps: number, formula?: E1rmFormula): number  // share of 1RM for an all-out set
weightForReps(oneRmKg: number, reps: number, options?: E1rmOptions): number  // predicted weight for reps, optionally at an RPE
repMaxTable(oneRmKg: number, options?: { formula?: E1rmFormula; maxReps?: number }): RepMaxRow[]  // { reps, weightKg, percent } for 1 to 12 reps
bestE1RM(sets: readonly LiftedSet[], options?: { formula?: E1rmFormula; useRpe?: boolean }): BestE1rm | undefined  // { e1rmKg, weightKg, reps, index }
achievedRepMaxes(sets: readonly LiftedSet[], maxReps?: number): Map<number, number>  // heaviest weight actually lifted for at least n reps
```

`E1RM_MAX_REPS` is 12: sets with more reps are not used for e1RM records or
charts.

### `@/domain/volume`

A working set is done and not a warm-up. Volume is external load x reps. Per
muscle, a working set counts 1 for each primary muscle and 0.5 for each
secondary. `ExerciseIndex` is a `Map` of exercises by id (`useExerciseMap()`)
or a function.

```ts
isWorkingSet(set: Pick<WorkoutSet, 'type' | 'done'>): boolean
setVolumeKg(set: SetLike, tracking?: TrackingType): number  // 0 for warm-ups, unfinished sets and unloaded tracking types
effectiveLoadKg(set: Pick<WorkoutSet, 'weightKg'>, tracking: TrackingType, bodyweightKg?: number): number  // load moved, counting body weight where the exercise uses it
exerciseVolume(sets: readonly WorkoutSet[], tracking?: TrackingType): ExerciseVolume  // { sets, reps, volumeKg, topWeightKg, bestE1rmKg }
summarizeWorkout(exercises: readonly WorkoutExercise[], index?: ExerciseIndex): WorkoutTotals  // the totals stored on a workout
tonnageKg(workouts: readonly Pick<Workout, 'totals'>[]): number
muscleSets(workouts: readonly Pick<Workout, 'exercises'>[], index: ExerciseIndex): MuscleSets  // working sets per muscle
groupSets(sets: MuscleSets): GroupSets  // collapsed into the six muscle groups
groupBalance(sets: MuscleSets): GroupBalance[]  // { group, sets, share } per group
splitBalance(sets: MuscleSets): SplitBalance  // { push, pull, legs, core, pushPullRatio }
volumeStatus(weeklySets: number): VolumeStatus  // none, low, in_range or high against WEEKLY_SET_TARGET
weeklyVolume(workouts: readonly Pick<Workout, 'day' | 'exercises' | 'totals' | 'durationSec'>[], index: ExerciseIndex, options?: WeeklyVolumeOptions): WeekVolume[]  // one row per week, oldest first, no gaps
averageWeeklyMuscleSets(weeks: readonly WeekVolume[]): MuscleSets
dailyLoad(workouts: readonly Pick<Workout, 'day' | 'totals'>[]): Map<Day, number>  // working sets per day: the load unit for readiness and deloads
lookupExercise(index: ExerciseIndex | undefined, id: string): Exercise | undefined
emptyMuscleSets(): MuscleSets
emptyGroupSets(): GroupSets
addMuscleSets(target: MuscleSets, exercise: Pick<Exercise, 'primary' | 'secondary'>, workingSets: number): void
```

`WeekVolume`: `weekStart`, `workouts`, `sets`, `reps`, `tonnageKg`,
`durationSec`, `muscleSets`, `groupSets`. `WeeklyVolumeOptions`:
`weekStartsOn`, `weeks`, `end`. Constants: `WEEKLY_SET_TARGET` (10 to 20 hard
sets per muscle per week, a rule of thumb for reference bands),
`PRIMARY_SET_WEIGHT`, `SECONDARY_SET_WEIGHT`, `MUSCLE_SPLIT`.

### `@/domain/records`

Record kinds: `weight`, `e1rm`, `volume` (one set), `reps` (at a weight),
`session_volume`, `duration`, `distance`. The repository runs these for you;
screens mostly need `liveSetRecords`.

```ts
detectSessionRecords(prior: ExerciseBests, session: RecordSession, options?: RecordOptions): SessionRecords  // one exercise in one workout against its bests
replayRecords(sessions: readonly RecordSession[], options?: RecordOptions): { bests: ExerciseBests; sessions: SessionRecords[] }  // a whole history, oldest first
liveSetRecords(prior: ExerciseBests, tracking: TrackingType, setsSoFar: readonly WorkoutSet[], setId: string, options?: RecordOptions): SetRecordType[]  // what a set would hold if the workout ended now
bestsToRecords(exerciseId: string, bests: ExerciseBests): PersonalRecord[]
recordsToBests(rows: readonly PersonalRecord[]): ExerciseBests
recordId(exerciseId: string, type: RecordType, weightKg?: number): string
weightKey(weightKg: number | undefined): string  // kg to two decimals, the key of repsAtWeight
emptyBests(): ExerciseBests
```

`SessionRecords`: `setRecords` (flags by set id), `sessionVolumeRecord`,
`events` (`type`, `value`, `previous`, `setId`, `weightKg`, `reps`), `bests`.
`RecordOptions`: `formula`, `countFirst`.

### `@/domain/streaks`

Pass the days something happened on (`useWorkoutDays()`); duplicates count
once.

```ts
weekStreak(days: Iterable<Day>, options?: StreakOptions): WeekStreak  // weeks in a row with at least target training days
dayStreak(days: Iterable<Day>, today?: Day): DayStreak  // for daily habits: { current, longest, todayDone }
consistency(days: Iterable<Day>, options?: StreakOptions & { weeks?: number }): Consistency  // last 12 weeks by default
countByDay(days: Iterable<Day>): Map<Day, number>  // for calendars and heat maps
```

`StreakOptions`: `target` (default 3), `weekStartsOn`, `today`. `WeekStreak`:
`current`, `longest`, `thisWeek`, `target`, `thisWeekMet`; a week still in
progress does not break the streak. `Consistency`: `weeks` (`weekStart`,
`count`, `met`), `score` (0-1), `averagePerWeek`, `totalDays`, `target`.

### `@/domain/progression`

```ts
suggestNextSession(input: ProgressionInput): ProgressionSuggestion  // next session's sets for one exercise, with reasons
defaultIncrementKg(equipment: EquipmentId, unit?: WeightUnit): number  // smallest sensible step: 2.5 kg or 5 lb for a barbell, ...
resolveIncrementKg(equipment: EquipmentId, overrides: Partial<Record<EquipmentId, number>> | undefined, unit?: WeightUnit): number  // the user's step if set, else the default
```

`ProgressionInput`: `templates` (the routine's planned sets), `rule`,
`history` (newest first; `toPastSessions()` builds it), `tracking`,
`incrementKg`, `barKg`, `formatWeight`, `intensity`, `setDelta`.
`ProgressionSuggestion`: `sets` (`type`, `weightKg`, `reps`, `repsMin`,
`repsMax`, `rpe`, `durationSec`, `distanceM`), `action` (`start`,
`add_weight`, `add_reps`, `add_set`, `add_time`, `repeat`, `reduce`,
`deload`), `reasons`, `wouldChange`, `rule`. `DEFAULT_PROGRESSION` is double
progression.

The tracking type overrides the rule where it must: timed exercises progress
in seconds, unloaded ones in reps, assisted ones by removing assistance.
Sessions marked `deload` are skipped.

### `@/domain/plateau`

```ts
detectPlateau(points: readonly PerformancePoint[], options?: PlateauOptions): PlateauResult  // points oldest first; needs window + 2 sessions
hardWeeksInARow(weeklySets: readonly number[]): number  // consecutive weeks at 60% or more of the typical week
deloadAdvice(input: DeloadInput): DeloadAdvice  // from hard weeks in a row, stalled lifts and recent readiness
```

`PlateauResult`: `status` (`insufficient_data`, `progressing`, `plateau`,
`regressing`), `best`, `bestTs`, `sessionsSinceBest`, `daysSinceBest`,
`change`, `summary`. `PlateauOptions`: `window` (4), `minGain`, `regression`,
`now`. `DeloadInput`: `weeklySets` (complete weeks only, oldest first),
`lifts`, `recentReadiness`. `DeloadAdvice`: `level` (`none`, `consider`,
`recommended`), `recommend`, `hardWeeks`, `reasons`, `suggestion`.

### `@/domain/warmup`

```ts
generateWarmupSets(workWeightKg: number, options?: WarmupOptions): WarmupSet[]  // lightest first: generateWarmupSets(100) is 30x10, 50x5, 70x3, 85x2
```

`WarmupOptions`: `barKg` (20; use 0 for dumbbells and machines),
`incrementKg` (2.5), `count`. `WarmupSet`: `weightKg`, `reps`, `percent`.

### `@/domain/plates`

```ts
calculatePlates({ targetKg, barKg, plates }: PlateInput): PlateResult  // closest loading without going over; exact search, not greedy
loadableWeights(barKg: number, plates: readonly PlateDef[], maxKg?: number): number[]  // every loadable weight, ascending
defaultPlates(unit?: WeightUnit): PlateDef[]  // a typical gym set for kg or lb, stored in kg
defaultBars(unit?: WeightUnit): BarDef[]
```

`PlateResult`: `perSide` (`weightKg`, `count`, heaviest first), `totalKg`,
`remainderKg`, `exact`, `belowBar`. Take the bar and plates from
`settings.equipment`.

### `@/domain/standards`

Estimates. Show `STRENGTH_STANDARDS_NOTE` next to them.

```ts
strengthThresholds(lift: StandardLift, sex: Sex, bodyweightKg: number): StrengthThresholds  // 1RM in kg needed for each level
rateStrength({ lift, sex, bodyweightKg, oneRmKg }: StrengthInput): StrengthRating
overallStrength(ratings: readonly StrengthRating[]): { score: number; level: StrengthLevel } | undefined
standardLiftFor(exercise: Pick<Exercise, 'name'> & Partial<Pick<Exercise, 'aliases' | 'equipment'>>): StandardLift | undefined  // which standard applies; plain barbell versions only
```

`StandardLift`: `squat`, `bench`, `deadlift`, `ohp`, `row`. `StrengthLevel`:
`untrained`, `beginner`, `novice`, `intermediate`, `advanced`, `elite`.
`StrengthRating`: `lift`, `level`, `score` (0-100), `oneRmKg`, `ratio`,
`thresholdsKg`, `next` (`level`, `oneRmKg`, `gapKg`), `isEstimate`. Constants:
`STANDARD_LIFTS`, `STRENGTH_LEVELS`.

### `@/domain/recovery`

```ts
muscleRecovery(workouts: readonly Pick<Workout, 'exercises' | 'startedAt' | 'endedAt'>[], index: ExerciseIndex, options?: RecoveryOptions): Record<MuscleId, MuscleRecovery>
groupRecovery(recovery: Record<MuscleId, MuscleRecovery>): GroupRecovery[]  // { group, freshness, limiting, status }
overallFreshness(recovery: Record<MuscleId, MuscleRecovery>): number  // mean across muscles, 0-1
setEffort(set: Pick<WorkoutSet, 'type' | 'done' | 'rpe'>): number  // how much a set counts
recoveryStatus(freshness: number): RecoveryStatus  // fresh from 0.8, recovering from 0.5, else fatigued
```

`MuscleRecovery`: `muscle`, `freshness` (0 just trained hard, 1 fresh),
`fatigue`, `lastTrainedAt`, `hoursSinceTrained`, `hoursToFresh`, `status`.
`RecoveryOptions`: `now`, `capacity`. Constants: `RECOVERY_HALF_LIFE_HOURS`
(18 to 34 hours by muscle), `RECOVERY_CAPACITY` (8 set-equivalents),
`FRESH_THRESHOLD` (0.8). A planning aid, not a measurement.

### `@/domain/readiness`

```ts
computeReadiness(input: ReadinessInput): Readiness | undefined  // undefined when there is nothing to go on
sleepDurationScore(hours: number): number  // 0-100: 8 h is 100, 6 h 60, 4 h 10
loadRatioScore(ratio: number): number  // 0-100 for last week's load against the usual week
```

`ReadinessInput`: `day`, `checkin`, `history` (other check-ins, for the HRV
and resting-HR baselines), `load` (`dailyLoad()`). `Readiness`: `day`, `score`
(0-100), `level` (`low` under 40, `moderate` under 60, `good` under 80,
`high`), `contributors` (`id`, `name`, `score`, `weight`, `impact`, `detail`),
`coverage` (share of the model that had data), `summary`. Weights of a
complete score (`READINESS_WEIGHTS`): sleep 30%, soreness 15%, HRV 15%,
training load 10%, resting HR 10%, energy 10%, stress 5%, mood 5%.
Contributors without data are left out and the rest re-weighted.

### `@/domain/nutrition`

```ts
bmrMifflinStJeor(input: { sex: Sex; weightKg: number; heightCm: number; ageYears: number }): number  // kcal per day
bmrKatchMcArdle(leanMassKg: number): number
estimateBmr(input: BmrInput): BmrEstimate | undefined  // Katch-McArdle when lean mass is known, else Mifflin-St Jeor
tdeeFromBmr(bmrKcal: number, activity?: ActivityLevel): number
macroTargets(input: MacroTargetInput): MacroTargets  // { kcal, proteinG, carbsG, fatG, fiberG, waterMl }, rounded
adaptiveTdee(days: readonly EnergyDay[], options?: AdaptiveTdeeOptions): AdaptiveTdee | undefined  // maintenance from intake and the weight trend
macrosToKcal(macros: Pick<Macros, 'proteinG' | 'carbsG' | 'fatG'>): number  // 4-4-9
emptyMacros(): Macros
sumMacros(items: readonly Macros[]): Macros
scaleMacros(macros: Macros, factor: number): Macros
macrosForAmount(per100: Macros, amountG: number): Macros  // what an amount of a food contains
macroSplit(macros: Pick<Macros, 'proteinG' | 'carbsG' | 'fatG'>): { protein: number; carbs: number; fat: number }  // share of energy, 0-1 each
targetProgress(value: number, target: number | undefined): number  // fraction of a target reached; 0 without a target
```

`BmrInput`: `sex`, `weightKg`, `heightCm`, `ageYears`, `leanMassKg`.
`MacroTargetInput`: `tdeeKcal`, `weightKg`, `goal` (`cut`, `maintain`,
`lean_bulk`, `bulk`, `recomp`), `proteinGPerKg`, `fatShare`. `EnergyDay`:
`day`, `intakeKcal`, `weightKg`. `AdaptiveTdee`: `tdeeKcal`,
`averageIntakeKcal`, `weightChangeKgPerWeek`, `intakeDays`, `weighIns`,
`spanDays`, `confidence`; it needs 10 logged days and 5 weigh-ins spanning 10
days by default. Constants: `ACTIVITY_FACTORS`, `GOAL_ENERGY_ADJUSTMENT`,
`GOAL_PROTEIN_G_PER_KG`, `KCAL_PER_G_PROTEIN`, `KCAL_PER_G_CARBS`,
`KCAL_PER_G_FAT`, `KCAL_PER_KG_BODY_WEIGHT`.

### `@/domain/trend`

```ts
weightTrend(entries: readonly BodyEntry[], alpha?: number): WeightTrend  // everything a weight chart needs
weightSeries(entries: readonly BodyEntry[]): DayValue[]  // { day, value } per day, kg
bodyFatSeries(entries: readonly BodyEntry[]): DayValue[]
measurementSeries(entries: readonly BodyEntry[], site: MeasurementSite): DayValue[]  // one tape site, cm
smoothTrend(series: readonly DayValue[], alpha?: number): TrendPoint[]  // exponentially smoothed: { day, value, trend }
movingAverage(values: readonly number[], window: number): number[]
linearRegression(points: readonly { x: number; y: number }[]): LinearFit | undefined  // { slope, intercept, r2 }
weeklyRate(trend: readonly TrendPoint[], windowDays?: number): number | undefined  // change per week over the last 14 days
projectTargetDay(current: number, target: number, ratePerWeek: number, from: Day): Day | undefined  // undefined when flat or moving away
seriesChange(series: readonly DayValue[]): { change: number; fraction: number } | undefined  // first to last value
```

`WeightTrend`: `points`, `latestKg`, `trendKg`, `ratePerWeekKg` (negative when
losing), `totalChangeKg`.

### `@/domain/bodycomp`

```ts
bmi(weightKg: number, heightCm: number): number
fatMassKg(weightKg: number, bodyFatPct: number): number
leanMassKg(weightKg: number, bodyFatPct: number): number
bodyFatPct(weightKg: number, fatKg: number): number
ffmi(leanKg: number, heightCm: number): Ffmi  // { ffmi, normalized }
fmi(fatKg: number, heightCm: number): number
ffmiCategory(normalizedFfmi: number, sex: Sex): FfmiCategory  // a rough description; an estimate
waistToHeight(waistCm: number, heightCm: number): number
navyBodyFatPct(input: { sex: Sex; heightCm: number; neckCm: number; waistCm: number; hipCm?: number }): number | undefined  // tape estimate; women need hipCm
scanCore(scan: BodyScan): ScanCore  // weight, lean, fat and body fat %, deriving whichever one is missing
compareScans(a: BodyScan, b: BodyScan): ScanDelta  // later minus earlier, in either order
segmentSymmetry(scan: BodyScan): { arms?: Symmetry; legs?: Symmetry }  // left-right lean balance
leanHydration(scan: BodyScan): number | undefined  // water share of lean mass; about 0.73 is typical
ecwRatio(scan: BodyScan): number | undefined  // extracellular share of body water; about 0.38 is typical
```

`ScanDelta`: `days`, `metrics` (difference per `ScanMetricKey`), `weightKg`,
`leanKg`, `fatKg`, `bodyFatPct`, `leanKgPerWeek`, `fatKgPerWeek`,
`segmentalLeanKg`, `segmentalFatKg`, `leanShareOfChange`, `kind`
(`recomposition`, `lean_gain`, `fat_loss`, `bulk`, `cut`, `regression`,
`stable`, `unknown`), `summary`. `Symmetry`: `leftKg`, `rightKg`,
`differenceKg`, `imbalance`, `dominant`.

### `@/domain/biomarkers`

Informational, not medical advice. Show `BIOMARKER_DISCLAIMER` near any
evaluation.

```ts
evaluateBiomarker(def: BiomarkerDef | undefined, value: number, options?: EvaluateOptions): BiomarkerEvaluation  // options: sex, refLow, refHigh
evaluateResult(def: BiomarkerDef | undefined, result: Pick<BiomarkerResult, 'value' | 'refLow' | 'refHigh'>, sex?: Sex): BiomarkerEvaluation  // a stored result
rangeForSex(ranges: BiomarkerRanges | undefined, sex: Sex | undefined): BiomarkerRange | undefined  // unknown sex: the span covering both
rangeScale(value: number, range: BiomarkerRange | undefined, optimal?: BiomarkerRange): { min: number; max: number } | undefined  // an axis that fits value and ranges
biomarkerTrend(def: BiomarkerDef | undefined, previous: number, current: number, sex?: Sex): BiomarkerTrend  // improving, worsening or steady
latestByMarker<T extends Pick<BiomarkerResult, 'markerId' | 'day'>>(results: readonly T[]): Map<string, T>
toCanonicalUnit(def: BiomarkerDef, value: number, unit: string | undefined): number | undefined  // undefined for a unit the marker does not know
fromCanonicalUnit(def: BiomarkerDef, value: number, unit: string): number | undefined
normalizeUnit(unit: string): string
normalizeMarkerName(name: string): string
matchBiomarker(catalogue: readonly BiomarkerDef[], name: string): BiomarkerDef | undefined  // findBiomarker() is this over BIOMARKERS
parseLabValue(text: string): { value: number; comparator?: '<' | '>' } | undefined  // "<0,3" is { value: 0.3, comparator: '<' }
parseLabRange(text: string): BiomarkerRange | undefined  // "3,5-5,0", "< 5.0", "> 1.0"
```

`BiomarkerEvaluation`: `status` (`low`, `high`, `in_range`, `optimal`,
`unknown`), `label`, `range`, `rangeSource` (`report`, `catalogue`, `none`),
`optimal`, `scale`. The range printed on the user's report takes precedence
over the catalogue's.

### `@/domain/program`

```ts
programTitle(name: string): string  // a program's name as shown: "5 x 5 Strength" reads "5 × 5 Strength"
programSessionCount(program: Pick<Program, 'weeks'>): number
isValidPosition(program: Pick<Program, 'weeks'>, position: ProgramPosition): boolean
nextPosition(program: Pick<Program, 'weeks'>, position: ProgramPosition): ProgramPosition & { wrapped: boolean }  // wrapped: back at the start
sessionsBefore(program: Pick<Program, 'weeks'>, position: ProgramPosition): number
programProgress(program: Pick<Program, 'weeks'>, active: Pick<ActiveProgram, 'weekIndex' | 'dayIndex'>): ProgramProgress  // { done, total, fraction, week, weeks }
```

### `@/domain/routineDuration`

How long a routine takes: one estimate, written one way, for every screen
that shows one (Train uses it everywhere; Today should too).

```ts
estimateRoutineDuration(exercises: readonly RoutineDurationEntry[], prefs: RoutineDurationPrefs, pastDurationsSec?: readonly number[]): RoutineDurationEstimate  // { seconds, basis: 'history' | 'plan' }
planRoutineDurationSec(exercises: readonly RoutineDurationEntry[], prefs: RoutineDurationPrefs): number  // the plan alone, for a routine being edited
routineSessionDurations(workouts: readonly Pick<Workout, 'routineId' | 'durationSec' | 'deload' | 'startedAt'>[], routineId: string, now?: Ts): number[]  // the history to pass in: newest first, deloads left out, last 26 weeks
formatDurationEstimate(seconds: number): string  // "≈ 58 min"; beyond 90 minutes "≈ 1 h 35 min", "≈ 2 h"
durationEstimateParts(seconds: number): DurationEstimateParts  // { hours, minutes } for layouts that set numbers and units apart; hours is 0 up to 90 minutes
```

`RoutineDurationEntry` is what the estimate reads of a routine entry (`sets`,
`restSec`, `supersetId`): pass `routine.exercises`. `RoutineDurationPrefs` is
`{ defaultRestSec, warmupRestSec }`, from `settings.restTimer.defaultSec` and
`.warmupSec`. `ROUTINE_HISTORY_DAYS` (182) is how far back
`routineSessionDurations()` looks; query workouts from at least that far.

With two or more past durations the estimate is the median of the latest five
(`basis: 'history'`). Otherwise the plan is added up the way the logger's rest
timer runs it: each set takes the middle of its rep range at 3.5 s a rep (or
its planned time) plus 12 s to get into position, then its rest (the set's,
else the entry's, else the default; the warm-up rest after a warm-up; none
before a drop set). The exercises of a superset share one rest per round. The
rest after an exercise's last set is spent changing over to the next one, so
the longer of the two counts (75 s for the changeover), and nothing follows
the last set of the routine.

```ts
const past = routineSessionDurations(workouts, routine.id)  // workouts: useWorkouts({ from: addDays(today, -ROUTINE_HISTORY_DAYS) })
const { seconds, basis } = estimateRoutineDuration(routine.exercises, { defaultRestSec, warmupRestSec }, past)
formatDurationEstimate(seconds)  // "≈ 61 min"
```

### `@/domain/history`

```ts
historyEntry(workout: Pick<Workout, 'id' | 'name' | 'startedAt' | 'day' | 'exercises' | 'deload'>, exerciseId: string, tracking?: TrackingType): ExerciseHistoryEntry | undefined
exerciseHistory(workouts: readonly Pick<Workout, 'id' | 'name' | 'startedAt' | 'day' | 'exercises' | 'deload'>[], exerciseId: string, options?: { tracking?: TrackingType; limit?: number; before?: number }): ExerciseHistoryEntry[]  // newest first
toPastSessions(history: readonly ExerciseHistoryEntry[]): PastSession[]  // input for suggestNextSession()
toPerformancePoints(history: readonly ExerciseHistoryEntry[], measure?: 'bestE1rmKg' | 'topWeightKg' | 'volumeKg' | 'reps', options?: { includeDeloads?: boolean }): PerformancePoint[]  // oldest first, for charts and detectPlateau()
```

### `@/domain/trainingStats`

The numbers behind the Stats tab and the workout history, built on `volume`,
`e1rm`, `records` and `standards`. Import from the module; it is not
re-exported from `@/domain`. A stats period is a rolling window that ends
today, cut into equal buckets that also end today, so a chart's bars add up to
the period's headline number.

```ts
statsWindow(period: StatsPeriod, today: Day, firstDay?: Day): StatsWindow  // range, previous range, weeks to average over, chart buckets
workoutsInRange<T extends Pick<Workout, 'day'>>(workouts: readonly T[], range: DayRange): T[]
trainingTotals(workouts: readonly Pick<Workout, 'day' | 'durationSec' | 'totals'>[]): TrainingTotals  // from the stored totals
bucketTotals(workouts, buckets: readonly StatsBucket[]): TrainingTotals[]  // one per bucket; they add up to the period
changeFrom(current: number, previous: number): Change  // { delta, percent? }; no percent when there is nothing to compare with
muscleVolumes(workouts, index: ExerciseIndex, weeks: number): MuscleVolume[]  // sets, sets per week (one decimal) and band status per muscle
muscleContributors(workouts, index: ExerciseIndex, muscle: MuscleId): MuscleContributor[]  // the exercises behind a muscle's sets; they add up to muscleSets()
muscleTrend(workouts, index: ExerciseIndex, muscle: MuscleId, buckets: readonly StatsBucket[]): number[]
muscleShare(exercise: Pick<Exercise, 'primary' | 'secondary'>, muscle: MuscleId): number  // 1, 0.5 or 0
exerciseTotals(workouts, index?: ExerciseIndex): ExerciseTotals[]  // sessions, sets, reps, volume per exercise, most sets first
bestSet(sets: readonly WorkoutSet[], tracking?: TrackingType, formula?: E1rmFormula): WorkoutSet | undefined  // the set that represents a session
workoutRecordEvents(workout, options?: RecordEventOptions): RecordFlagEvent[]  // one per stored record flag: as many as totals.prs
recordEvents(workouts, options?: RecordEventOptions): RecordFlagEvent[]  // newest first
groupRecordEvents(events: readonly RecordFlagEvent[]): RecordGroup[]  // per exercise and workout, leading with the record that matters most
strengthProfile(input: { records: readonly PersonalRecord[]; index: ExerciseIndex; sex: Sex; bodyweightKg: number }): StrengthProfile  // rating per standard lift and overall; estimates
exerciseMeasures(tracking: TrackingType): ExerciseMeasure[]  // what can be charted for an exercise; the first is the headline
measureValue(entry: ExerciseHistoryEntry, measure: ExerciseMeasure): number
measureSeries(history: readonly ExerciseHistoryEntry[], measure: ExerciseMeasure, options?: { includeDeloads?: boolean }): MeasurePoint[]  // oldest first
repMaxes(history: readonly ExerciseHistoryEntry[], options?: { formula?: E1rmFormula; maxReps?: number }): RepMaxEntry[]  // lifted (with set and date) beside predicted
sessionBests(history: readonly ExerciseHistoryEntry[], tracking?: TrackingType, formula?: E1rmFormula): SessionBest[]
groupByMonth<T>(workouts: readonly T[]): MonthGroup<T>[]  // keeps the order given
searchWorkouts<T>(workouts: readonly T[], query: string, exerciseName: (id: string) => string | undefined): T[]  // every word in the name, or in one exercise
```

`StatsPeriod`: `7d`, `4w`, `12w`, `1y` (52 weeks), `all`; `STATS_PERIODS` and
`STATS_PERIOD_LABELS` list and name them. `StatsWindow.weeks` is the span to
divide by for a weekly average: the period's length, cut short when training
started inside it, never less than one. Sets per muscle group are shown as
shares (`groupBalance()`), not counts: a set works several muscles, so counts
per group add up to more than the sets that were done.

## Import and export

`import { ... } from '@/data/io'`.

Backup: one JSON file with every table. Photos and stored documents are
inlined as data URLs.

```ts
exportBackupBlob(options?: ExportOptions): Promise<Blob>  // the download; also records the time of the backup
exportBackup(options?: ExportOptions): Promise<BackupFile>
serializeBackup(backup: BackupFile): string
backupFileName(now?: Ts): string  // soma-backup-2026-12-12.json
summarizeBackup(backup: BackupFile): BackupSummary  // { exportedAt, version, counts, total }
parseBackup(input: string | unknown, options?: ParseOptions): ParsedBackup  // validates; writes nothing
restoreBackup(backup: BackupFile, options?: RestoreOptions): Promise<BackupSummary>  // mode replace (default) or merge; rebuilds records and usage
blobToDataUrl(blob: Blob): Promise<string>
dataUrlToBlob(url: string): Blob
```

`ExportOptions`: `includePhotos`, `includeAttachments` (both default true).
`ParsedBackup` is `{ ok: true, backup, summary, skipped }` or
`{ ok: false, error, issues }`; with `skipInvalid` bad rows are dropped
instead of failing the file. A backup file is
`{ app: 'soma' (BACKUP_APP), version, exportedAt, data }`. `BACKUP_VERSION` is
1; a file from a newer version is refused.

```tsx
import { backupFileName, exportBackupBlob, parseBackup, restoreBackup } from '@/data/io'

export async function downloadBackup() {
  const url = URL.createObjectURL(await exportBackupBlob())
  const link = Object.assign(document.createElement('a'), { href: url, download: backupFileName() })
  link.click()
  URL.revokeObjectURL(url)
}

export async function restoreFrom(file: File): Promise<string | undefined> {
  const parsed = parseBackup(await file.text())
  if (!parsed.ok) return parsed.error // one sentence for the user; parsed.issues has the details
  // Show parsed.summary.counts and ask before replacing everything.
  await restoreBackup(parsed.backup, { mode: 'replace' })
  return undefined
}
```

CSV import from Strong and Hevy

```ts
detectCsvFormat(text: string): ImportSource | undefined  // strong, hevy or neither
parseWorkoutsCsv(text: string, options?: CsvImportOptions): ParsedImport | undefined  // pure parse; undefined when the format is not recognised
planWorkoutsImport(text: string, options?: CsvImportOptions & { inferRoutines?: boolean }): Promise<ImportPlan | undefined>  // what an import would do; writes nothing
commitImportPlan(plan: ImportPlan): Promise<ImportResult>  // writes the plan
importWorkoutsCsv(text: string, options?: CsvImportOptions & { inferRoutines?: boolean }): Promise<ImportResult | undefined>  // plan and commit in one step
parseStrongCsv(text: string, options?: CsvImportOptions): ParsedImport
parseHevyCsv(text: string): ParsedImport
isStrongCsv(headers: readonly string[]): boolean
isHevyCsv(headers: readonly string[]): boolean
buildImportPlan(parsed: ParsedImport, options: ImportPlanOptions): ImportPlan  // pure
inferCustomExercise(name: string, sets: readonly ImportedSet[], id: string): Exercise  // a custom exercise guessed from a name
parseDateTime(text: string | undefined): Ts | undefined
parseDuration(text: string | undefined): number | undefined  // "1h 5m", "1:05:00", "65:30" to seconds
```

`CsvImportOptions`: `weightUnit` (default kg) and `distanceUnit` (default km)
for files that do not say. `ImportPlan`: `source`, `workouts`,
`customExercises`, `routines`, `exerciseNames` (how each name in the file was
resolved: `name`, `exerciseId`, `exerciseName`, `created`), `warnings`.
`ImportResult`: `source`, `workouts`, `duplicates`, `customExercises`,
`routines`, `warnings`. Names are matched to the library; a name that matches
nothing becomes a custom exercise. A routine is inferred from the latest
workout of each name. A workout with the same name and start time as a stored
one is skipped, so importing a file twice adds nothing.

CSV export

```ts
exportWorkoutsCsvBlob(options?: { range?: DayRange; weightUnit?: WeightUnit }): Promise<Blob>
exportWorkoutsCsv(options?: { range?: DayRange; weightUnit?: WeightUnit }): Promise<string>  // one row per set, oldest first, in the user's weight unit
workoutsToCsv(workouts: readonly Workout[], options: WorkoutCsvOptions): string  // pure
formatCsvDateTime(ts: Ts): string  // 2026-03-02 18:30:05, local time
```

What is stored

```ts
countDataRows(): Promise<DataRowCounts>  // rows per data table; cheap, and safe inside useLive()
totalDataRows(counts: DataRowCounts): number
```

PDF parsing of scan and lab reports is not here: it belongs to the body and
vitals features. The pieces to build on are `BodyScan` and `DexaDetails`,
`findBiomarker()`, `parseLabValue()`, `parseLabRange()`, `toCanonicalUnit()`
and `attachmentsRepo`.

## Demo data, reset and tests

`import { ... } from '@/data/seed'`. Import it dynamically (`await
import('@/data/seed')`) so the generator stays out of the main bundle.

```ts
seedDemoData(options?: SeedOptions): Promise<SeedSummary>  // replaces all data with about nine months of demo data; resolves to rows per table
clearAllData(): Promise<void>  // every table, the workout in progress and saved UI preferences
demoSeededAt(): Promise<Ts | undefined>  // when demo data was seeded; undefined if the database is not demo data
buildDemoData(options: { now: Ts; seed?: number; library: ReadonlyMap<string, Exercise>; includePhotos?: boolean }): DemoData  // pure; no database
```

`SeedOptions`: `now` (the data ends here; default now), `seed`,
`includePhotos`. The data is deterministic for a given `now` and seed: about
150 workouts of a running four-day Upper / Lower program with a deload every
fourth week, daily weight and tape measurements, ten scans (Evolt, one DEXA,
one InBody), twelve placeholder photos, three lab reports, food, water and
supplement logs, check-ins, cardio sessions, goals and one custom exercise.
`DEFAULT_SEED` is the seed used when none is given.

Tests run on vitest with jsdom and an in-memory IndexedDB
(`src/test/setup.ts`), so the real `db`, repositories and stores work
unchanged.

```ts
// @/test/db
resetDb(): Promise<void>  // empty every table; call in beforeEach
flush(ms?: number): Promise<void>  // let pending live queries and promises run
waitUntil<T>(check: () => T | undefined | null | false, timeoutMs?: number): Promise<T>  // poll until truthy

// @/test/factories
makeSet(weightKg?: number, reps?: number, overrides?: Partial<WorkoutSet>): WorkoutSet  // a completed working set
makeSets(specs: readonly SetSpec[]): WorkoutSet[]  // [100, 5], [100, 5, 8] (RPE) or a full set
makeWorkoutExercise(exerciseId: string, sets: readonly SetSpec[], overrides?: Partial<WorkoutExercise>): WorkoutExercise
makeExercise(overrides?: Partial<Exercise>): Exercise
makeWorkout(exercises: WorkoutExercise[], overrides?: Partial<Workout>, index?: ReadonlyMap<string, Exercise>): Workout
makeSetTemplate(overrides?: Partial<SetTemplate>): SetTemplate
makeRoutineExercise(exerciseId: string, sets?: number, overrides?: Partial<RoutineExercise>): RoutineExercise
makeRoutine(exercises: RoutineExercise[], overrides?: Partial<Routine>): Routine
at(year: number, month: number, day: number, hours?: number, minutes?: number): number  // epoch ms for a local date; months are 1-based
resetFactoryIds(): void
```

A test file that stores Blobs (photos, attachments, backups, demo data) needs
`// @vitest-environment node` as its first line: jsdom Blobs do not survive
the structured clone that fake-indexeddb performs.

`node e2e/data-layer.mjs` exercises the whole layer in Chromium against a real
IndexedDB: seed, search, every hook mounted in a React tree, a workout from
start to finish across a reload, backup and restore, CSV import, reset. It
expects a dev server on port 5192.

## Not obvious

1. **Loading is `undefined`, missing is `null`, empty is `[]`.** And a hook
   goes back to `undefined` when its arguments change. Keep the last value
   yourself if a screen should not blank while switching, say, the day.
2. **`useSettings()` is never `undefined`.** It returns defaults until the
   database has answered. Decide about onboarding only once
   `useSettingsLoaded()` is true, and `await preloadSettings()` before the
   first render so a pound user never sees a frame of kilograms.
3. **Default `day` arguments are read when the component renders.** A screen
   left open over midnight keeps showing yesterday unless you pass
   `useToday()` from `@/ui`.
4. **Store actions take the entry id.** `ActiveExercise.id`, not
   `exerciseId`: the same exercise can appear twice in a workout.
5. **Store selectors must return stable values.** See
   [Active workout](#active-workout).
6. **`finish()` drops sets that were not ticked off** (unless
   `keepUnfinishedSets`), refuses to save a workout with no completed set, and
   returns a result object rather than throwing for those cases.
7. **The first session of an exercise is a baseline, not a record.** After
   that, only the best set of each kind is flagged per workout. Warm-ups
   never count; drop sets count for volume only. A `reps` record needs an
   earlier set at that weight and must beat every earlier set at that weight
   or heavier.
8. **Volume is external load only.** A bodyweight set adds 0 kg unless load
   was added; assisted and timed sets add nothing. For the body-inclusive
   load call `effectiveLoadKg(set, tracking, workout.bodyweightKg)`; the body
   weight is captured when the workout is saved.
9. **Deload sessions are skipped** by the progression engine and by plateau
   detection (`Workout.deload`). `startProgramSession()` sets the flag for a
   program's lighter weeks; set it yourself with
   `workoutsRepo.update(id, { deload: true })` for an ad-hoc easy day.
10. **Scan volumes and masses are converted.** Body water is stored in ml
    (reports print litres) and bone mineral content in kg (reports print
    grams).
11. **Bars and plates are stored in kg even for a pound user** (a 45 lb plate
    is 20.41 kg). Change the unit with `settingsRepo.setWeightUnit()` so an
    untouched default inventory follows it.
12. **Biomarker values are stored in the marker's canonical SI unit.**
    Convert before saving and keep the printed value in `rawValue` and
    `rawUnit`. Catalogue ranges are typical adult ranges, `optimal` bands are
    informational, and the report's own range wins.
13. **Built-in exercises are not in the database.** Editing one stores an
    edited copy under the same id; `restoreBuiltIn()` undoes it. Removing a
    custom exercise that history refers to archives it instead. `useExercise`
    cannot tell "loading" from "unknown"; pair it with `useLibraryReady()`.
14. **Logged food is a snapshot.** Editing or deleting a food never changes
    what was logged. Targets are a history too: `setTargets()` applies from
    its day on and leaves earlier days alone.
15. **`useFoods()` installs the starter foods the first time it runs.** Ones
    the user deletes stay deleted.
16. **Changing `settings.e1rmFormula` needs `recordsRepo.rebuild()`**, or the
    e1RM records keep the old formula's numbers.
17. **The error is `RecordNotFoundError`.** Dexie rewrites errors named
    `NotFoundError` when they cross a transaction, which would break
    `instanceof`.
18. **Readiness does not need a check-in.** With training history alone it
    scores from training load only; `coverage` says how much of the model
    had data.
19. **The rest timer is defined by its end time.** It survives a reload and a
    sleeping tab, and an expired timer stays (`finished: true`) until it is
    skipped or replaced. A rest that ran out while the app was closed is
    dropped on load.
20. **A backup does not contain the workout in progress**, and restoring in
    `replace` mode wipes the database first. `clearAllData()` and
    `seedDemoData()` also discard the workout in progress.

## Known gaps

- No PDF parsing of scan or lab reports (by design, see
  [Import and export](#import-and-export)).
- The workout clock cannot be paused: elapsed time is wall-clock time since
  `startedAt`.
- An imported exercise that matches nothing in the library may have no
  primary muscles, and then does not count in muscle analytics until the user
  edits it.
- No helper computes a goal's current value or progress: `Goal` stores the
  target, and the screen reads the current value from the data it is about.
- Backups hold photos as base64 in one JSON string, so a large photo library
  makes a large file that is built in memory.
- The database is at schema version 1 with no migrations yet. A change to a
  table needs a new Dexie version in `db.ts` and, if the backup shape changes,
  a higher `BACKUP_VERSION` with a migration in `io/backup.ts`.
- Strength standards, FFMI categories, recovery times and `optimal`
  biomarker bands are estimates. Show `STRENGTH_STANDARDS_NOTE` and
  `BIOMARKER_DISCLAIMER` next to the first and the last; word the other two
  as rough guides.
