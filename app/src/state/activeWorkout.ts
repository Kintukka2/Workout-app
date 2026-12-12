/**
 * The active-workout store: the session being logged right now.
 *
 * It lives in memory and is written to localStorage on every change, so a
 * reload, a crash or the phone killing the tab loses nothing. Nothing reaches
 * the database until `finish()`.
 *
 * ```ts
 * const workout = useActiveWorkout((s) => s.workout)      // ActiveWorkout | null
 * const { completeSet, addSet } = useActiveWorkout.getState()
 * ```
 *
 * Select narrowly. A selector must return a stable value: pick a primitive or
 * an existing object from the state, or use the ready-made hooks in
 * `./activeWorkoutHooks` (`useWorkoutTotals`, `useNextSet`, `useRestTimer`,
 * `useElapsedSec`). A selector that builds a new object on every call makes
 * React loop.
 */
import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { onDataReset } from '@/data/events'
import { ensureLibrary, peekExercise } from '@/data/library'
import { newId } from '@/data/id'
import { exercisesRepo, programsRepo, recordsRepo, routinesRepo, settingsRepo, workoutsRepo } from '@/data/repos'
import type { WorkoutRecordEvent } from '@/data/repos'
import type {
  E1rmFormulaId,
  Exercise,
  ExerciseHistoryEntry,
  ProgressionKind,
  Settings,
  SetRecordType,
  SetTemplate,
  SetType,
  TrackingType,
  Ts,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '@/data/types'
import { toPastSessions } from '@/domain/history'
import {
  resolveIncrementKg,
  suggestNextSession,
  type ProgressionAction,
  type SuggestedSet,
} from '@/domain/progression'
import { detectSessionRecords } from '@/domain/records'
import { describeWeight } from '@/domain/units'
import { setVolumeKg } from '@/domain/volume'

// --- state shape -------------------------------------------------------------

/** What the plan (or the last session) suggests for a set. Shown as placeholders in the logger. */
export interface SetTarget {
  weightKg?: number
  /** Reps to aim for. */
  reps?: number
  repsMin?: number
  repsMax?: number
  rpe?: number
  durationSec?: number
  distanceM?: number
}

/** A set in the active workout: a `WorkoutSet` plus its target and rest. */
export interface ActiveSet extends WorkoutSet {
  /** Copied into any field still empty when the set is completed. */
  target?: SetTarget
  /** Rest after this set, seconds. Overrides the exercise's rest. */
  restSec?: number
}

/** Why an exercise's targets are what they are, from the progression engine. */
export interface ExerciseSuggestion {
  action: ProgressionAction
  /** Plain-English explanation, most important first. */
  reasons: string[]
  /** What would have to be different for the suggestion to change. */
  wouldChange: string[]
  rule: ProgressionKind
}

export interface ActiveExercise {
  /** Id of this entry in the workout. Actions take this, not the exercise id. */
  id: string
  exerciseId: string
  /** Copied from the exercise, so the logger knows which fields a set has. */
  tracking: TrackingType
  sets: ActiveSet[]
  note?: string
  /** Entries sharing a `supersetId` are performed as a superset. */
  supersetId?: string
  /** Rest after each working set, seconds. Falls back to the settings default. */
  restSec?: number
  /** Present when the workout was started from a routine. */
  suggestion?: ExerciseSuggestion
}

/** Settings the store needs while a workout runs, captured when it starts. */
export interface WorkoutPrefs {
  autoStartRest: boolean
  defaultRestSec: number
  warmupRestSec: number
  e1rmFormula: E1rmFormulaId
}

export interface ActiveWorkout {
  /** The id the finished workout will have. */
  id: string
  name: string
  startedAt: Ts
  routineId?: string
  program?: Workout['program']
  /** A lighter session (a program's deload week). Saved with the workout so progression skips it later. */
  deload?: boolean
  note?: string
  exercises: ActiveExercise[]
  prefs: WorkoutPrefs
}

/** A running rest timer. It is defined by its end time, so it survives the tab sleeping. */
export interface RestTimer {
  startedAt: Ts
  endsAt: Ts
  /** Full length in seconds, including time added or removed since it started. */
  totalSec: number
  /** The entry and set whose completion started it. */
  exerciseId?: string
  setId?: string
}

export type FinishResult =
  | { ok: true; workoutId: string; workout: Workout; records: WorkoutRecordEvent[] }
  | { ok: false; reason: 'no_active_workout' | 'no_completed_sets' | 'busy' }

export interface StartOptions {
  /** Workout name. Default: the routine's name, or `Workout`. */
  name?: string
  /** Discard a workout already in progress instead of refusing to start. Default false. */
  replace?: boolean
}

export interface FinishOptions {
  /** Override the workout name. */
  name?: string
  /** When the workout ended. Default now. */
  endedAt?: Ts
  /** Keep sets that were not ticked off (stored as not done). Default false: they are dropped. */
  keepUnfinishedSets?: boolean
}

export interface ActiveWorkoutState {
  /** The session in progress, or `null`. */
  workout: ActiveWorkout | null
  /** The rest timer, or `null`. It stays (expired) until skipped or replaced. */
  rest: RestTimer | null
  /** True while the logger is collapsed to the mini-bar. */
  minimised: boolean

  // lifecycle
  /** Start a workout with no exercises. Resolves false if one is already in progress. */
  startEmpty(options?: StartOptions): Promise<boolean>
  /**
   * Start from a routine. Each exercise's targets come from the progression
   * engine (its rule, the routine's planned sets and recent history).
   * Resolves false if the routine does not exist or a workout is in progress.
   */
  startFromRoutine(routineId: string, options?: StartOptions): Promise<boolean>
  /** Start the next session of the running program, with that week's intensity and set changes applied. */
  startProgramSession(options?: StartOptions): Promise<boolean>
  /** Start a copy of a past workout, with what was done then as the targets. */
  repeatWorkout(workoutId: string, options?: StartOptions): Promise<boolean>
  /**
   * Save the workout: writes it to the database, detects records, updates the
   * records cache, the routine and the running program, then clears the
   * store. Sets not ticked off are dropped. If nothing was completed the
   * workout stays active and `reason` is `no_completed_sets`.
   */
  finish(options?: FinishOptions): Promise<FinishResult>
  /** Throw the workout away. Nothing is saved. */
  discard(): void
  /** Collapse the logger to the mini-bar. The workout keeps running. */
  minimise(): void
  /** Bring the logger back. */
  resume(): void

  // workout fields
  setName(name: string): void
  setNote(note: string): void

  // exercises
  /**
   * Append exercises (what `ExercisePicker` hands to `onPick`). Each gets the
   * sets of its last session as targets, or three empty sets if it is new,
   * and the rest the user set for the exercise (`ExerciseMeta.restSec`), as a
   * routine entry does when the exercise is added in the editor.
   * Resolves to the ids of the new entries.
   */
  addExercises(exercises: readonly Exercise[]): Promise<string[]>
  removeExercise(id: string): void
  /** Move an entry from one position to another (for drag and drop). */
  moveExercise(fromIndex: number, toIndex: number): void
  /**
   * Swap an entry for another exercise, keeping its position, set count and
   * superset. The new exercise's own rest (`ExerciseMeta.restSec`) takes over;
   * when it has none, the rest the entry already had stays.
   */
  replaceExercise(id: string, exercise: Exercise): Promise<void>
  setExerciseNote(id: string, note: string): void
  /** Rest after each working set of an entry, seconds. `undefined` returns to the default. */
  setExerciseRest(id: string, restSec: number | undefined): void

  // supersets
  /** Join entries into one superset (two or more). Entries already in a superset are moved to the new one. */
  createSuperset(ids: readonly string[]): void
  /** Take an entry out of its superset. A superset left with one entry is dissolved. */
  removeFromSuperset(id: string): void

  // sets
  /** Append a set, by default a copy of the previous set's type, values and targets. Returns its id. */
  addSet(exerciseId: string, init?: Partial<Omit<ActiveSet, 'id'>>): string | undefined
  removeSet(exerciseId: string, setId: string): void
  /** Patch a set. A field set to `undefined` is cleared. */
  updateSet(exerciseId: string, setId: string, patch: Partial<Omit<ActiveSet, 'id'>>): void
  /**
   * Tick a set off: empty fields take their target values, the completion
   * time is recorded and the rest timer starts (unless `rest` is false, rest
   * is switched off in settings, a drop set or superset partner follows, or it
   * was the last set).
   */
  completeSet(exerciseId: string, setId: string, options?: { rest?: boolean }): void
  /** Untick a set. Cancels the rest timer if this set started it. */
  uncompleteSet(exerciseId: string, setId: string): void
  /** Complete the set if it is open, otherwise untick it. */
  toggleSet(exerciseId: string, setId: string): void

  // rest timer
  /** Start (or restart) the rest timer for a number of seconds. */
  startRest(seconds: number, origin?: { exerciseId: string; setId: string }): void
  /** Add seconds to the running timer; negative values subtract. Never ends before now. */
  addRest(seconds: number): void
  /** Take seconds off the running timer. */
  subtractRest(seconds: number): void
  /** End the rest now and clear the timer. */
  skipRest(): void
}

// --- helpers -----------------------------------------------------------------

const DEFAULT_PREFS: WorkoutPrefs = {
  autoStartRest: true,
  defaultRestSec: 120,
  warmupRestSec: 60,
  e1rmFormula: 'epley',
}

function prefsFrom(settings: Settings): WorkoutPrefs {
  return {
    autoStartRest: settings.restTimer.autoStart,
    defaultRestSec: settings.restTimer.defaultSec,
    warmupRestSec: settings.restTimer.warmupSec,
    e1rmFormula: settings.e1rmFormula,
  }
}

function targetFrom(source: SuggestedSet | WorkoutSet): SetTarget | undefined {
  const target: SetTarget = {}
  if (source.weightKg !== undefined) target.weightKg = source.weightKg
  if (source.reps !== undefined) target.reps = source.reps
  if ('repsMin' in source && source.repsMin !== undefined) target.repsMin = source.repsMin
  if ('repsMax' in source && source.repsMax !== undefined) target.repsMax = source.repsMax
  if (source.rpe !== undefined) target.rpe = source.rpe
  if (source.durationSec !== undefined) target.durationSec = source.durationSec
  if (source.distanceM !== undefined) target.distanceM = source.distanceM
  return Object.keys(target).length > 0 ? target : undefined
}

function blankSet(type: SetType = 'normal', target?: SetTarget, restSec?: number): ActiveSet {
  const set: ActiveSet = { id: newId(), type, done: false }
  if (target) set.target = target
  if (restSec !== undefined) set.restSec = restSec
  return set
}

/** Sets for an exercise added on the fly: last session's sets as targets, or three empty ones. */
function setsFromHistory(tracking: TrackingType, last: ExerciseHistoryEntry | undefined): ActiveSet[] {
  if (last && last.sets.length > 0) return last.sets.map((set) => blankSet(set.type, targetFrom(set)))
  const count = tracking === 'distance_duration' ? 1 : 3
  return Array.from({ length: count }, () => blankSet())
}

function mapExercise(
  workout: ActiveWorkout,
  id: string,
  fn: (exercise: ActiveExercise) => ActiveExercise,
): ActiveWorkout {
  let changed = false
  const exercises = workout.exercises.map((exercise) => {
    if (exercise.id !== id) return exercise
    const next = fn(exercise)
    if (next !== exercise) changed = true
    return next
  })
  return changed ? { ...workout, exercises } : workout
}

function mapSet(
  workout: ActiveWorkout,
  exerciseId: string,
  setId: string,
  fn: (set: ActiveSet, exercise: ActiveExercise) => ActiveSet,
): ActiveWorkout {
  return mapExercise(workout, exerciseId, (exercise) => {
    let changed = false
    const sets = exercise.sets.map((set) => {
      if (set.id !== setId) return set
      const next = fn(set, exercise)
      if (next !== set) changed = true
      return next
    })
    return changed ? { ...exercise, sets } : exercise
  })
}

function withoutUndefined<T extends object>(value: T): T {
  const out = { ...value } as Record<string, unknown>
  for (const key of Object.keys(out)) if (out[key] === undefined) delete out[key]
  return out as T
}

/** The next open set in training order, taking supersets round by round. */
function findNextSet(workout: ActiveWorkout): { exercise: ActiveExercise; set: ActiveSet } | undefined {
  const seen = new Set<string>()
  for (const exercise of workout.exercises) {
    if (exercise.supersetId === undefined) {
      const set = exercise.sets.find((s) => !s.done)
      if (set) return { exercise, set }
      continue
    }
    if (seen.has(exercise.supersetId)) continue
    seen.add(exercise.supersetId)
    const members = workout.exercises.filter((e) => e.supersetId === exercise.supersetId)
    const rounds = Math.max(...members.map((m) => m.sets.length))
    for (let round = 0; round < rounds; round++) {
      for (const member of members) {
        const set = member.sets[round]
        if (set && !set.done) return { exercise: member, set }
      }
    }
  }
  return undefined
}

function restAfter(workout: ActiveWorkout, exercise: ActiveExercise, set: ActiveSet): number {
  if (!workout.prefs.autoStartRest) return 0
  const index = exercise.sets.findIndex((s) => s.id === set.id)
  const following = exercise.sets[index + 1]
  // A drop set follows straight away.
  if (following && following.type === 'drop' && !following.done) return 0
  // In a superset, rest only once the round is complete.
  if (exercise.supersetId !== undefined) {
    const members = workout.exercises.filter((e) => e.supersetId === exercise.supersetId)
    const position = members.findIndex((m) => m.id === exercise.id)
    const partnerWaiting = members.slice(position + 1).some((m) => {
      const partner = m.sets[index]
      return partner !== undefined && !partner.done
    })
    if (partnerWaiting) return 0
  }
  return set.restSec ?? (set.type === 'warmup' ? workout.prefs.warmupRestSec : (exercise.restSec ?? workout.prefs.defaultRestSec))
}

function toWorkoutExercise(exercise: ActiveExercise, keepUnfinished: boolean): WorkoutExercise | undefined {
  const sets: WorkoutSet[] = exercise.sets
    .filter((set) => set.done || keepUnfinished)
    .map((set) => {
      const { target: _target, restSec: _restSec, prs: _prs, ...rest } = set
      return rest
    })
  if (!sets.some((set) => set.done)) return undefined
  const out: WorkoutExercise = { id: exercise.id, exerciseId: exercise.exerciseId, sets }
  if (exercise.note) out.note = exercise.note
  if (exercise.supersetId !== undefined) out.supersetId = exercise.supersetId
  if (exercise.restSec !== undefined) out.restSec = exercise.restSec
  return out
}

const sameFlags = (a: readonly SetRecordType[] | undefined, b: readonly SetRecordType[] | undefined): boolean =>
  (a ?? []).length === (b ?? []).length && (a ?? []).every((flag, i) => flag === (b ?? [])[i])

const memory = new Map<string, string>()
const memoryStorage: StateStorage = {
  getItem: (name) => memory.get(name) ?? null,
  setItem: (name, value) => void memory.set(name, value),
  removeItem: (name) => void memory.delete(name),
}

/** localStorage where it exists, otherwise an in-memory stand-in (tests in the node environment). */
function storage(): StateStorage {
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch {
    // Access can throw when storage is blocked.
  }
  return memoryStorage
}

/** The localStorage key the active workout is saved under. */
export const ACTIVE_WORKOUT_STORAGE_KEY = 'soma.active-workout'

let finishing = false

// --- the store ---------------------------------------------------------------

export const useActiveWorkout = create<ActiveWorkoutState>()(
  persist(
    (set, get) => {
      /** Recompute the live record flags of every logged set of an exercise. */
      async function refreshRecords(exerciseId: string): Promise<void> {
        const bests = await recordsRepo.bests(exerciseId)
        set((state) => {
          const workout = state.workout
          if (!workout) return state
          const entries = workout.exercises.filter((e) => e.exerciseId === exerciseId)
          const first = entries[0]
          if (!first) return state
          const result = detectSessionRecords(
            bests,
            { workoutId: workout.id, ts: workout.startedAt, tracking: first.tracking, sets: entries.flatMap((e) => e.sets) },
            { formula: workout.prefs.e1rmFormula },
          )
          let changed = false
          const exercises = workout.exercises.map((exercise) => {
            if (exercise.exerciseId !== exerciseId) return exercise
            let touched = false
            const sets = exercise.sets.map((s) => {
              const want = s.done ? result.setRecords.get(s.id) : undefined
              if (sameFlags(s.prs, want)) return s
              touched = true
              const { prs: _prs, ...rest } = s
              return want && want.length > 0 ? { ...rest, prs: [...want] } : rest
            })
            if (!touched) return exercise
            changed = true
            return { ...exercise, sets }
          })
          return changed ? { workout: { ...workout, exercises } } : state
        })
      }

      async function canStart(options: StartOptions | undefined): Promise<Settings | undefined> {
        if (get().workout && !options?.replace) return undefined
        return settingsRepo.get()
      }

      async function buildFromRoutine(
        routineId: string,
        settings: Settings,
        modifiers: { intensity?: number; setDelta?: number } = {},
      ): Promise<{ name: string; exercises: ActiveExercise[] } | undefined> {
        const routine = await routinesRepo.get(routineId)
        if (!routine) return undefined
        await ensureLibrary()
        const unit = settings.units.weight
        const bar = settings.equipment.bars.find((b) => b.id === settings.equipment.defaultBarId) ?? settings.equipment.bars[0]
        const exercises: ActiveExercise[] = []
        for (const entry of routine.exercises) {
          const exercise = peekExercise(entry.exerciseId)
          const tracking = exercise?.tracking ?? 'weight_reps'
          const history = await workoutsRepo.exerciseHistory(entry.exerciseId, { limit: 6 })
          const suggestion = suggestNextSession({
            templates: entry.sets,
            rule: entry.progression ?? settings.defaultProgression,
            history: toPastSessions(history),
            tracking,
            incrementKg: resolveIncrementKg(exercise?.equipment ?? 'other', settings.equipment.incrementsKg, unit),
            barKg: exercise?.equipment === 'barbell' ? (bar?.weightKg ?? 0) : 0,
            formatWeight: (kg) => describeWeight(kg, unit),
            ...(modifiers.intensity !== undefined ? { intensity: modifiers.intensity } : {}),
            ...(modifiers.setDelta !== undefined ? { setDelta: modifiers.setDelta } : {}),
          })
          // Per-set rest from the routine applies when the suggestion kept the routine's set list.
          const aligned = suggestion.sets.length === entry.sets.length
          const active: ActiveExercise = {
            id: newId(),
            exerciseId: entry.exerciseId,
            tracking,
            sets: suggestion.sets.map((s, i) =>
              blankSet(s.type, targetFrom(s), aligned ? (entry.sets[i] as SetTemplate).restSec : undefined),
            ),
            suggestion: {
              action: suggestion.action,
              reasons: suggestion.reasons,
              wouldChange: suggestion.wouldChange,
              rule: suggestion.rule,
            },
          }
          if (entry.note) active.note = entry.note
          if (entry.supersetId !== undefined) active.supersetId = entry.supersetId
          if (entry.restSec !== undefined) active.restSec = entry.restSec
          exercises.push(active)
        }
        return { name: routine.name, exercises }
      }

      function begin(workout: Omit<ActiveWorkout, 'id' | 'startedAt'>): void {
        set({ workout: { ...workout, id: newId(), startedAt: Date.now() }, rest: null, minimised: false })
      }

      return {
        workout: null,
        rest: null,
        minimised: false,

        async startEmpty(options) {
          const settings = await canStart(options)
          if (!settings) return false
          begin({ name: options?.name?.trim() || 'Workout', exercises: [], prefs: prefsFrom(settings) })
          return true
        },

        async startFromRoutine(routineId, options) {
          const settings = await canStart(options)
          if (!settings) return false
          const built = await buildFromRoutine(routineId, settings)
          if (!built || (get().workout && !options?.replace)) return false
          begin({ name: options?.name?.trim() || built.name, routineId, exercises: built.exercises, prefs: prefsFrom(settings) })
          return true
        },

        async startProgramSession(options) {
          const settings = await canStart(options)
          if (!settings) return false
          const session = await programsRepo.next()
          if (!session?.routine) return false
          const modifiers: { intensity?: number; setDelta?: number } = {}
          if (session.week.intensity !== undefined) modifiers.intensity = session.week.intensity
          if (session.week.setDelta !== undefined) modifiers.setDelta = session.week.setDelta
          const built = await buildFromRoutine(session.routine.id, settings, modifiers)
          if (!built || (get().workout && !options?.replace)) return false
          begin({
            name: options?.name?.trim() || session.day.name || built.name,
            routineId: session.routine.id,
            program: { programId: session.program.id, weekIndex: session.weekIndex, dayIndex: session.dayIndex },
            exercises: built.exercises,
            prefs: prefsFrom(settings),
            ...(session.week.deload || (session.week.intensity ?? 1) < 1 ? { deload: true } : {}),
          })
          return true
        },

        async repeatWorkout(workoutId, options) {
          const settings = await canStart(options)
          if (!settings) return false
          const source = await workoutsRepo.get(workoutId)
          if (!source) return false
          await ensureLibrary()
          const exercises: ActiveExercise[] = []
          for (const entry of source.exercises) {
            const done = entry.sets.filter((s) => s.done)
            if (done.length === 0) continue
            const active: ActiveExercise = {
              id: newId(),
              exerciseId: entry.exerciseId,
              tracking: peekExercise(entry.exerciseId)?.tracking ?? 'weight_reps',
              sets: done.map((s) => blankSet(s.type, targetFrom(s))),
            }
            if (entry.note) active.note = entry.note
            if (entry.supersetId !== undefined) active.supersetId = entry.supersetId
            if (entry.restSec !== undefined) active.restSec = entry.restSec
            exercises.push(active)
          }
          if (get().workout && !options?.replace) return false
          begin({
            name: options?.name?.trim() || source.name,
            exercises,
            prefs: prefsFrom(settings),
            ...(source.routineId ? { routineId: source.routineId } : {}),
          })
          return true
        },

        async finish(options = {}) {
          const workout = get().workout
          if (!workout) return { ok: false, reason: 'no_active_workout' }
          if (finishing) return { ok: false, reason: 'busy' }
          const exercises = workout.exercises
            .map((e) => toWorkoutExercise(e, options.keepUnfinishedSets ?? false))
            .filter((e): e is WorkoutExercise => e !== undefined)
          if (exercises.length === 0) return { ok: false, reason: 'no_completed_sets' }
          finishing = true
          try {
            const saved = await workoutsRepo.saveFinished({
              id: workout.id,
              name: options.name?.trim() || workout.name,
              startedAt: workout.startedAt,
              endedAt: options.endedAt ?? Date.now(),
              exercises,
              ...(workout.note ? { note: workout.note } : {}),
              ...(workout.routineId ? { routineId: workout.routineId } : {}),
              ...(workout.program ? { program: workout.program } : {}),
              ...(workout.deload ? { deload: true } : {}),
            })
            // Only now is it safe to let go of the in-progress copy.
            set({ workout: null, rest: null, minimised: false })
            return { ok: true, workoutId: saved.workout.id, workout: saved.workout, records: saved.records }
          } finally {
            finishing = false
          }
        },

        discard() {
          set({ workout: null, rest: null, minimised: false })
        },

        minimise() {
          if (get().workout) set({ minimised: true })
        },

        resume() {
          set({ minimised: false })
        },

        setName(name) {
          set((state) => (state.workout ? { workout: { ...state.workout, name } } : state))
        },

        setNote(note) {
          set((state) => {
            if (!state.workout) return state
            const { note: _note, ...rest } = state.workout
            return { workout: note ? { ...rest, note } : rest }
          })
        },

        async addExercises(exercises) {
          if (!get().workout) return []
          const built: ActiveExercise[] = []
          for (const exercise of exercises) {
            const [last, meta] = await Promise.all([workoutsRepo.lastPerformance(exercise.id), exercisesRepo.getMeta(exercise.id)])
            const entry: ActiveExercise = {
              id: newId(),
              exerciseId: exercise.id,
              tracking: exercise.tracking,
              sets: setsFromHistory(exercise.tracking, last),
            }
            // The rest the user keeps for this exercise comes with it, as it does into a routine.
            if (meta?.restSec !== undefined) entry.restSec = meta.restSec
            built.push(entry)
          }
          let added: string[] = []
          set((state) => {
            if (!state.workout) return state
            added = built.map((e) => e.id)
            return { workout: { ...state.workout, exercises: [...state.workout.exercises, ...built] } }
          })
          return added
        },

        removeExercise(id) {
          set((state) => {
            const workout = state.workout
            if (!workout) return state
            const removed = workout.exercises.find((e) => e.id === id)
            if (!removed) return state
            let exercises = workout.exercises.filter((e) => e.id !== id)
            // A superset left with a single entry is no longer a superset.
            const group = removed.supersetId
            if (group !== undefined && exercises.filter((e) => e.supersetId === group).length === 1) {
              exercises = exercises.map((e) => {
                if (e.supersetId !== group) return e
                const { supersetId: _supersetId, ...rest } = e
                return rest
              })
            }
            const rest = state.rest?.exerciseId === id ? null : state.rest
            return { workout: { ...workout, exercises }, rest }
          })
        },

        moveExercise(fromIndex, toIndex) {
          set((state) => {
            const workout = state.workout
            if (!workout) return state
            const count = workout.exercises.length
            if (fromIndex < 0 || fromIndex >= count || fromIndex === toIndex) return state
            const exercises = [...workout.exercises]
            const [moved] = exercises.splice(fromIndex, 1) as [ActiveExercise]
            exercises.splice(Math.max(0, Math.min(count - 1, toIndex)), 0, moved)
            return { workout: { ...workout, exercises } }
          })
        },

        async replaceExercise(id, exercise) {
          const [last, meta] = await Promise.all([workoutsRepo.lastPerformance(exercise.id), exercisesRepo.getMeta(exercise.id)])
          set((state) => {
            if (!state.workout) return state
            return {
              workout: mapExercise(state.workout, id, (current) => {
                const fresh = setsFromHistory(exercise.tracking, last)
                // Keep the planned number of sets; take targets from the new exercise's history.
                const sets = current.sets.map((_, i) => {
                  const template = fresh[Math.min(i, fresh.length - 1)] as ActiveSet
                  return blankSet(template.type, template.target)
                })
                const { suggestion: _suggestion, ...rest } = current
                const next: ActiveExercise = { ...rest, exerciseId: exercise.id, tracking: exercise.tracking, sets }
                // Its own rest takes over; without one, the rest planned for this place in the workout stays.
                if (meta?.restSec !== undefined) next.restSec = meta.restSec
                return next
              }),
            }
          })
        },

        setExerciseNote(id, note) {
          set((state) => {
            if (!state.workout) return state
            return {
              workout: mapExercise(state.workout, id, (exercise) => {
                const { note: _note, ...rest } = exercise
                return note ? { ...rest, note } : rest
              }),
            }
          })
        },

        setExerciseRest(id, restSec) {
          set((state) => {
            if (!state.workout) return state
            return {
              workout: mapExercise(state.workout, id, (exercise) => {
                const { restSec: _restSec, ...rest } = exercise
                return restSec !== undefined && restSec >= 0 ? { ...rest, restSec } : rest
              }),
            }
          })
        },

        createSuperset(ids) {
          set((state) => {
            const workout = state.workout
            if (!workout) return state
            const wanted = new Set(ids)
            const members = workout.exercises.filter((e) => wanted.has(e.id))
            if (members.length < 2) return state
            const supersetId = newId()
            let exercises = workout.exercises.map((e) => (wanted.has(e.id) ? { ...e, supersetId } : e))
            // Dissolve any old superset that this left with a single entry.
            const counts = new Map<string, number>()
            for (const e of exercises) if (e.supersetId !== undefined) counts.set(e.supersetId, (counts.get(e.supersetId) ?? 0) + 1)
            exercises = exercises.map((e) => {
              if (e.supersetId === undefined || (counts.get(e.supersetId) ?? 0) > 1) return e
              const { supersetId: _supersetId, ...rest } = e
              return rest
            })
            return { workout: { ...workout, exercises } }
          })
        },

        removeFromSuperset(id) {
          set((state) => {
            const workout = state.workout
            if (!workout) return state
            const group = workout.exercises.find((e) => e.id === id)?.supersetId
            if (group === undefined) return state
            const remaining = workout.exercises.filter((e) => e.supersetId === group && e.id !== id).length
            const exercises = workout.exercises.map((e) => {
              if (e.supersetId !== group || (e.id !== id && remaining > 1)) return e
              const { supersetId: _supersetId, ...rest } = e
              return rest
            })
            return { workout: { ...workout, exercises } }
          })
        },

        addSet(exerciseId, init) {
          let id: string | undefined
          set((state) => {
            if (!state.workout) return state
            return {
              workout: mapExercise(state.workout, exerciseId, (exercise) => {
                const previous = exercise.sets[exercise.sets.length - 1]
                const base = blankSet(previous && previous.type !== 'warmup' ? previous.type : 'normal')
                if (previous) {
                  // Carry the previous set's numbers forward as this set's targets.
                  const target = targetFrom({ ...previous.target, ...withoutUndefined(previous) } as WorkoutSet)
                  if (target) base.target = target
                  if (previous.restSec !== undefined) base.restSec = previous.restSec
                }
                const next = withoutUndefined({ ...base, ...init, id: base.id })
                id = next.id
                return { ...exercise, sets: [...exercise.sets, next] }
              }),
            }
          })
          return id
        },

        removeSet(exerciseId, setId) {
          set((state) => {
            if (!state.workout) return state
            const workout = mapExercise(state.workout, exerciseId, (exercise) => {
              const sets = exercise.sets.filter((s) => s.id !== setId)
              return sets.length === exercise.sets.length ? exercise : { ...exercise, sets }
            })
            const rest = state.rest?.setId === setId ? null : state.rest
            return workout === state.workout && rest === state.rest ? state : { workout, rest }
          })
          const exercise = get().workout?.exercises.find((e) => e.id === exerciseId)
          if (exercise) void refreshRecords(exercise.exerciseId)
        },

        updateSet(exerciseId, setId, patch) {
          let done = false
          set((state) => {
            if (!state.workout) return state
            return {
              workout: mapSet(state.workout, exerciseId, setId, (current) => {
                const next = withoutUndefined({ ...current, ...patch, id: current.id })
                done = next.done
                return next
              }),
            }
          })
          if (done) {
            const exercise = get().workout?.exercises.find((e) => e.id === exerciseId)
            if (exercise) void refreshRecords(exercise.exerciseId)
          }
        },

        completeSet(exerciseId, setId, options) {
          const now = Date.now()
          let libraryId: string | undefined
          set((state) => {
            const before = state.workout
            if (!before) return state
            let completed: ActiveSet | undefined
            const workout = mapSet(before, exerciseId, setId, (current) => {
              if (current.done) return current
              const next: ActiveSet = { ...current, done: true, completedAt: now }
              const target = current.target
              if (target) {
                if (next.weightKg === undefined && target.weightKg !== undefined) next.weightKg = target.weightKg
                const reps = target.reps ?? target.repsMin
                if (next.reps === undefined && reps !== undefined) next.reps = reps
                if (next.durationSec === undefined && target.durationSec !== undefined) next.durationSec = target.durationSec
                if (next.distanceM === undefined && target.distanceM !== undefined) next.distanceM = target.distanceM
              }
              completed = next
              return next
            })
            if (!completed) return state
            const exercise = workout.exercises.find((e) => e.id === exerciseId) as ActiveExercise
            libraryId = exercise.exerciseId
            let rest = state.rest
            const seconds = options?.rest === false || !findNextSet(workout) ? 0 : restAfter(workout, exercise, completed)
            if (seconds > 0) {
              rest = { startedAt: now, endsAt: now + seconds * 1000, totalSec: seconds, exerciseId, setId }
            }
            return { workout, rest }
          })
          if (libraryId) void refreshRecords(libraryId)
        },

        uncompleteSet(exerciseId, setId) {
          set((state) => {
            if (!state.workout) return state
            const workout = mapSet(state.workout, exerciseId, setId, (current) => {
              if (!current.done) return current
              const { completedAt: _completedAt, prs: _prs, ...rest } = current
              return { ...rest, done: false }
            })
            const rest = state.rest?.setId === setId ? null : state.rest
            return workout === state.workout && rest === state.rest ? state : { workout, rest }
          })
          const exercise = get().workout?.exercises.find((e) => e.id === exerciseId)
          if (exercise) void refreshRecords(exercise.exerciseId)
        },

        toggleSet(exerciseId, setId) {
          const target = get()
            .workout?.exercises.find((e) => e.id === exerciseId)
            ?.sets.find((s) => s.id === setId)
          if (!target) return
          if (target.done) get().uncompleteSet(exerciseId, setId)
          else get().completeSet(exerciseId, setId)
        },

        startRest(seconds, origin) {
          if (!(seconds > 0)) return
          const now = Date.now()
          set({ rest: { startedAt: now, endsAt: now + seconds * 1000, totalSec: seconds, ...origin } })
        },

        addRest(seconds) {
          set((state) => {
            const rest = state.rest
            if (!rest) return state
            const now = Date.now()
            const endsAt = Math.max(now, Math.max(rest.endsAt, now) + seconds * 1000)
            const totalSec = Math.max(0, rest.totalSec + (endsAt - rest.endsAt) / 1000)
            return { rest: { ...rest, endsAt, totalSec } }
          })
        },

        subtractRest(seconds) {
          get().addRest(-seconds)
        },

        skipRest() {
          if (get().rest) set({ rest: null })
        },
      }
    },
    {
      name: ACTIVE_WORKOUT_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(storage),
      partialize: (state) => ({ workout: state.workout, rest: state.rest, minimised: state.minimised }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<Pick<ActiveWorkoutState, 'workout' | 'rest' | 'minimised'>>
        const workout = saved.workout ? { ...saved.workout, prefs: { ...DEFAULT_PREFS, ...saved.workout.prefs } } : null
        // A rest that ran out while the app was closed is of no use any more.
        const rest = workout && saved.rest && saved.rest.endsAt > Date.now() ? saved.rest : null
        return { ...current, workout, rest, minimised: workout ? (saved.minimised ?? false) : false }
      },
    },
  ),
)

// "Delete all data" must also drop the workout in progress.
onDataReset(() => useActiveWorkout.getState().discard())

// --- selectors ---------------------------------------------------------------

/** True while a workout is in progress. */
export const selectIsActive = (state: Pick<ActiveWorkoutState, 'workout'>): boolean => state.workout !== null

/** Whole seconds since the workout started; 0 when none is active. */
export function selectElapsedSec(state: Pick<ActiveWorkoutState, 'workout'>, now: Ts = Date.now()): number {
  return state.workout ? Math.max(0, Math.floor((now - state.workout.startedAt) / 1000)) : 0
}

export interface ActiveTotals {
  /** Entries in the workout. */
  exercises: number
  /** Completed sets, warm-ups excluded. */
  sets: number
  /** All sets, warm-ups excluded. */
  plannedSets: number
  reps: number
  /** Weight x reps over completed non-warm-up sets, kg. */
  volumeKg: number
  /** Record flags on completed sets so far. */
  prs: number
  /** Completed share of all sets (warm-ups included), 0-1. */
  completion: number
}

/** Running totals of the active workout. All zeros when none is active. */
export function selectTotals(state: Pick<ActiveWorkoutState, 'workout'>): ActiveTotals {
  const totals: ActiveTotals = { exercises: 0, sets: 0, plannedSets: 0, reps: 0, volumeKg: 0, prs: 0, completion: 0 }
  const workout = state.workout
  if (!workout) return totals
  let all = 0
  let done = 0
  totals.exercises = workout.exercises.length
  for (const exercise of workout.exercises) {
    for (const set of exercise.sets) {
      all += 1
      if (set.done) done += 1
      if (set.type === 'warmup') continue
      totals.plannedSets += 1
      if (!set.done) continue
      totals.sets += 1
      totals.reps += set.reps ?? 0
      totals.volumeKg += setVolumeKg(set, exercise.tracking)
      totals.prs += set.prs?.length ?? 0
    }
  }
  totals.completion = all > 0 ? done / all : 0
  return totals
}

export interface NextSet {
  /** Id of the entry (not the library exercise id). */
  exerciseId: string
  exerciseIndex: number
  setId: string
  setIndex: number
}

/**
 * The next set to do: the first open set in order, going round by round
 * through supersets. `null` when every set is done or no workout is active.
 */
export function selectNextSet(state: Pick<ActiveWorkoutState, 'workout'>): NextSet | null {
  const workout = state.workout
  if (!workout) return null
  const next = findNextSet(workout)
  if (!next) return null
  return {
    exerciseId: next.exercise.id,
    exerciseIndex: workout.exercises.indexOf(next.exercise),
    setId: next.set.id,
    setIndex: next.exercise.sets.indexOf(next.set),
  }
}

/** Seconds of rest left, rounded up; 0 when the timer has run out or is not running. */
export function selectRestRemainingSec(state: Pick<ActiveWorkoutState, 'rest'>, now: Ts = Date.now()): number {
  return state.rest ? Math.max(0, Math.ceil((state.rest.endsAt - now) / 1000)) : 0
}

/** Share of the rest that has elapsed, 0-1; 1 when it has run out, 0 when no timer is running. */
export function selectRestProgress(state: Pick<ActiveWorkoutState, 'rest'>, now: Ts = Date.now()): number {
  const rest = state.rest
  if (!rest) return 0
  if (!(rest.totalSec > 0)) return 1
  return Math.min(1, Math.max(0, 1 - (rest.endsAt - now) / (rest.totalSec * 1000)))
}

/** The entry with the given id, if it is in the workout. */
export function selectExercise(state: Pick<ActiveWorkoutState, 'workout'>, id: string): ActiveExercise | undefined {
  return state.workout?.exercises.find((e) => e.id === id)
}

/** Superset groups in workout order: each is the list of entry ids performed together. */
export function selectSupersets(state: Pick<ActiveWorkoutState, 'workout'>): string[][] {
  const groups = new Map<string, string[]>()
  for (const exercise of state.workout?.exercises ?? []) {
    if (exercise.supersetId === undefined) continue
    const list = groups.get(exercise.supersetId)
    if (list) list.push(exercise.id)
    else groups.set(exercise.supersetId, [exercise.id])
  }
  return [...groups.values()]
}
