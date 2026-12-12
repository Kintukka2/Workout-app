import { describe, expect, it } from 'vitest'
import type { Routine } from '@/data/types'
import { at, makeRoutine } from '@/test/factories'
import { suggestNextRoutine } from './nextUp'

const routine = (id: string, overrides: Partial<Routine> = {}): Routine => makeRoutine([], { id, name: id, ...overrides })
const session = (routineId: string | undefined, day: number) => ({ routineId, startedAt: at(2026, 5, day) })

describe('suggestNextRoutine', () => {
  const split = [
    routine('upper-a', { folderId: 'f', order: 0 }),
    routine('lower-a', { folderId: 'f', order: 1 }),
    routine('upper-b', { folderId: 'f', order: 2 }),
    routine('lower-b', { folderId: 'f', order: 3 }),
  ]

  it('has nothing to suggest without routines', () => {
    expect(suggestNextRoutine([], [session('x', 1)])).toBeUndefined()
  })

  it('starts with the first routine when nothing has been performed', () => {
    expect(suggestNextRoutine(split, [])).toMatchObject({ routine: { id: 'upper-a' }, reason: 'first' })
    // Workouts of routines that no longer exist, or of no routine, do not count.
    expect(suggestNextRoutine(split, [session('deleted', 1), session(undefined, 2)])).toMatchObject({ reason: 'first' })
  })

  it('follows the order of the folder when there is no history of what comes next', () => {
    expect(suggestNextRoutine(split, [session('lower-a', 1)])).toMatchObject({
      routine: { id: 'upper-b' },
      reason: 'rotation',
      after: { id: 'lower-a' },
    })
    // After the last routine of the folder it wraps round to the first.
    expect(suggestNextRoutine(split, [session('lower-b', 1)])).toMatchObject({ routine: { id: 'upper-a' }, reason: 'rotation' })
  })

  it('learns the rotation from what followed the last routine before', () => {
    // The user goes upper-a, upper-b, lower-a: not the folder order.
    const workouts = [session('upper-a', 1), session('upper-b', 2), session('lower-a', 3), session('upper-a', 5)]
    expect(suggestNextRoutine(split, workouts)).toMatchObject({ routine: { id: 'upper-b' }, reason: 'follows', after: { id: 'upper-a' } })
  })

  it('weights recent habits over old ones', () => {
    const workouts = [
      // Long ago, lower-b followed upper-a twice.
      session('upper-a', 1),
      session('lower-b', 2),
      session('upper-a', 3),
      session('lower-b', 4),
      // Lately lower-a follows it, three times.
      session('upper-a', 10),
      session('lower-a', 11),
      session('upper-a', 12),
      session('lower-a', 13),
      session('upper-a', 14),
      session('lower-a', 15),
      session('upper-a', 16),
    ]
    expect(suggestNextRoutine(split, workouts)).toMatchObject({ routine: { id: 'lower-a' }, reason: 'follows' })
  })

  it('ignores an occasional extra session between the regulars', () => {
    const routines = [...split, routine('arms', { order: 0 })]
    const workouts = [
      session('upper-a', 1),
      session('lower-a', 2),
      session('upper-b', 3),
      session('lower-b', 4),
      session('upper-a', 6),
      session('lower-a', 7),
      session('arms', 8),
    ]
    // arms is alone at the top level and has never been followed by anything: the routine left longest comes next.
    const routinesWithDates = routines.map((item, index) => ({ ...item, lastPerformedAt: at(2026, 5, [6, 7, 3, 4, 8][index] as number) }))
    expect(suggestNextRoutine(routinesWithDates, workouts)).toMatchObject({ routine: { id: 'upper-b' }, reason: 'longest_wait', after: { id: 'arms' } })
  })

  it('puts a routine that was never performed ahead of the rest when judging by wait', () => {
    const routines = [
      routine('a', { folderId: 'one', lastPerformedAt: at(2026, 5, 2) }),
      routine('b', { folderId: 'two', lastPerformedAt: at(2026, 5, 1) }),
      routine('c', { folderId: 'three' }),
    ]
    expect(suggestNextRoutine(routines, [session('b', 1), session('a', 2)])).toMatchObject({ routine: { id: 'c' }, reason: 'longest_wait' })
  })

  it('repeats the only routine there is', () => {
    const only = [routine('solo')]
    expect(suggestNextRoutine(only, [session('solo', 1)])).toMatchObject({ routine: { id: 'solo' }, after: { id: 'solo' } })
  })

  it('does not suggest the routine just performed when it happened twice in a row', () => {
    const workouts = [session('upper-a', 1), session('upper-a', 2)]
    expect(suggestNextRoutine(split, workouts)?.routine.id).toBe('lower-a')
  })
})
