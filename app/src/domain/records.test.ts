// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import type { WorkoutSet } from '@/data/types'
import { at, makeSet, resetFactoryIds } from '@/test/factories'
import {
  bestsToRecords,
  detectSessionRecords,
  emptyBests,
  liveSetRecords,
  recordId,
  recordsToBests,
  replayRecords,
  weightKey,
  type RecordSession,
} from './records'

beforeEach(() => resetFactoryIds())

function session(sets: WorkoutSet[], n = 1, tracking: RecordSession['tracking'] = 'weight_reps'): RecordSession {
  return { workoutId: `w${n}`, ts: at(2026, 1, n), tracking, sets }
}

describe('record detection', () => {
  it('sets a baseline on the first session without flagging records', () => {
    const result = detectSessionRecords(emptyBests(), session([makeSet(100, 5), makeSet(100, 4)]))
    expect(result.setRecords.size).toBe(0)
    expect(result.sessionVolumeRecord).toBe(false)
    expect(result.events).toEqual([])
    expect(result.bests.weight?.value).toBe(100)
    expect(result.bests.e1rm?.value).toBeCloseTo(116.667, 3)
    expect(result.bests.volume?.value).toBe(500)
    expect(result.bests.sessionVolume?.value).toBe(900)
    expect(result.bests.repsAtWeight['100']?.value).toBe(5)
  })

  it('flags first-session records when asked', () => {
    const sets = [makeSet(100, 5)]
    const result = detectSessionRecords(emptyBests(), session(sets), { countFirst: true })
    expect(result.setRecords.get(sets[0]!.id)).toEqual(['weight', 'e1rm', 'volume'])
    expect(result.sessionVolumeRecord).toBe(true)
    expect(result.events.every((e) => e.previous === undefined)).toBe(true)
  })

  it('flags heavier weight, better e1RM and set volume', () => {
    const first = detectSessionRecords(emptyBests(), session([makeSet(100, 5)]))
    const sets = [makeSet(102.5, 5)]
    const second = detectSessionRecords(first.bests, session(sets, 2))
    expect(second.setRecords.get(sets[0]!.id)).toEqual(['weight', 'e1rm', 'volume'])
    expect(second.sessionVolumeRecord).toBe(true)
    const weight = second.events.find((e) => e.type === 'weight')
    expect(weight).toMatchObject({ value: 102.5, previous: 100, weightKg: 102.5, reps: 5 })
    expect(second.bests.weight?.workoutId).toBe('w2')
  })

  it('flags most reps at a weight', () => {
    const first = detectSessionRecords(emptyBests(), session([makeSet(100, 5)]))
    const sets = [makeSet(100, 6)]
    const second = detectSessionRecords(first.bests, session(sets, 2))
    // Same weight, more reps: reps, e1RM and volume records but not weight.
    expect(second.setRecords.get(sets[0]!.id)).toEqual(['e1rm', 'volume', 'reps'])
    expect(second.events.find((e) => e.type === 'reps')).toMatchObject({ value: 6, previous: 5, weightKg: 100 })
  })

  it('does not flag an equal performance', () => {
    const first = detectSessionRecords(emptyBests(), session([makeSet(100, 5)]))
    const second = detectSessionRecords(first.bests, session([makeSet(100, 5)], 2))
    expect(second.setRecords.size).toBe(0)
    expect(second.sessionVolumeRecord).toBe(false)
    expect(second.events).toEqual([])
    // The original marks stay.
    expect(second.bests.weight?.workoutId).toBe('w1')
  })

  it('flags only the best set of each kind within a workout', () => {
    const first = detectSessionRecords(emptyBests(), session([makeSet(100, 5)]))
    const sets = [makeSet(102.5, 5), makeSet(105, 5), makeSet(105, 4)]
    const second = detectSessionRecords(first.bests, session(sets, 2))
    expect(second.setRecords.get(sets[0]!.id)).toBeUndefined()
    expect(second.setRecords.get(sets[1]!.id)).toEqual(['weight', 'e1rm', 'volume'])
    expect(second.setRecords.get(sets[2]!.id)).toBeUndefined()
  })

  it('can split record kinds across different sets', () => {
    const first = detectSessionRecords(emptyBests(), session([makeSet(100, 5)]))
    const heavy = makeSet(110, 1)
    const volume = makeSet(90, 10)
    const second = detectSessionRecords(first.bests, session([heavy, volume], 2))
    expect(second.setRecords.get(heavy.id)).toEqual(['weight'])
    expect(second.setRecords.get(volume.id)).toEqual(['e1rm', 'volume'])
  })

  it('ignores warm-ups, unfinished sets and drop sets for set records', () => {
    const first = detectSessionRecords(emptyBests(), session([makeSet(100, 5)]))
    const sets = [
      makeSet(140, 5, { type: 'warmup' }),
      makeSet(130, 5, { done: false }),
      makeSet(120, 5, { type: 'drop' }),
      makeSet(100, 5),
    ]
    const second = detectSessionRecords(first.bests, session(sets, 2))
    expect(second.setRecords.size).toBe(0)
    expect(second.bests.weight?.value).toBe(100)
    // The drop set still adds to session volume: 600 + 500 beats 500.
    expect(second.sessionVolumeRecord).toBe(true)
    expect(second.bests.sessionVolume?.value).toBe(1100)
  })

  it('counts failure sets like working sets', () => {
    const first = detectSessionRecords(emptyBests(), session([makeSet(100, 5)]))
    const set = makeSet(100, 7, { type: 'failure' })
    const second = detectSessionRecords(first.bests, session([set], 2))
    expect(second.setRecords.get(set.id)).toContain('reps')
  })

  it('leaves high-rep sets out of the e1RM record', () => {
    const first = detectSessionRecords(emptyBests(), session([makeSet(100, 5)]))
    const set = makeSet(60, 30)
    const second = detectSessionRecords(first.bests, session([set], 2))
    // 60 x 30 would be a 120 kg Epley estimate; it only counts as set volume.
    expect(second.setRecords.get(set.id)).toEqual(['volume'])
    expect(second.bests.e1rm?.value).toBeCloseTo(116.667, 3)
  })

  it('needs an earlier set at the same weight for a reps record', () => {
    const first = detectSessionRecords(emptyBests(), session([makeSet(100, 5)]))
    const light = makeSet(60, 12)
    const second = detectSessionRecords(first.bests, session([light], 2))
    // First time at 60 kg: a set-volume record (720 > 500) but not a reps record.
    expect(second.setRecords.get(light.id)).toEqual(['volume'])
    expect(second.bests.repsAtWeight['60']?.value).toBe(12)
    const again = makeSet(60, 13)
    const third = detectSessionRecords(second.bests, session([again], 3))
    expect(third.setRecords.get(again.id)).toEqual(['volume', 'reps'])
  })

  it('does not flag reps already matched at a heavier weight', () => {
    const history = replayRecords([
      session([makeSet(97.5, 6)], 1),
      session([makeSet(100, 8)], 2),
    ])
    const set = makeSet(97.5, 8)
    const result = detectSessionRecords(history.bests, session([set], 3))
    // More reps than before at 97.5, but 100 kg was already lifted for 8.
    expect(result.setRecords.get(set.id)).toBeUndefined()
    expect(result.bests.repsAtWeight['97.5']?.value).toBe(8)
    const better = makeSet(97.5, 9)
    expect(detectSessionRecords(result.bests, session([better], 4)).setRecords.get(better.id)).toContain('reps')
  })

  it('does not flag reps beaten by a heavier set in the same workout', () => {
    const history = replayRecords([session([makeSet(100, 5), makeSet(95, 5)], 1)])
    const heavy = makeSet(100, 7)
    const lighter = makeSet(95, 7)
    const result = detectSessionRecords(history.bests, session([heavy, lighter], 2))
    expect(result.setRecords.get(heavy.id)).toContain('reps')
    expect(result.setRecords.get(lighter.id)).toBeUndefined()
  })

  it('groups pound-derived weights that differ only by rounding noise', () => {
    expect(weightKey(102.05828325)).toBe('102.06')
    expect(weightKey(102.0582832500001)).toBe('102.06')
    expect(weightKey(undefined)).toBe('0')
    const history = replayRecords([session([makeSet(102.05828325, 5)], 1)])
    const set = makeSet(102.0582832500001, 6)
    expect(detectSessionRecords(history.bests, session([set], 2)).setRecords.get(set.id)).toContain('reps')
  })

  it('does not mutate the prior bests', () => {
    const prior = detectSessionRecords(emptyBests(), session([makeSet(100, 5)])).bests
    const snapshot = JSON.stringify(prior)
    detectSessionRecords(prior, session([makeSet(120, 8)], 2))
    expect(JSON.stringify(prior)).toBe(snapshot)
  })
})

