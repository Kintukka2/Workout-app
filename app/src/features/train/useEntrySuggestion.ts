/**
 * What the progression engine would ask for the next time a routine exercise
 * is performed, computed with exactly the inputs the active-workout store
 * uses when a workout starts (`buildFromRoutine` in `@/state`), so the preview
 * and the workout always agree.
 */
import { useMemo } from 'react'
import { useExerciseHistory, useSettings } from '@/data/hooks'
import { useExercise, useLibraryReady } from '@/data/library'
import type { Exercise, ExerciseHistoryEntry, RoutineExercise, Settings } from '@/data/types'
import { toPastSessions } from '@/domain/history'
import { resolveIncrementKg, suggestNextSession, type ProgressionSuggestion } from '@/domain/progression'
import { formatDistance, formatDuration, formatWeight } from '@/ui/format'
import type { SuggestionFormatters } from './progressionText'
import type { TargetFormatters } from './routineMath'

/** Sessions the engine looks back over, as in the store. */
const HISTORY_DEPTH = 6

/** Program-week modifiers, when the session is the running program's next one. */
export interface WeekModifiers {
  intensity?: number
  setDelta?: number
}

/** Weight step the engine falls back to for an exercise, kg. */
export function engineStepKg(exercise: Pick<Exercise, 'equipment'> | undefined, settings: Settings): number {
  return resolveIncrementKg(exercise?.equipment ?? 'other', settings.equipment.incrementsKg, settings.units.weight)
}

/** Pure core, shared by the hook and by tests. */
export function suggestForEntry(
  entry: Pick<RoutineExercise, 'sets' | 'progression'>,
  exercise: Pick<Exercise, 'equipment' | 'tracking'> | undefined,
  history: readonly ExerciseHistoryEntry[],
  settings: Settings,
  modifiers: WeekModifiers = {},
): ProgressionSuggestion {
  const unit = settings.units.weight
  const bar = settings.equipment.bars.find((b) => b.id === settings.equipment.defaultBarId) ?? settings.equipment.bars[0]
  return suggestNextSession({
    templates: entry.sets,
    rule: entry.progression ?? settings.defaultProgression,
    history: toPastSessions(history.slice(0, HISTORY_DEPTH)),
    tracking: exercise?.tracking ?? 'weight_reps',
    incrementKg: engineStepKg(exercise, settings),
    barKg: exercise?.equipment === 'barbell' ? (bar?.weightKg ?? 0) : 0,
    formatWeight: (kg) => formatWeight(kg, unit),
    ...(modifiers.intensity !== undefined ? { intensity: modifiers.intensity } : {}),
    ...(modifiers.setDelta !== undefined ? { setDelta: modifiers.setDelta } : {}),
  })
}

export interface EntrySuggestion {
  suggestion: ProgressionSuggestion
  /** The sessions it was based on, newest first. */
  history: ExerciseHistoryEntry[]
}

/**
 * The suggestion for a routine entry, live: it follows edits to the entry and
 * new workouts. `undefined` while the library or the history is loading.
 */
export function useEntrySuggestion(
  entry: Pick<RoutineExercise, 'exerciseId' | 'sets' | 'progression'> | undefined,
  modifiers?: WeekModifiers,
): EntrySuggestion | undefined {
  const settings = useSettings()
  const ready = useLibraryReady()
  const exercise = useExercise(entry?.exerciseId)
  const history = useExerciseHistory(entry?.exerciseId, { limit: HISTORY_DEPTH })
  const intensity = modifiers?.intensity
  const setDelta = modifiers?.setDelta

  return useMemo(() => {
    if (!entry || !ready || history === undefined) return undefined
    const week: WeekModifiers = {}
    if (intensity !== undefined) week.intensity = intensity
    if (setDelta !== undefined) week.setDelta = setDelta
    return { suggestion: suggestForEntry(entry, exercise, history, settings, week), history }
  }, [entry, ready, exercise, history, settings, intensity, setDelta])
}

/** Formatters in the user's units, for the one-line target and suggestion texts. */
export function useTargetFormatters(): TargetFormatters & SuggestionFormatters {
  const { units } = useSettings()
  return useMemo(
    () => ({
      weight: (kg: number) => formatWeight(kg, units.weight),
      duration: (sec: number) => formatDuration(sec, 'full'),
      distance: (m: number) => (m < 1000 ? `${Math.round(m)} m` : formatDistance(m, units.distance)),
    }),
    [units.weight, units.distance],
  )
}
