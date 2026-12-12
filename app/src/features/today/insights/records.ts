/**
 * Which records are news for the Today feed. Pure: it works on workouts that
 * were already read.
 *
 * A record here is what the data layer counts as one: a flag stored on a set
 * (or on an exercise, for its volume in one workout) when the workout was
 * saved. The first workout with an exercise breaks nothing; it sets the
 * baseline, and the workout summary, `totals.prs`, Stats and the records
 * screen all count none for it. The records cache is not that: it holds the
 * bests of first workouts too, so the feed must not be fed from it.
 */
import type { Day, Workout } from '@/data/types'
import { addDays } from '@/domain/dates'
import type { E1rmFormula } from '@/domain/e1rm'
import { recordEvents, type RecordFlagEvent } from '@/domain/trainingStats'
import type { ExerciseIndex } from '@/domain/volume'

/** Days a broken record stays news, today included. */
export const RECORD_NEWS_DAYS = 7

/**
 * The records broken in the seven days up to `today`, newest first: one event
 * per record flag stored on those workouts, as many as their `totals.prs`.
 *
 * @param formula formula for the value of an estimated-1RM record (settings)
 */
export function brokenRecords(
  workouts: readonly Pick<Workout, 'id' | 'name' | 'startedAt' | 'day' | 'exercises'>[],
  index: ExerciseIndex,
  options: { today: Day; formula?: E1rmFormula },
): RecordFlagEvent[] {
  const from = addDays(options.today, -(RECORD_NEWS_DAYS - 1))
  const recent = workouts.filter((workout) => workout.day >= from && workout.day <= options.today)
  return recordEvents(recent, { index, ...(options.formula ? { formula: options.formula } : {}) })
}
