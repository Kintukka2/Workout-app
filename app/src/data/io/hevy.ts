/**
 * Hevy CSV import.
 *
 * Hevy writes one row per set:
 *
 * `title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe`
 *
 * Accounts set to imperial units get `weight_lbs` and `distance_miles`
 * instead; the column names say which, so no unit option is needed. Times
 * look like `17 Jan 2024, 18:30` and are read as local time.
 */
import { kmToM, lbToKg, miToM } from '@/domain/units'
import type { SetType } from '../types'
import {
  estimateDurationSec,
  normalizeHeader,
  parseCsvTable,
  parseDateTime,
  positive,
  toNumber,
  type ImportedExercise,
  type ImportedSet,
  type ImportedWorkout,
  type ParsedImport,
} from './csv'

/** True when the header row looks like a Hevy export. */
export function isHevyCsv(headers: readonly string[]): boolean {
  const names = headers.map(normalizeHeader)
  return names.includes('exercise_title') && names.includes('start_time') && names.includes('set_type')
}

const SET_TYPES: Record<string, SetType> = {
  normal: 'normal',
  warmup: 'warmup',
  'warm up': 'warmup',
  dropset: 'drop',
  drop: 'drop',
  failure: 'failure',
}

/** Parse the text of a Hevy CSV export. Pure: nothing is stored. */
export function parseHevyCsv(text: string): ParsedImport {
  const table = parseCsvTable(text)
  const warnings = [...table.errors]
  const names = new Map(table.headers.map((h) => [normalizeHeader(h), h]))
  const cell = (row: Record<string, string>, name: string): string | undefined => {
    const header = names.get(name)
    return header === undefined ? undefined : row[header]
  }

  if (!names.has('exercise_title') || !names.has('start_time')) {
    warnings.unshift('This does not look like a Hevy export: the exercise_title or start_time column is missing.')
    return { source: 'hevy', workouts: [], warnings, rows: table.rows.length }
  }

  interface Draft {
    workout: ImportedWorkout
    hasEnd: boolean
    current?: ImportedExercise
    lastIndex: number
  }
  const drafts = new Map<string, Draft>()
  let badDates = 0
  let emptySets = 0

  for (const row of table.rows) {
    const exerciseName = cell(row, 'exercise_title')?.trim()
    if (!exerciseName) continue
    const startText = cell(row, 'start_time')
    const startedAt = parseDateTime(startText)
    if (startedAt === undefined) {
      badDates += 1
      continue
    }
    const title = cell(row, 'title')?.trim() || 'Workout'
    const key = `${startText}|${title}`
    let draft = drafts.get(key)
    if (!draft) {
      const endedAt = parseDateTime(cell(row, 'end_time'))
      const hasEnd = endedAt !== undefined && endedAt >= startedAt
      draft = {
        workout: { name: title, startedAt, endedAt: hasEnd ? (endedAt as number) : startedAt, exercises: [] },
        hasEnd,
        lastIndex: -1,
      }
      const note = cell(row, 'description')?.trim()
      if (note) draft.workout.note = note
      drafts.set(key, draft)
    }

    // A new entry starts when the exercise changes or its set numbering starts over.
    const index = toNumber(cell(row, 'set_index')) ?? draft.lastIndex + 1
    if (!draft.current || draft.current.name !== exerciseName || index <= draft.lastIndex) {
      const exercise: ImportedExercise = { name: exerciseName, sets: [] }
      const note = cell(row, 'exercise_notes')?.trim()
      if (note) exercise.note = note
      const superset = cell(row, 'superset_id')?.trim()
      if (superset) exercise.supersetKey = superset
      draft.workout.exercises.push(exercise)
      draft.current = exercise
    }
    draft.lastIndex = index

    const set: ImportedSet = { type: SET_TYPES[(cell(row, 'set_type') ?? '').trim().toLowerCase()] ?? 'normal' }
    const kg = positive(cell(row, 'weight_kg'))
    const lbs = positive(cell(row, 'weight_lbs'))
    if (kg !== undefined) set.weightKg = kg
    else if (lbs !== undefined) set.weightKg = lbToKg(lbs)
    const reps = positive(cell(row, 'reps'))
    if (reps !== undefined) set.reps = Math.round(reps)
    const km = positive(cell(row, 'distance_km'))
    const miles = positive(cell(row, 'distance_miles'))
    if (km !== undefined) set.distanceM = kmToM(km)
    else if (miles !== undefined) set.distanceM = miToM(miles)
    const seconds = positive(cell(row, 'duration_seconds'))
    if (seconds !== undefined) set.durationSec = Math.round(seconds)
    const rpe = toNumber(cell(row, 'rpe'))
    if (rpe !== undefined && rpe >= 1 && rpe <= 10) set.rpe = rpe

    if (set.reps === undefined && set.durationSec === undefined && set.distanceM === undefined) {
      emptySets += 1
      continue
    }
    draft.current.sets.push(set)
  }

  const workouts: ImportedWorkout[] = []
  for (const draft of drafts.values()) {
    const workout = draft.workout
    workout.exercises = workout.exercises.filter((e) => e.sets.length > 0)
    if (workout.exercises.length === 0) continue
    if (!draft.hasEnd) {
      const setCount = workout.exercises.reduce((sum, e) => sum + e.sets.length, 0)
      workout.endedAt = workout.startedAt + estimateDurationSec(setCount) * 1000
    }
    workouts.push(workout)
  }
  workouts.sort((a, b) => a.startedAt - b.startedAt)

  if (badDates > 0) warnings.push(`${badDates} row${badDates === 1 ? '' : 's'} skipped: the start time could not be read.`)
  if (emptySets > 0) warnings.push(`${emptySets} set${emptySets === 1 ? '' : 's'} skipped: no reps, time or distance.`)
  return { source: 'hevy', workouts, warnings, rows: table.rows.length }
}
