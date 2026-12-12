import type { Day, Timestamps } from './common'

/** 1-5 rating. For every rating 5 means "most" of the named quality. */
export type Rating = 1 | 2 | 3 | 4 | 5

/**
 * The daily check-in, one per day (keyed by `day`). Every field is optional so
 * the user can log as little as a single slider.
 *
 * Ratings read "more is more": `sleepQuality`, `energy` and `mood` are better
 * when higher; `soreness` and `stress` are worse when higher.
 */
export interface DailyCheckin extends Timestamps {
  day: Day
  sleepHours?: number
  /** 1 terrible - 5 excellent. */
  sleepQuality?: Rating
  /** 1 drained - 5 full of energy. */
  energy?: Rating
  /** 1 none - 5 very sore. */
  soreness?: Rating
  /** 1 calm - 5 very stressed. */
  stress?: Rating
  /** 1 low - 5 great. */
  mood?: Rating
  /** Resting heart rate, beats per minute. */
  restingHr?: number
  /** Heart-rate variability (RMSSD), milliseconds. */
  hrvMs?: number
  steps?: number
  note?: string
}

export const CHECKIN_RATING_FIELDS = ['sleepQuality', 'energy', 'soreness', 'stress', 'mood'] as const
export type CheckinRatingField = (typeof CHECKIN_RATING_FIELDS)[number]

export const CHECKIN_RATING_LABELS: Record<
  CheckinRatingField,
  { name: string; low: string; high: string; higherIsBetter: boolean }
> = {
  sleepQuality: { name: 'Sleep quality', low: 'Terrible', high: 'Excellent', higherIsBetter: true },
  energy: { name: 'Energy', low: 'Drained', high: 'Charged', higherIsBetter: true },
  soreness: { name: 'Soreness', low: 'None', high: 'Very sore', higherIsBetter: false },
  stress: { name: 'Stress', low: 'Calm', high: 'Very stressed', higherIsBetter: false },
  mood: { name: 'Mood', low: 'Low', high: 'Great', higherIsBetter: true },
}
