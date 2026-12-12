/**
 * Which routine to suggest next when no program is running. Pure.
 *
 * People rotate through their routines (Upper A, Lower A, Upper B, Lower B)
 * and the rotation shows in their history: after Upper A comes Lower A. So
 * the suggestion is whatever most often followed the routine performed last,
 * recent sessions counting for more. With no such evidence it is the next
 * routine in the same folder, and failing that the one left longest.
 */
import type { Routine, Workout } from '@/data/types'

export type NextUpReason =
  /** It usually follows the routine performed last. */
  | 'follows'
  /** It is next in the folder after the routine performed last. */
  | 'rotation'
  /** It is the routine that has waited longest. */
  | 'longest_wait'
  /** Nothing has been performed yet: the first routine in the list. */
  | 'first'

export interface NextUp {
  routine: Routine
  reason: NextUpReason
  /** The routine performed last, when the suggestion is relative to it. */
  after?: Routine
}

type Session = Pick<Workout, 'routineId' | 'startedAt'>

/** Each older transition counts this much less than the one after it. */
const DECAY = 0.85

const sameFolder = (a: Routine, b: Routine): boolean => (a.folderId ?? null) === (b.folderId ?? null)

/**
 * @param routines in display order, archived ones already left out
 * @param workouts recent finished workouts, any order
 */
export function suggestNextRoutine(routines: readonly Routine[], workouts: readonly Session[]): NextUp | undefined {
  const first = routines[0]
  if (!first) return undefined
  const byId = new Map(routines.map((routine) => [routine.id, routine]))

  // Sessions of routines that still exist, oldest first.
  const sessions = workouts
    .filter((workout) => workout.routineId !== undefined && byId.has(workout.routineId))
    .sort((a, b) => a.startedAt - b.startedAt)
  const lastSession = sessions[sessions.length - 1]
  const last = lastSession?.routineId !== undefined ? byId.get(lastSession.routineId) : undefined
  if (!last) return { routine: first, reason: 'first' }
  if (routines.length === 1) return { routine: last, reason: 'rotation', after: last }

  // What followed `last` before, newest transitions weighted most.
  const followed = new Map<string, number>()
  let weight = 1
  for (let index = sessions.length - 2; index >= 0; index--) {
    const from = sessions[index]?.routineId
    const to = sessions[index + 1]?.routineId
    if (from === last.id && to !== undefined && to !== last.id) {
      followed.set(to, (followed.get(to) ?? 0) + weight)
      weight *= DECAY
    }
  }
  let best: Routine | undefined
  let bestScore = 0
  for (const [id, score] of followed) {
    if (score > bestScore) {
      best = byId.get(id)
      bestScore = score
    }
  }
  if (best) return { routine: best, reason: 'follows', after: last }

  // No history to go on: the next routine in the same folder, wrapping round.
  const siblings = routines.filter((routine) => sameFolder(routine, last))
  if (siblings.length > 1) {
    const position = siblings.findIndex((routine) => routine.id === last.id)
    return { routine: siblings[(position + 1) % siblings.length] as Routine, reason: 'rotation', after: last }
  }

  // Alone in its folder: whichever other routine has waited longest (never performed counts as longest).
  const others = routines.filter((routine) => routine.id !== last.id)
  const waiting = [...others].sort((a, b) => (a.lastPerformedAt ?? 0) - (b.lastPerformedAt ?? 0))
  return { routine: waiting[0] as Routine, reason: 'longest_wait', after: last }
}