describe('records for other tracking types', () => {
  it('tracks most reps for bodyweight work', () => {
    const first = detectSessionRecords(emptyBests(), session([makeSet(undefined, 10)], 1, 'bodyweight_reps'))
    expect(first.bests.repsAtWeight['0']?.value).toBe(10)
    expect(first.bests.weight).toBeUndefined()
    expect(first.bests.sessionVolume).toBeUndefined()
    const set = makeSet(undefined, 12)
    const second = detectSessionRecords(first.bests, session([set], 2, 'bodyweight_reps'))
    expect(second.setRecords.get(set.id)).toEqual(['reps'])
    expect(second.sessionVolumeRecord).toBe(false)
  })

  it('tracks added weight and reps for weighted bodyweight work', () => {
    const first = detectSessionRecords(emptyBests(), session([makeSet(10, 8)], 1, 'weighted_bodyweight'))
    const set = makeSet(15, 6)
    const second = detectSessionRecords(first.bests, session([set], 2, 'weighted_bodyweight'))
    expect(second.setRecords.get(set.id)).toEqual(['weight'])
    expect(second.bests.e1rm).toBeUndefined()
  })

  it('compares assisted work at the same assistance only', () => {
    const first = detectSessionRecords(emptyBests(), session([makeSet(30, 8), makeSet(40, 12)], 1, 'assisted_bodyweight'))
    const set = makeSet(30, 9)
    const second = detectSessionRecords(first.bests, session([set], 2, 'assisted_bodyweight'))
    // 12 reps with more assistance does not block the record at 30 kg assistance.
    expect(second.setRecords.get(set.id)).toEqual(['reps'])
    expect(second.bests.weight).toBeUndefined()
  })

  it('tracks duration and distance', () => {
    const hold = (sec: number): WorkoutSet => makeSet(undefined, undefined, { durationSec: sec })
    const first = detectSessionRecords(emptyBests(), session([hold(60)], 1, 'duration'))
    const longer = hold(75)
    const second = detectSessionRecords(first.bests, session([longer], 2, 'duration'))
    expect(second.setRecords.get(longer.id)).toEqual(['duration'])

    const run = (m: number, sec: number): WorkoutSet => makeSet(undefined, undefined, { distanceM: m, durationSec: sec })
    const base = detectSessionRecords(emptyBests(), session([run(5000, 1500)], 1, 'distance_duration'))
    const further = run(6000, 1400)
    const next = detectSessionRecords(base.bests, session([further], 2, 'distance_duration'))
    expect(next.setRecords.get(further.id)).toEqual(['distance'])
  })

  it('tracks weight and distance for carries', () => {
    const carry = (kg: number, m: number): WorkoutSet => makeSet(kg, undefined, { distanceM: m })
    const first = detectSessionRecords(emptyBests(), session([carry(40, 30)], 1, 'weight_distance'))
    const set = carry(50, 40)
    const second = detectSessionRecords(first.bests, session([set], 2, 'weight_distance'))
    expect(second.setRecords.get(set.id)).toEqual(['weight', 'distance'])
    // A carry with no distance logged moved nothing.
    const empty = carry(80, 0)
    expect(detectSessionRecords(second.bests, session([empty], 3, 'weight_distance')).setRecords.size).toBe(0)
  })
})

