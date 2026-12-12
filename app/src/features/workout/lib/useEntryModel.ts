/**
 * Everything a card, a row or the number pad needs to know about one entry
 * of the active workout: the exercise, the columns for its tracking type in
 * the user's units, the names of its sets and the matching sets of the
 * previous session.
 */
import { useMemo } from 'react'
import { useExercise, useExerciseMeta, useLastPerformance, useLibraryReady, useSettings } from '@/data/hooks'
import { UNKNOWN_EXERCISE_NAME } from '@/data/library'
import type { Exercise, ExerciseHistoryEntry, WorkoutSet } from '@/data/types'
import { resolveIncrementKg } from '@/domain/progression'
import { useActiveExercise, type ActiveExercise } from '@/state'
import { columnsFor, hasLoad, labelSets, type ColumnDef, type SessionUnits, type SetLabel } from './fields'
import { matchPrevious } from './previous'

/** Equipment loaded with plates on a bar. */
const BAR_EQUIPMENT: ReadonlySet<Exercise['equipment']> = new Set(['barbell', 'ez_bar', 'trap_bar'])

export interface EntryModel {
  entry: ActiveExercise
  /** `undefined` while the library loads, and for an exercise that no longer exists. */
  exercise: Exercise | undefined
  name: string
  units: SessionUnits
  /** Smallest weight step for the exercise's equipment, kg. */
  incrementKg: number
  columns: ColumnDef[]
  labels: SetLabel[]
  /** The previous session's set matching each set, by index. */
  previous: (WorkoutSet | undefined)[]
  /** The previous session. `undefined` while loading, `null` when the exercise is new. */
  last: ExerciseHistoryEntry | null | undefined
  showRpe: boolean
  /** A plate calculator makes sense for this entry's load. */
  plates: boolean
}

export function useEntryModel(entryId: string | undefined): EntryModel | undefined {
  const entry = useActiveExercise(entryId)
  const exercise = useExercise(entry?.exerciseId)
  const libraryReady = useLibraryReady()
  const settings = useSettings()
  const last = useLastPerformance(entry?.exerciseId)
  const meta = useExerciseMeta(entry?.exerciseId)

  const weightUnit = settings.units.weight
  const distanceUnit = settings.units.distance
  const equipment = exercise?.equipment ?? 'other'
  // The user's own step for this exercise, else the step of its equipment.
  const incrementKg = meta?.incrementKg ?? resolveIncrementKg(equipment, settings.equipment.incrementsKg, weightUnit)
  const tracking = entry?.tracking
  // RPE is offered unless it was switched off in settings. An RPE rule sets its
  // targets from logged efforts, so its exercises show the column regardless.
  const showRpe = settings.showRpe !== false || entry?.suggestion?.rule === 'rpe'

  const units = useMemo<SessionUnits>(() => ({ weight: weightUnit, distance: distanceUnit }), [weightUnit, distanceUnit])
  const columns = useMemo(
    () => (tracking ? columnsFor(tracking, { units, incrementKg, showRpe }) : []),
    [tracking, units, incrementKg, showRpe],
  )
  const sets = entry?.sets
  const labels = useMemo(() => labelSets(sets ?? []), [sets])
  const previous = useMemo(() => matchPrevious(sets ?? [], last?.sets), [sets, last])

  if (!entry || !tracking) return undefined
  return {
    entry,
    exercise,
    name: exercise?.name ?? (libraryReady ? UNKNOWN_EXERCISE_NAME : ''),
    units,
    incrementKg,
    columns,
    labels,
    previous,
    last,
    showRpe,
    plates: hasLoad(tracking) && BAR_EQUIPMENT.has(equipment),
  }
}
