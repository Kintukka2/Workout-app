/**
 * CSV export of workouts: one row per set, in a layout Strong users will
 * recognise (and that `parseStrongCsv()` reads back).
 */
import Papa from 'papaparse'
import { kgToLb, round } from '@/domain/units'
import { db } from '../db'
import { UNKNOWN_EXERCISE_NAME } from '../library'
import { ensureLibrary, getLibrarySnapshot } from '../library/store'
import type { DayRange, SetType, Ts, WeightUnit, Workout } from '../types'
import { inDayRange } from '../repos/util'

export interface WorkoutCsvOptions {
  /** Looks up the name of an exercise. */
  exerciseName: (exerciseId: string) => string
  /** Unit weights are written in. Default `kg`. */
  weightUnit?: WeightUnit
  /** Include sets that were not completed. Default false. */
  includeUnfinished?: boolean
}

const pad = (n: number): string => (n < 10 ? `0${n}` : String(n))

/** `2026-03-02 18:30:05` in local time. */
export function formatCsvDateTime(ts: Ts): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

const TYPE_LETTER: Record<SetType, string> = { normal: '', warmup: 'W', drop: 'D', failure: 'F' }

/**
 * Workouts as CSV text, oldest first, one row per set.
 *
 * Columns: `Date, Workout Name, Duration (sec), Exercise Name, Set Order,
 * Weight (kg), Reps, RPE, Distance (meters), Seconds, Notes, Workout Notes,
 * Records`. Working sets are numbered; warm-up, drop and failure sets are
 * marked `W`, `D` and `F` in `Set Order`. With `weightUnit: 'lb'` the weight
 * column is `Weight (lb)`.
 */
export function workoutsToCsv(workouts: readonly Workout[], options: WorkoutCsvOptions): string {
  const unit = options.weightUnit ?? 'kg'
  const fields = [
    'Date',
    'Workout Name',
    'Duration (sec)',
    'Exercise Name',
    'Set Order',
    `Weight (${unit})`,
    'Reps',
    'RPE',
    'Distance (meters)',
    'Seconds',
    'Notes',
    'Workout Notes',
    'Records',
  ]
  const data: (string | number)[][] = []
  const sorted = [...workouts].sort((a, b) => a.startedAt - b.startedAt)
  for (const workout of sorted) {
    const date = formatCsvDateTime(workout.startedAt)
    for (const entry of workout.exercises) {
      const name = options.exerciseName(entry.exerciseId)
      let number = 0
      if (entry.note) {
        data.push([date, workout.name, workout.durationSec, name, 'Note', '', '', '', '', '', entry.note, workout.note ?? '', ''])
      }
      for (const set of entry.sets) {
        if (!set.done && !options.includeUnfinished) continue
        if (set.type === 'normal') number += 1
        const weight = set.weightKg === undefined ? '' : round(unit === 'lb' ? kgToLb(set.weightKg) : set.weightKg, 2)
        data.push([
          date,
          workout.name,
          workout.durationSec,
          name,
          set.type === 'normal' ? number : TYPE_LETTER[set.type],
          weight,
          set.reps ?? '',
          set.rpe ?? '',
          set.distanceM === undefined ? '' : round(set.distanceM, 1),
          set.durationSec ?? '',
          set.note ?? '',
          workout.note ?? '',
          (set.prs ?? []).join(' '),
        ])
      }
    }
  }
  // With no rows the writer leaves a trailing newline after the header; drop it for a consistent result.
  return Papa.unparse({ fields, data }, { newline: '\n' }).replace(/\n$/, '')
}

/**
 * Export stored workouts (all, or a day range) as CSV text in the user's
 * weight unit or the one given.
 */
export async function exportWorkoutsCsv(options: { range?: DayRange; weightUnit?: WeightUnit } = {}): Promise<string> {
  await ensureLibrary()
  const library = getLibrarySnapshot().byId
  const workouts = await inDayRange(db.workouts, options.range ?? {}).toArray()
  return workoutsToCsv(workouts, {
    exerciseName: (id) => library.get(id)?.name ?? UNKNOWN_EXERCISE_NAME,
    ...(options.weightUnit ? { weightUnit: options.weightUnit } : {}),
  })
}

/** The CSV export as a downloadable Blob. */
export async function exportWorkoutsCsvBlob(options: { range?: DayRange; weightUnit?: WeightUnit } = {}): Promise<Blob> {
  return new Blob([await exportWorkoutsCsv(options)], { type: 'text/csv' })
}
