/**
 * What a set row is made of, by how the exercise is tracked: which columns it
 * has, how each stored value is shown and typed in the user's units, and the
 * order the number pad walks through them.
 *
 * Storage is SI (kg, metres, seconds). Everything here converts at the edge
 * and nothing reads settings: callers pass the units.
 */
import type { DistanceUnit, EquipmentId, ExerciseMeta, SetType, TrackingType, WeightUnit, WorkoutSet } from '@/data/types'
import { resolveIncrementKg } from '@/domain/progression'
import { clamp, fromDisplayDistance, fromDisplayWeight, round, roundToStep, toDisplayDistance, toDisplayWeight } from '@/domain/units'
import { formatNumber, formatTimer, formatWeight } from '@/ui/format'

export interface SessionUnits {
  weight: WeightUnit
  distance: DistanceUnit
}

/** A number a set can hold. */
export type ValueKey = 'weightKg' | 'reps' | 'rpe' | 'durationSec' | 'distanceM'

/** The values of a set, without its identity or state. */
export type SetValues = Partial<Pick<WorkoutSet, ValueKey>>

/**
 * One stop of the number pad. A column usually has one; the time of a cardio
 * set has two (minutes, then seconds).
 */
export type PadStepId = 'weightKg' | 'reps' | 'rpe' | 'durationSec' | 'durationMin' | 'durationRem' | 'distanceM'

export interface PadStep {
  id: PadStepId
  /** The stored value this step edits. */
  key: ValueKey
  /** Name of the field on the pad: `Weight`, `Reps`, `Minutes`. */
  label: string
  /** Unit after the value on the pad. */
  unit: string
  /** Size of the pad's plus and minus keys, in the shown unit. */
  step: number
  decimals: number
  max: number
  /** The number the pad shows for a stored value. */
  read: (stored: number | undefined) => number | null
  /** The value to store once `typed` has been entered; `undefined` clears the field. */
  write: (typed: number | null, stored: number | undefined) => number | undefined
}

export interface ColumnDef {
  key: ValueKey
  /** Column heading. A unit keeps its case (`kg`, `km`); words are set in caps by the row. */
  header: string
  /** True when `header` is a unit rather than a word. */
  headerIsUnit: boolean
  /** Width of the column in pixels. */
  width: number
  /** Text of a cell. */
  format: (stored: number | undefined) => string
  steps: PadStep[]
  /** Ticking a set fills this column from its placeholder when it is empty. */
  accept: boolean
  /** The column holds a load that plates can be worked out for. */
  loadable?: boolean
  /** The column can be filled by the stopwatch. */
  timed?: boolean
}

export interface FieldOptions {
  units: SessionUnits
  /** Smallest weight step for the exercise's equipment, kg. */
  incrementKg: number
  /** Add the RPE column. */
  showRpe?: boolean
}

/**
 * The smallest weight step of an exercise in the logger, kg: the step the
 * user set for the exercise itself (`ExerciseMeta.incrementKg`, on its page),
 * else the step of its equipment. It applies to every entry of a workout,
 * whether it came from a routine or was added on the way.
 *
 * @param equipmentStepsKg the user's steps per kind of equipment (`settings.equipment.incrementsKg`)
 */
export function weightStepKg(
  meta: Pick<ExerciseMeta, 'incrementKg'> | undefined,
  equipment: EquipmentId,
  equipmentStepsKg: Partial<Record<EquipmentId, number>> | undefined,
  unit: WeightUnit,
): number {
  const own = meta?.incrementKg
  return own !== undefined && own > 0 ? own : resolveIncrementKg(equipment, equipmentStepsKg, unit)
}

const EMPTY_CELL = ''

function weightColumn(sign: '' | '+' | '−', label: string, options: FieldOptions, narrow: boolean): ColumnDef {
  const unit = options.units.weight
  const decimals = unit === 'kg' ? 2 : 1
  const step = Math.max(unit === 'kg' ? 0.25 : 0.5, round(toDisplayWeight(options.incrementKg, unit), 2))
  return {
    key: 'weightKg',
    header: `${sign}${unit}`,
    headerIsUnit: true,
    width: narrow ? 68 : 76,
    format: (kg) => (kg === undefined ? EMPTY_CELL : formatWeight(kg, unit, { unit: false })),
    accept: true,
    loadable: sign === '',
    steps: [
      {
        id: 'weightKg',
        key: 'weightKg',
        label,
        unit,
        step,
        decimals,
        max: unit === 'kg' ? 1000 : 2200,
        read: (kg) => (kg === undefined ? null : round(toDisplayWeight(kg, unit), decimals)),
        write: (typed) => (typed === null ? undefined : round(fromDisplayWeight(typed, unit), 4)),
      },
    ],
  }
}

