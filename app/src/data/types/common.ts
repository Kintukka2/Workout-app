/**
 * Primitives shared by every entity.
 *
 * Storage rule (see CLAUDE.md): everything is stored in SI and converted at the
 * edge. Field names carry their unit so there is never a doubt:
 * `Kg`, `Cm`, `M` (metres), `Sec`, `Ml`, `Kcal`, `G` (grams), `Pct` (0-100).
 */

/** An instant, epoch milliseconds. */
export type Ts = number

/** A local calendar day, `YYYY-MM-DD`. Build with `toDay()` from `@/domain/dates`. */
export type Day = string

export type Sex = 'male' | 'female'

/** Inclusive day range for queries. Either bound may be left open. */
export interface DayRange {
  from?: Day
  to?: Day
}

export interface Timestamps {
  createdAt: Ts
  updatedAt: Ts
}
