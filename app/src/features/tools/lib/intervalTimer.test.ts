import { describe, expect, it } from 'vitest'
import {
  buildPhases,
  cueBetween,
  describeConfig,
  INTERVAL_PRESETS,
  normalizeConfig,
  secondsLeft,
  skipTarget,
  stateAt,
  totalMs,
  workMs,
  type IntervalConfig,
} from './intervalTimer'

const tabata = INTERVAL_PRESETS.tabata
const noPrepare: IntervalConfig = { ...tabata, prepareSec: 0 }

describe('buildPhases', () => {
  it('is a countdown, then work and rest, with no rest after the last round', () => {
    const phases = buildPhases(tabata)
    expect(phases).toHaveLength(1 + 8 + 7)
    expect(phases[0]).toEqual({ kind: 'prepare', round: 0, durationMs: 10_000, startMs: 0 })
    expect(phases[1]).toEqual({ kind: 'work', round: 1, durationMs: 20_000, startMs: 10_000 })
    expect(phases[2]).toEqual({ kind: 'rest', round: 1, durationMs: 10_000, startMs: 30_000 })
    expect(phases.at(-1)).toMatchObject({ kind: 'work', round: 8 })
  })

  it('makes the classic Tabata four minutes less the last rest', () => {
    expect(totalMs(buildPhases(noPrepare))).toBe((8 * 20 + 7 * 10) * 1000)
    expect(workMs(buildPhases(noPrepare))).toBe(160_000)
  })

  it('runs EMOM as back-to-back intervals', () => {
    const phases = buildPhases({ ...INTERVAL_PRESETS.emom, prepareSec: 0 })
    expect(phases).toHaveLength(10)
    expect(phases.every((phase) => phase.kind === 'work' && phase.durationMs === 60_000)).toBe(true)
    expect(totalMs(phases)).toBe(600_000)
  })

  it('leaves out phases of no length', () => {
    const phases = buildPhases({ mode: 'custom', prepareSec: 0, workSec: 30, restSec: 0, rounds: 3 })
    expect(phases.map((phase) => phase.kind)).toEqual(['work', 'work', 'work'])
  })
})

describe('normalizeConfig', () => {
  it('brings values inside their limits', () => {
    expect(normalizeConfig({ mode: 'custom', prepareSec: -5, workSec: 1, restSec: 5000, rounds: 0 })).toEqual({
      mode: 'custom',
      prepareSec: 0,
      workSec: 5,
      restSec: 900,
      rounds: 1,
    })
  })

  it('never gives EMOM a rest', () => {
    expect(normalizeConfig({ ...INTERVAL_PRESETS.emom, restSec: 30 }).restSec).toBe(0)
  })

  it('survives a value that is not a number', () => {
    expect(normalizeConfig({ ...tabata, rounds: Number.NaN }).rounds).toBe(1)
  })
})

describe('stateAt', () => {
  const phases = buildPhases(tabata)

  it('starts in the countdown', () => {
    const state = stateAt(phases, 0)
    expect(state).toMatchObject({ index: 0, remainingMs: 10_000, progress: 0, roundsDone: 0, done: false })
    expect(state.phase?.kind).toBe('prepare')
    expect(state.next?.kind).toBe('work')
  })

  it('moves to the next phase exactly on the boundary', () => {
    expect(stateAt(phases, 9_999).phase?.kind).toBe('prepare')
    const state = stateAt(phases, 10_000)
    expect(state.phase).toMatchObject({ kind: 'work', round: 1 })
    expect(state.remainingMs).toBe(20_000)
  })

  it('counts a round as done once its work is over', () => {
    expect(stateAt(phases, 15_000).roundsDone).toBe(0)
    expect(stateAt(phases, 31_000)).toMatchObject({ roundsDone: 1 })
    expect(stateAt(phases, 31_000).phase).toMatchObject({ kind: 'rest', round: 1 })
    expect(stateAt(phases, 41_000).phase).toMatchObject({ kind: 'work', round: 2 })
  })

  it('reports what is left of the whole run', () => {
    expect(stateAt(phases, 60_000).totalRemainingMs).toBe(totalMs(phases) - 60_000)
  })

  it('is done at the end and stays done', () => {
    const end = stateAt(phases, totalMs(phases))
    expect(end).toMatchObject({ done: true, index: phases.length, remainingMs: 0, totalRemainingMs: 0, roundsDone: 8 })
    expect(end.phase).toBeUndefined()
    expect(stateAt(phases, totalMs(phases) + 60_000).done).toBe(true)
  })

  it('reads time before the start as the start', () => {
    expect(stateAt(phases, -500).index).toBe(0)
  })

  it('is done at once with nothing to run', () => {
    expect(stateAt([], 0).done).toBe(true)
  })
})

describe('skipTarget', () => {
  const phases = buildPhases(noPrepare)

  it('jumps to the start of the next phase', () => {
    expect(skipTarget(phases, 0)).toBe(20_000)
    expect(stateAt(phases, skipTarget(phases, 0)).phase?.kind).toBe('rest')
  })

  it('ends the run from the last phase', () => {
    expect(skipTarget(phases, phases.length - 1)).toBe(totalMs(phases))
  })
})

describe('secondsLeft', () => {
  it('reads like a countdown', () => {
    expect(secondsLeft(20_000)).toBe(20)
    expect(secondsLeft(19_999)).toBe(20)
    expect(secondsLeft(200)).toBe(1)
    expect(secondsLeft(0)).toBe(0)
  })
})

describe('cueBetween', () => {
  const phases = buildPhases(tabata)
  const at = (ms: number) => stateAt(phases, ms)

  it('announces the first phase when the run starts', () => {
    expect(cueBetween(undefined, at(0))).toBe('prepare')
  })

  it('announces work and rest as they begin', () => {
    expect(cueBetween(at(9_900), at(10_000))).toBe('work')
    expect(cueBetween(at(29_900), at(30_050))).toBe('rest')
  })

  it('ticks on the last three seconds, once each', () => {
    expect(cueBetween(at(26_900), at(27_000))).toBe('tick') // 3 left
    expect(cueBetween(at(27_000), at(27_100))).toBeUndefined()
    expect(cueBetween(at(27_950), at(28_050))).toBe('tick') // 2 left
    expect(cueBetween(at(28_950), at(29_050))).toBe('tick') // 1 left
    expect(cueBetween(at(20_000), at(20_100))).toBeUndefined()
  })

  it('does not tick in a phase too short for a run-up', () => {
    const short = buildPhases({ mode: 'custom', prepareSec: 3, workSec: 10, restSec: 0, rounds: 1 })
    expect(cueBetween(stateAt(short, 900), stateAt(short, 1_100))).toBeUndefined()
  })

  it('announces only the phase now running after a gap', () => {
    // Asleep from the countdown until well into round 3.
    expect(cueBetween(at(5_000), at(75_000))).toBe('work')
  })

  it('announces the end once', () => {
    const end = totalMs(phases)
    expect(cueBetween(at(end - 100), at(end))).toBe('complete')
    expect(cueBetween(at(end), at(end + 100))).toBeUndefined()
  })
})

describe('describeConfig', () => {
  const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

  it('says the structure in a line', () => {
    expect(describeConfig(tabata, clock)).toBe('8 × 0:20 work, 0:10 rest')
    expect(describeConfig(INTERVAL_PRESETS.emom, clock)).toBe('10 × 1:00')
    expect(describeConfig({ mode: 'custom', prepareSec: 0, workSec: 90, restSec: 0, rounds: 3 }, clock)).toBe('3 × 1:30 work, no rest')
  })
})