function repsColumn(narrow: boolean): ColumnDef {
  return {
    key: 'reps',
    header: 'Reps',
    headerIsUnit: false,
    width: narrow ? 56 : 60,
    format: (reps) => (reps === undefined ? EMPTY_CELL : formatNumber(reps)),
    accept: true,
    steps: [
      {
        id: 'reps',
        key: 'reps',
        label: 'Reps',
        unit: 'reps',
        step: 1,
        decimals: 0,
        max: 999,
        read: (reps) => reps ?? null,
        write: (typed) => (typed === null ? undefined : Math.round(typed)),
      },
    ],
  }
}

function rpeColumn(): ColumnDef {
  return {
    key: 'rpe',
    header: 'RPE',
    headerIsUnit: false,
    width: 40,
    format: (rpe) => (rpe === undefined ? EMPTY_CELL : formatNumber(rpe, { maxDecimals: 1 })),
    // An effort is reported, never assumed: a target RPE is not copied in on completion.
    accept: false,
    steps: [
      {
        id: 'rpe',
        key: 'rpe',
        label: 'RPE',
        unit: 'of 10',
        step: 0.5,
        decimals: 1,
        max: 10,
        read: (rpe) => rpe ?? null,
        write: (typed) => (typed === null || typed <= 0 ? undefined : clamp(roundToStep(typed, 0.5), 1, 10)),
      },
    ],
  }
}

/** A hold, typed in seconds. */
function holdColumn(): ColumnDef {
  return {
    key: 'durationSec',
    header: 'Time',
    headerIsUnit: false,
    width: 84,
    format: (sec) => (sec === undefined ? EMPTY_CELL : formatTimer(sec)),
    accept: true,
    timed: true,
    steps: [
      {
        id: 'durationSec',
        key: 'durationSec',
        label: 'Time',
        unit: 'sec',
        step: 5,
        decimals: 0,
        max: 35_999,
        read: (sec) => sec ?? null,
        write: (typed) => (typed === null ? undefined : Math.round(typed)),
      },
    ],
  }
}

/** A cardio time, typed as minutes and then seconds. */
function cardioTimeColumn(): ColumnDef {
  return {
    key: 'durationSec',
    header: 'Time',
    headerIsUnit: false,
    width: 68,
    format: (sec) => (sec === undefined ? EMPTY_CELL : formatTimer(sec)),
    accept: true,
    timed: true,
    steps: [
      {
        id: 'durationMin',
        key: 'durationSec',
        label: 'Minutes',
        unit: 'min',
        step: 1,
        decimals: 0,
        max: 599,
        read: (sec) => (sec === undefined ? null : Math.floor(sec / 60)),
        write: (typed, sec) => {
          const rest = (sec ?? 0) % 60
          if (typed === null) return rest > 0 ? rest : undefined
          return Math.round(typed) * 60 + rest
        },
      },
      {
        id: 'durationRem',
        key: 'durationSec',
        label: 'Seconds',
        unit: 'sec',
        step: 5,
        decimals: 0,
        max: 59,
        read: (sec) => (sec === undefined ? null : sec % 60),
        write: (typed, sec) => {
          const minutes = Math.floor((sec ?? 0) / 60)
          const total = minutes * 60 + (typed === null ? 0 : Math.min(59, Math.round(typed)))
          return total > 0 || typed !== null ? total : undefined
        },
      },
    ],
  }
}

