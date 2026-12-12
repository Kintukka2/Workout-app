/**
 * Shared pieces of the CSV importers: reading a CSV into rows, and parsing
 * the number, date and duration formats other apps write.
 */
import Papa from 'papaparse'
import type { DistanceUnit, SetType, Ts, WeightUnit } from '../types'

export interface CsvTable {
  headers: string[]
  rows: Record<string, string>[]
  /** Problems the CSV reader reported, as readable text. */
  errors: string[]
}

/** Read CSV text with a header row. The delimiter (comma, semicolon or tab) is detected. */
export function parseCsvTable(text: string): CsvTable {
  const clean = text.replace(/^﻿/, '')
  const result = Papa.parse<Record<string, string>>(clean, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim(),
    delimitersToGuess: [',', ';', '\t'],
  })
  const errors = result.errors
    .filter((e) => e.code !== 'UndetectableDelimiter')
    .map((e) => (e.row !== undefined ? `Row ${e.row + 2}: ${e.message}` : e.message))
  return { headers: result.meta.fields ?? [], rows: result.data, errors }
}

/** Lower-case with single spaces, for comparing header names. */
export function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, ' ')
}

/** A number written with a decimal point or comma. Empty or unreadable text gives `undefined`. */
export function toNumber(value: string | undefined): number | undefined {
  if (value === undefined) return undefined
  const text = value.trim()
  if (text === '') return undefined
  const normalized = text.includes('.') ? text.replace(/,/g, '') : text.replace(',', '.')
  const n = Number(normalized)
  return Number.isFinite(n) ? n : undefined
}

/** A positive number, or `undefined` for empty, zero and negative values (exports write 0 for "not used"). */
export function positive(value: string | undefined): number | undefined {
  const n = toNumber(value)
  return n !== undefined && n > 0 ? n : undefined
}

const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
}

/**
 * A date and time as exports write it, read as local time unless the text
 * carries a zone:
 * `2024-01-17 18:30:05`, `2024-01-17T18:30`, `2024-01-17T18:30:05Z`,
 * `17 Jan 2024, 18:30`.
 */
export function parseDateTime(text: string | undefined): Ts | undefined {
  if (!text) return undefined
  const value = text.trim()
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/.exec(value)
  if (iso) {
    if (iso[7]) {
      const ts = Date.parse(value.replace(' ', 'T'))
      return Number.isFinite(ts) ? ts : undefined
    }
    const [y, m, d, hh, mm, ss] = [iso[1], iso[2], iso[3], iso[4] ?? '12', iso[5] ?? '0', iso[6] ?? '0'].map(Number) as [number, number, number, number, number, number]
    const date = new Date(y, m - 1, d, hh, mm, ss)
    return date.getMonth() === m - 1 ? date.getTime() : undefined
  }
  const named = /^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4}),? (\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(value)
  if (named) {
    const month = MONTHS[(named[2] as string).toLowerCase()]
    if (month === undefined) return undefined
    return new Date(Number(named[3]), month, Number(named[1]), Number(named[4]), Number(named[5]), Number(named[6] ?? 0)).getTime()
  }
  return undefined
}

/**
 * A duration in seconds from `1h 5m`, `45m`, `1h 5m 30s`, `1:05:00`, `65:30`
 * or a plain number of seconds.
 */
export function parseDuration(text: string | undefined): number | undefined {
  if (!text) return undefined
  const value = text.trim().toLowerCase()
  if (value === '') return undefined
  if (/^\d+(\.\d+)?$/.test(value)) return Math.round(Number(value))
  const clock = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(value)
  if (clock) return Number(clock[1] ?? 0) * 3600 + Number(clock[2]) * 60 + Number(clock[3])
  const parts = /^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?:in)?)?\s*(?:(\d+)\s*s)?$/.exec(value)
  if (parts && (parts[1] || parts[2] || parts[3])) {
    return Number(parts[1] ?? 0) * 3600 + Number(parts[2] ?? 0) * 60 + Number(parts[3] ?? 0)
  }
  return undefined
}

/** Weight unit named by text such as `kg`, `lbs`, `Weight (lb)`. */
export function weightUnitFrom(text: string | undefined): WeightUnit | undefined {
  if (!text) return undefined
  const value = text.toLowerCase()
  if (/\bkgs?\b/.test(value)) return 'kg'
  if (/\blbs?\b|pound/.test(value)) return 'lb'
  return undefined
}

/** Distance unit named by text such as `km`, `mi`, `miles`, `Distance (meters)`. */
export function distanceUnitFrom(text: string | undefined): DistanceUnit | 'm' | undefined {
  if (!text) return undefined
  const value = text.toLowerCase()
  if (/\bkm\b|kilomet/.test(value)) return 'km'
  if (/\bmi\b|mile/.test(value)) return 'mi'
  if (/\bm\b|meter|metre/.test(value)) return 'm'
  return undefined
}

// --- the neutral shape both importers produce ----------------------------------

export interface ImportedSet {
  type: SetType
  weightKg?: number
  reps?: number
  rpe?: number
  durationSec?: number
  distanceM?: number
  note?: string
}

export interface ImportedExercise {
  /** The name exactly as the export has it. */
  name: string
  note?: string
  /** Exercises of one workout sharing a key were a superset. */
  supersetKey?: string
  restSec?: number
  sets: ImportedSet[]
}

export interface ImportedWorkout {
  name: string
  startedAt: Ts
  endedAt: Ts
  note?: string
  exercises: ImportedExercise[]
}

export type ImportSource = 'strong' | 'hevy'

/** What a CSV parser returns: workouts with exercise names not yet matched to the library. */
export interface ParsedImport {
  source: ImportSource
  workouts: ImportedWorkout[]
  /** Things worth telling the user: skipped rows, unreadable dates, missing columns. */
  warnings: string[]
  /** Data rows read from the file. */
  rows: number
}

export interface CsvImportOptions {
  /** Unit of weights when the file does not say. Default `kg`. */
  weightUnit?: WeightUnit
  /** Unit of distances when the file does not say. Default `km`. */
  distanceUnit?: DistanceUnit
}

/** Fallback length of a workout whose export has no duration: 2.5 minutes a set, at least 10 minutes. */
export function estimateDurationSec(setCount: number): number {
  return Math.max(600, Math.round(setCount * 150))
}
