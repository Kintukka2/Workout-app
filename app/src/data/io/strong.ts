/**
 * Strong CSV import.
 *
 * Strong has written several layouts over the years; all of them are read:
 *
 * - `Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE`
 * - `Date;Workout Name;Exercise Name;Set Order;Weight;Weight Unit;Reps;RPE;Distance;Distance Unit;Seconds;Notes;Workout Notes;Workout Duration`
 * - `Workout #,Date,Workout Name,Duration (sec),Exercise Name,Set Order,Weight (kg),Reps,RPE,Distance (meters),Seconds,Notes,Workout Notes`
 *
 * Columns are found by name, so order does not matter. The weight unit comes
 * from a `Weight Unit` column or a unit in the header when there is one,
 * otherwise from `options.weightUnit` (the older layout does not say).
 *
 * `Set Order` is a number for working sets, `W` for warm-ups, `D` for drop
 * sets and `F` for sets to failure. `Rest Timer` and `Note` rows set the
 * exercise's rest and note.
 */
import { kmToM, lbToKg, miToM } from '@/domain/units'
import type { SetType } from '../types'
import {
  distanceUnitFrom,
  estimateDurationSec,
  normalizeHeader,
  parseCsvTable,
  parseDateTime,
  parseDuration,
  positive,
  toNumber,
  weightUnitFrom,
  type CsvImportOptions,
  type ImportedExercise,
  type ImportedSet,
  type ImportedWorkout,
  type ParsedImport,
} from './csv'

/** True when the header row looks like a Strong export. */
export function isStrongCsv(headers: readonly string[]): boolean {
  const names = headers.map(normalizeHeader)
  return names.includes('exercise name') && names.includes('set order') && names.includes('date')
}

function setTypeFrom(order: string): SetType {
  const value = order.trim().toLowerCase()
  if (value.startsWith('w')) return 'warmup'
  if (value.startsWith('d')) return 'drop'
  if (value.startsWith('f')) return 'failure'
  return 'normal'
}

/** Parse the text of a Strong CSV export. Pure: nothing is stored. */
export function parseStrongCsv(text: string, options: CsvImportOptions = {}): ParsedImport {
  const table = parseCsvTable(text)
  const warnings = [...table.errors]
  const column = (pattern: RegExp): string | undefined => table.headers.find((h) => pattern.test(normalizeHeader(h)))

  const col = {
    date: column(/^date$/),
    number: column(/^workout #$/),
    workout: column(/^workout name$/),
    duration: column(/^(workout )?duration( \(.*\))?$/),
    exercise: column(/^exercise name$/),
    order: column(/^set order$/),
    weight: column(/^weight( \(.*\))?$/),
    weightUnit: column(/^weight unit$/),
    reps: column(/^reps$/),
    rpe: column(/^rpe$/),
    distance: column(/^distance( \(.*\))?$/),
    distanceUnit: column(/^distance unit$/),
    seconds: column(/^seconds$/),
    notes: column(/^notes$/),
    workoutNotes: column(/^workout notes$/),
  }

  if (!col.date || !col.exercise) {
    warnings.unshift('This does not look like a Strong export: the Date or Exercise Name column is missing.')
    return { source: 'strong', workouts: [], warnings, rows: table.rows.length }
  }

  const headerWeightUnit = weightUnitFrom(col.weight)
  const headerDistanceUnit = distanceUnitFrom(col.distance)
  const cell = (row: Record<string, string>, name: string | undefined): string | undefined =>
    name === undefined ? undefined : row[name]

  interface Draft {
    workout: ImportedWorkout
    durationSec?: number
    exercises: Map<string, ImportedExercise>
  }
  const drafts = new Map<string, Draft>()
  let badDates = 0
  let emptySets = 0

  for (const row of table.rows) {
    const exerciseName = cell(row, col.exercise)?.trim()
    if (!exerciseName) continue
    const dateText = cell(row, col.date)
    const startedAt = parseDateTime(dateText)
    if (startedAt === undefined) {
      badDates += 1
      continue
    }
    const workoutName = cell(row, col.workout)?.trim() || 'Workout'
    const key = cell(row, col.number)?.trim() || `${dateText}|${workoutName}`
    let draft = drafts.get(key)
    if (!draft) {
      draft = { workout: { name: workoutName, startedAt, endedAt: startedAt, exercises: [] }, exercises: new Map() }
      const duration = parseDuration(cell(row, col.duration))
      if (duration !== undefined && duration > 0) draft.durationSec = duration
      const note = cell(row, col.workoutNotes)?.trim()
      if (note) draft.workout.note = note
      drafts.set(key, draft)
    }

    let exercise = draft.exercises.get(exerciseName)
    if (!exercise) {
      exercise = { name: exerciseName, sets: [] }
      draft.exercises.set(exerciseName, exercise)
      draft.workout.exercises.push(exercise)
    }

    const order = cell(row, col.order) ?? ''
    const note = cell(row, col.notes)?.trim()
    if (/^rest timer$/i.test(order.trim())) {
      const rest = positive(cell(row, col.seconds))
      if (rest !== undefined) exercise.restSec = rest
      continue
    }
    if (/^note$/i.test(order.trim())) {
      if (note) exercise.note = exercise.note ? `${exercise.note}\n${note}` : note
      continue
    }

    const set: ImportedSet = { type: setTypeFrom(order) }
    const weight = positive(cell(row, col.weight))
    if (weight !== undefined) {
      const unit = weightUnitFrom(cell(row, col.weightUnit)) ?? headerWeightUnit ?? options.weightUnit ?? 'kg'
      set.weightKg = unit === 'lb' ? lbToKg(weight) : weight
    }
    const reps = positive(cell(row, col.reps))
    if (reps !== undefined) set.reps = Math.round(reps)
    const rpe = toNumber(cell(row, col.rpe))
    if (rpe !== undefined && rpe >= 1 && rpe <= 10) set.rpe = rpe
    const distance = positive(cell(row, col.distance))
    if (distance !== undefined) {
      const unit = distanceUnitFrom(cell(row, col.distanceUnit)) ?? headerDistanceUnit ?? options.distanceUnit ?? 'km'
      set.distanceM = unit === 'm' ? distance : unit === 'mi' ? miToM(distance) : kmToM(distance)
    }
    const seconds = positive(cell(row, col.seconds))
    if (seconds !== undefined) set.durationSec = Math.round(seconds)
    if (note) set.note = note

    if (set.reps === undefined && set.durationSec === undefined && set.distanceM === undefined) {
      emptySets += 1
      continue
    }
    exercise.sets.push(set)
  }

  const workouts: ImportedWorkout[] = []
  for (const draft of drafts.values()) {
    const workout = draft.workout
    workout.exercises = workout.exercises.filter((e) => e.sets.length > 0)
    if (workout.exercises.length === 0) continue
    const setCount = workout.exercises.reduce((sum, e) => sum + e.sets.length, 0)
    workout.endedAt = workout.startedAt + (draft.durationSec ?? estimateDurationSec(setCount)) * 1000
    workouts.push(workout)
  }
  workouts.sort((a, b) => a.startedAt - b.startedAt)

  if (badDates > 0) warnings.push(`${badDates} row${badDates === 1 ? '' : 's'} skipped: the date could not be read.`)
  if (emptySets > 0) warnings.push(`${emptySets} set${emptySets === 1 ? '' : 's'} skipped: no reps, time or distance.`)
  return { source: 'strong', workouts, warnings, rows: table.rows.length }
}