/** Distance of a run, ride or row: kilometres or miles. */
function routeColumn(options: FieldOptions): ColumnDef {
  const unit = options.units.distance
  return {
    key: 'distanceM',
    header: unit,
    headerIsUnit: true,
    width: 64,
    format: (m) => (m === undefined ? EMPTY_CELL : formatNumber(toDisplayDistance(m, unit), { maxDecimals: 2 })),
    accept: true,
    steps: [
      {
        id: 'distanceM',
        key: 'distanceM',
        label: 'Distance',
        unit,
        step: 0.1,
        decimals: 2,
        max: 999,
        read: (m) => (m === undefined ? null : round(toDisplayDistance(m, unit), 2)),
        write: (typed) => (typed === null ? undefined : Math.round(fromDisplayDistance(typed, unit))),
      },
    ],
  }
}

/** Distance of a carry or a sled push: always metres, whatever the distance unit. */
function carryColumn(): ColumnDef {
  return {
    key: 'distanceM',
    header: 'm',
    headerIsUnit: true,
    width: 60,
    format: (m) => (m === undefined ? EMPTY_CELL : formatNumber(m, { maxDecimals: 1 })),
    accept: true,
    steps: [
      {
        id: 'distanceM',
        key: 'distanceM',
        label: 'Distance',
        unit: 'm',
        step: 5,
        decimals: 1,
        max: 9999,
        read: (m) => (m === undefined ? null : round(m, 1)),
        write: (typed) => (typed === null ? undefined : round(typed, 1)),
      },
    ],
  }
}

/** The value columns of a set row for a tracking type, in reading order. */
export function columnsFor(tracking: TrackingType, options: FieldOptions): ColumnDef[] {
  const rpe = options.showRpe === true
  const columns: ColumnDef[] = []
  switch (tracking) {
    case 'weight_reps':
      columns.push(weightColumn('', 'Weight', options, rpe), repsColumn(rpe))
      break
    case 'weighted_bodyweight':
      columns.push(weightColumn('+', 'Added weight', options, rpe), repsColumn(rpe))
      break
    case 'assisted_bodyweight':
      columns.push(weightColumn('−', 'Assistance', options, rpe), repsColumn(rpe))
      break
    case 'bodyweight_reps':
    case 'reps_only':
      columns.push(repsColumn(false))
      break
    case 'duration':
      columns.push(holdColumn())
      break
    case 'distance_duration':
      columns.push(routeColumn(options), cardioTimeColumn())
      break
    case 'weight_distance':
      columns.push(weightColumn('', 'Weight', options, false), carryColumn())
      break
  }
  // Effort is rated on sets that are counted in reps.
  if (rpe && columns.some((column) => column.key === 'reps')) columns.push(rpeColumn())
  return columns
}

/** Every pad stop of a row, in the order Next visits them. */
export function padSteps(columns: readonly ColumnDef[]): PadStep[] {
  return columns.flatMap((column) => column.steps)
}

export function findStep(columns: readonly ColumnDef[], id: PadStepId): PadStep | undefined {
  return padSteps(columns).find((step) => step.id === id)
}

/** True when the tracking type has a load a barbell can carry. */
export function hasLoad(tracking: TrackingType): boolean {
  return tracking === 'weight_reps' || tracking === 'weight_distance'
}

/** True when the tracking type records a time. */
export function isTimed(tracking: TrackingType): boolean {
  return tracking === 'duration' || tracking === 'distance_duration'
}

// --- describing a set in words -------------------------------------------------

const TIMES = '×'

/**
 * A set in one short line, as the "previous" column and the pad's hint show it:
 * `80 kg × 8`, `+10 kg × 6`, `12 reps`, `1:30`, `5.2 km · 28:10`.
 * `compact` drops the unit and the spaces for narrow columns: `80×8`.
 */