describe('replay and storage', () => {
  it('replays a history in order', () => {
    const sessions = [
      session([makeSet(100, 5), makeSet(100, 5)], 1),
      session([makeSet(100, 6), makeSet(100, 5)], 2),
      session([makeSet(95, 5)], 3),
      session([makeSet(105, 5)], 4),
    ]
    const replay = replayRecords(sessions)
    expect(replay.sessions).toHaveLength(4)
    expect(replay.sessions[0]!.events).toEqual([])
    expect(replay.sessions[1]!.events.map((e) => e.type)).toEqual(['e1rm', 'volume', 'reps', 'session_volume'])
    expect(replay.sessions[2]!.events).toEqual([])
    // 105 x 5 is heavier and a better e1RM, but 525 kg does not beat the 600 kg set from session 2.
    expect(replay.sessions[3]!.events.map((e) => e.type)).toEqual(['weight', 'e1rm'])
    expect(replay.bests.weight?.value).toBe(105)
    expect(replay.bests.sessionVolume?.value).toBe(1100)
    expect(replayRecords([]).bests).toEqual(emptyBests())
  })

  it('reports live records for the set just completed', () => {
    const prior = replayRecords([session([makeSet(100, 5)], 1)]).bests
    const a = makeSet(102.5, 5)
    expect(liveSetRecords(prior, 'weight_reps', [a], a.id)).toEqual(['weight', 'e1rm', 'volume'])
    // A better set later in the workout takes the flags over.
    const b = makeSet(105, 5)
    expect(liveSetRecords(prior, 'weight_reps', [a, b], a.id)).toEqual([])
    expect(liveSetRecords(prior, 'weight_reps', [a, b], b.id)).toEqual(['weight', 'e1rm', 'volume'])
    expect(liveSetRecords(prior, 'weight_reps', [a], 'missing')).toEqual([])
  })

  it('round-trips bests through stored rows', () => {
    const { bests } = replayRecords([
      session([makeSet(100, 5), makeSet(90, 8)], 1),
      session([makeSet(102.5, 5)], 2),
    ])
    const rows = bestsToRecords('bench', bests)
    expect(rows.map((r) => r.id).sort()).toEqual(
      [
        'bench|e1rm',
        'bench|reps|100',
        'bench|reps|102.5',
        'bench|reps|90',
        'bench|session_volume',
        'bench|volume',
        'bench|weight',
      ].sort(),
    )
    const weight = rows.find((r) => r.type === 'weight')
    expect(weight).toMatchObject({ exerciseId: 'bench', value: 102.5, weightKg: 102.5, reps: 5, workoutId: 'w2', day: '2026-01-02' })
    const sessionVolume = rows.find((r) => r.type === 'session_volume')
    expect(sessionVolume?.setId).toBeUndefined()
    expect(recordsToBests(rows)).toEqual(bests)
  })

  it('builds stable record ids', () => {
    expect(recordId('bench', 'weight')).toBe('bench|weight')
    expect(recordId('bench', 'reps', 100)).toBe('bench|reps|100')
    expect(recordId('pullup', 'reps')).toBe('pullup|reps|0')
  })
})
