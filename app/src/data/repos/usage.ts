import { db } from '../db'
import type { ExerciseMeta, Ts } from '../types'

/**
 * Add one use to each exercise of a newly stored workout. Runs inside a
 * transaction that covers `exerciseMeta`.
 */
export async function touchUsage(exerciseIds: readonly string[], ts: Ts): Promise<void> {
  const existing = await db.exerciseMeta.bulkGet([...exerciseIds])
  const rows: ExerciseMeta[] = exerciseIds.map((exerciseId, i) => {
    const current = existing[i]
    return {
      ...current,
      exerciseId,
      useCount: (current?.useCount ?? 0) + 1,
      lastUsedAt: Math.max(current?.lastUsedAt ?? 0, ts),
    }
  })
  await db.exerciseMeta.bulkPut(rows)
}

/**
 * Recount `useCount` and `lastUsedAt` for every exercise from the stored
 * workouts, keeping favourites, hidden flags and notes. Runs inside a
 * transaction that covers `workouts` and `exerciseMeta`.
 */
export async function recountUsage(): Promise<void> {
  const usage = new Map<string, { useCount: number; lastUsedAt: number }>()
  await db.workouts.each((workout) => {
    for (const id of workout.exerciseIds) {
      const current = usage.get(id)
      if (current) {
        current.useCount += 1
        current.lastUsedAt = Math.max(current.lastUsedAt, workout.startedAt)
      } else {
        usage.set(id, { useCount: 1, lastUsedAt: workout.startedAt })
      }
    }
  })
  const rows = new Map<string, ExerciseMeta>()
  for (const row of await db.exerciseMeta.toArray()) {
    const { useCount: _useCount, lastUsedAt: _lastUsedAt, ...rest } = row
    rows.set(row.exerciseId, rest)
  }
  for (const [exerciseId, u] of usage) rows.set(exerciseId, { ...rows.get(exerciseId), exerciseId, ...u })
  await db.exerciseMeta.bulkPut([...rows.values()])
}