export function describeSet(
  set: SetValues,
  tracking: TrackingType,
  units: SessionUnits,
  options: { compact?: boolean } = {},
): string {
  const compact = options.compact === true
  const weight = (kg: number, sign = ''): string =>
    compact ? `${sign}${formatWeight(kg, units.weight, { unit: false })}` : `${sign}${formatWeight(kg, units.weight)}`
  const times = compact ? TIMES : ` ${TIMES} `
  const reps = set.reps
  switch (tracking) {
    case 'weight_reps':
      if (set.weightKg === undefined && reps === undefined) return ''
      if (set.weightKg === undefined) return `${formatNumber(reps)} reps`
      return reps === undefined ? weight(set.weightKg) : `${weight(set.weightKg)}${times}${formatNumber(reps)}`
    case 'weighted_bodyweight': {
      if (reps === undefined && set.weightKg === undefined) return ''
      const load = set.weightKg !== undefined && set.weightKg > 0 ? weight(set.weightKg, '+') : 'BW'
      return reps === undefined ? load : `${load}${times}${formatNumber(reps)}`
    }
    case 'assisted_bodyweight': {
      if (reps === undefined && set.weightKg === undefined) return ''
      const load = set.weightKg !== undefined && set.weightKg > 0 ? weight(set.weightKg, '−') : 'BW'
      return reps === undefined ? load : `${load}${times}${formatNumber(reps)}`
    }
    case 'bodyweight_reps':
    case 'reps_only':
      return reps === undefined ? '' : compact ? formatNumber(reps) : `${formatNumber(reps)} reps`
    case 'duration':
      return set.durationSec === undefined ? '' : formatTimer(set.durationSec)
    case 'distance_duration': {
      const parts: string[] = []
      if (set.distanceM !== undefined) {
        parts.push(`${formatNumber(toDisplayDistance(set.distanceM, units.distance), { maxDecimals: 2 })} ${units.distance}`)
      }
      if (set.durationSec !== undefined) parts.push(formatTimer(set.durationSec))
      return parts.join(' · ')
    }
    case 'weight_distance': {
      const parts: string[] = []
      if (set.weightKg !== undefined) parts.push(weight(set.weightKg))
      if (set.distanceM !== undefined) parts.push(`${formatNumber(set.distanceM, { maxDecimals: 1 })} m`)
      return parts.join(times)
    }
  }
}

/**
 * Several sets of one exercise in one line: `80 kg × 8, 8, 7` when they share a
 * load, otherwise each set in short (`80×8, 85×6, 90×4`). At most `limit` sets
 * are written out; the rest are counted (`+2`).
 */
export function describeSets(
  sets: readonly SetValues[],
  tracking: TrackingType,
  units: SessionUnits,
  limit = 6,
): string {
  const first = sets[0]
  if (!first) return ''
  const shown = sets.slice(0, limit)
  const more = sets.length > shown.length ? ` +${sets.length - shown.length}` : ''
  const counted = tracking === 'weight_reps' || tracking === 'weighted_bodyweight' || tracking === 'assisted_bodyweight'
  if (counted && sets.every((set) => set.reps !== undefined && set.weightKg === first.weightKg)) {
    const reps = shown.map((set) => formatNumber(set.reps)).join(', ')
    const load = describeSet({ weightKg: first.weightKg }, tracking, units)
    return load === '' ? `${reps} reps${more}` : `${load} ${TIMES} ${reps}${more}`
  }
  if (tracking === 'bodyweight_reps' || tracking === 'reps_only') {
    return `${shown.map((set) => formatNumber(set.reps)).join(', ')} reps${more}`
  }
  return shown.map((set) => describeSet(set, tracking, units, { compact: true })).join(', ') + more
}

// --- naming sets -----------------------------------------------------------------

/** Sets that are matched and numbered together. */
export type SetKind = 'warmup' | 'drop' | 'work'

export function kindOf(type: SetType): SetKind {
  return type === 'warmup' ? 'warmup' : type === 'drop' ? 'drop' : 'work'
}

export interface SetLabel {
  /** What the row's badge shows: the working-set number, or `W`, `D`, `F`. */
  badge: string
  /** Spoken and written name, unique within the exercise: `Set 2`, `Warm-up 1`, `Drop set 1`. */
  name: string
  /** Position among sets of the same kind, from 1. */
  ordinal: number
}

/** Badges and names for the sets of one exercise. Working sets count 1, 2, 3; warm-ups and drops do not take a number. */
export function labelSets(sets: readonly { type: SetType }[]): SetLabel[] {
  const seen: Record<SetKind, number> = { warmup: 0, drop: 0, work: 0 }
  return sets.map((set) => {
    const kind = kindOf(set.type)
    seen[kind] += 1
    const ordinal = seen[kind]
    if (kind === 'warmup') return { badge: 'W', name: `Warm-up ${ordinal}`, ordinal }
    if (kind === 'drop') return { badge: 'D', name: `Drop set ${ordinal}`, ordinal }
    return { badge: set.type === 'failure' ? 'F' : String(ordinal), name: `Set ${ordinal}`, ordinal }
  })
}
