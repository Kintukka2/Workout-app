import type { Day, Timestamps, Ts } from './common'

export const CARDIO_ACTIVITIES = [
  'run',
  'walk',
  'hike',
  'cycle',
  'row',
  'swim',
  'elliptical',
  'stairs',
  'ski',
  'sport',
  'other',
] as const
export type CardioActivity = (typeof CARDIO_ACTIVITIES)[number]

export const CARDIO_ACTIVITY_LABELS: Record<CardioActivity, string> = {
  run: 'Run',
  walk: 'Walk',
  hike: 'Hike',
  cycle: 'Ride',
  row: 'Row',
  swim: 'Swim',
  elliptical: 'Elliptical',
  stairs: 'Stairs',
  ski: 'Ski',
  sport: 'Sport',
  other: 'Other',
}

/** A cardio session logged on its own, outside a lifting workout. */
export interface CardioSession extends Timestamps {
  id: string
  day: Day
  startedAt: Ts
  activity: CardioActivity
  durationSec: number
  /** Metres. */
  distanceM?: number
  avgHr?: number
  maxHr?: number
  kcal?: number
  elevationGainM?: number
  /** Session effort, RPE 1-10. */
  rpe?: number
  note?: string
}
