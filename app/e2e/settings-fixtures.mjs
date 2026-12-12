/**
 * Synthetic import files for `e2e/settings.mjs`. Every name, date and number
 * here is invented: no real training log was used.
 */

const pad = (n) => String(n).padStart(2, '0')
const strongDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const hevyDate = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`

/** Names that are in SOMA's library under the same or another spelling. */
export const STRONG_KNOWN = ['Bench Press (Barbell)', 'Bent Over Row (Barbell)', 'Lat Pulldown (Cable)', 'Squat (Barbell)', 'Romanian Deadlift (Barbell)', 'Plank', 'Pull Up']
/** Names the library does not have. Each needs a decision in the preview. */
export const STRONG_UNKNOWN = ['Zercher Carry (Barbell)', 'Kang Squat', 'Sandbag Bear Hug Walk']

/**
 * A Strong export in the classic comma layout, which does not say whether
 * weights are kilograms or pounds. 24 sessions over twelve weeks: Upper A and
 * Lower A alternating, plus one unnamed "Evening Workout" that should not
 * become a routine. Includes a warm-up set, a set to failure, RPE values,
 * notes, a timed hold, a carry tracked by distance, one row with an unreadable
 * date and one set with no reps.
 */
export function strongCsv() {
  const rows = ['Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE']
  const start = new Date(2026, 8, 7, 18, 5, 0)
  const sessions = []
  for (let i = 0; i < 23; i++) {
    const date = new Date(start.getTime() + Math.floor(i * 3.5) * 86_400_000)
    const upper = i % 2 === 0
    const name = upper ? 'Upper A' : 'Lower A'
    const when = strongDate(date)
    const step = Math.floor(i / 2) * 2.5
    const line = (exercise, order, weight, reps, extra = {}) =>
      rows.push(
        [
          when,
          `"${name}"`,
          upper ? '1h 2m' : '58m',
          `"${exercise}"`,
          order,
          weight,
          reps,
          extra.distance ?? 0,
          extra.seconds ?? 0,
          `"${extra.note ?? ''}"`,
          `"${i === 0 ? 'First session of the block' : ''}"`,
          extra.rpe ?? '',
        ].join(','),
      )
    if (upper) {
      line('Bench Press (Barbell)', 'W', 40, 10)
      line('Bench Press (Barbell)', 1, 70 + step, 8, { rpe: 7.5 })
      line('Bench Press (Barbell)', 2, 70 + step, 8, { rpe: 8 })
      line('Bench Press (Barbell)', 3, 70 + step, 7, { rpe: 9, note: i === 4 ? 'paused the last rep' : '' })
      line('Bent Over Row (Barbell)', 1, 60 + step, 10)
      line('Bent Over Row (Barbell)', 2, 60 + step, 9)
      line('Lat Pulldown (Cable)', 1, 55 + step, 12)
      line('Lat Pulldown (Cable)', 'F', 55 + step, 10)
      line('Zercher Carry (Barbell)', 1, 50 + step, 0, { distance: 0.04 })
      line('Pull Up', 1, 0, 8)
    } else {
      line('Squat (Barbell)', 1, 90 + step, 5, { rpe: 8 })
      line('Squat (Barbell)', 2, 90 + step, 5, { rpe: 8.5 })
      line('Squat (Barbell)', 3, 90 + step, 5, { rpe: 9 })
      line('Romanian Deadlift (Barbell)', 1, 80 + step, 8)
      line('Romanian Deadlift (Barbell)', 2, 80 + step, 8)
      line('Kang Squat', 1, 40, 10)
      line('Kang Squat', 2, 40, 10)
      line('Plank', 1, 0, 0, { seconds: 60 + i })
      // A set with nothing in it: the importer leaves it out and says so.
      if (i === 5) line('Squat (Barbell)', 4, 90 + step, 0)
    }
    sessions.push({ name, date })
  }
  // A session started without a routine: its name is too generic to make a routine from.
  const evening = new Date(2026, 10, 20, 20, 15, 0)
  rows.push(`${strongDate(evening)},"Evening Workout",25m,"Sandbag Bear Hug Walk",1,45,0,0.06,0,"","",`)
  rows.push(`${strongDate(evening)},"Evening Workout",25m,"Pull Up",1,0,6,0,0,"","",`)
  // A row whose date cannot be read.
  rows.push(`sometime in spring,"Upper A",1h,"Bench Press (Barbell)",1,60,8,0,0,"","",`)
  return { text: rows.join('\n') + '\n', sessions: 24, first: sessions[0].date, last: sessions[sessions.length - 1].date }
}

export const HEVY_UNKNOWN = ['Landmine Rainbow', 'Atlas Stone Lap', 'Bamboo Bar Press']

/**
 * A Hevy export from a metric account: 10 sessions of Push Day and Pull Day
 * with warm-up, drop and failure sets, a superset, notes and RPE.
 */
export function hevyCsv() {
  const header =
    '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"'
  const rows = [header]
  const start = new Date(2026, 9, 5, 7, 30, 0)
  for (let i = 0; i < 10; i++) {
    const date = new Date(start.getTime() + i * 4 * 86_400_000)
    const end = new Date(date.getTime() + 62 * 60_000)
    const push = i % 2 === 0
    const title = push ? 'Push Day' : 'Pull Day'
    const step = Math.floor(i / 2) * 2.5
    const line = (exercise, index, type, weight, reps, extra = {}) =>
      rows.push(
        [
          `"${title}"`,
          `"${hevyDate(date)}"`,
          `"${hevyDate(end)}"`,
          `"${i === 0 ? 'Felt fresh' : ''}"`,
          `"${exercise}"`,
          extra.superset ?? '',
          `"${extra.note ?? ''}"`,
          index,
          `"${type}"`,
          weight ?? '',
          reps ?? '',
          extra.km ?? '',
          extra.seconds ?? '',
          extra.rpe ?? '',
        ].join(','),
      )
    if (push) {
      line('Overhead Press (Barbell)', 0, 'warmup', 30, 8)
      line('Overhead Press (Barbell)', 1, 'normal', 50 + step, 6, { rpe: 8 })
      line('Overhead Press (Barbell)', 2, 'normal', 50 + step, 6, { rpe: 9 })
      line('Overhead Press (Barbell)', 3, 'dropset', 40, 10)
      line('Lateral Raise (Dumbbell)', 0, 'normal', 10, 15, { superset: 1 })
      line('Landmine Rainbow', 0, 'normal', 20, 12, { superset: 1, note: 'slow on the way down' })
      line('Lateral Raise (Dumbbell)', 1, 'normal', 10, 14, { superset: 1 })
      line('Landmine Rainbow', 1, 'failure', 20, 11, { superset: 1 })
    } else {
      line('Deadlift (Barbell)', 0, 'normal', 120 + step * 2, 5, { rpe: 8.5 })
      line('Deadlift (Barbell)', 1, 'normal', 120 + step * 2, 5, { rpe: 9 })
      line('Atlas Stone Lap', 0, 'normal', 60, 5)
      line('Bamboo Bar Press', 0, 'normal', 30, 12)
      line('Pull Up', 0, 'normal', undefined, 9)
    }
  }
  return { text: rows.join('\n') + '\n', sessions: 10 }
}
