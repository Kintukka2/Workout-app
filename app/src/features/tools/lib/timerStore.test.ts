import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/ui/sound', () => ({
  sound: { unlock: vi.fn(), tick: vi.fn(), start: vi.fn(), done: vi.fn(), complete: vi.fn() },
}))
vi.mock('@/ui/haptics', () => ({
  haptics: { tap: vi.fn(), pattern: vi.fn() },
}))
vi.mock('@/ui/wakeLock', () => {
  const release = vi.fn()
  return { wakeLock: { request: vi.fn(async () => release) }, __release: release }
})

import { sound } from '@/ui/sound'
import { wakeLock } from '@/ui/wakeLock'
import * as wakeLockModule from '@/ui/wakeLock'
import { stateAt } from './intervalTimer'
import { timerElapsedMs, useTimerStore } from './timerStore'

const release = (wakeLockModule as unknown as { __release: ReturnType<typeof vi.fn> }).__release
const config = { mode: 'custom', prepareSec: 0, workSec: 10, restSec: 5, rounds: 2 } as const
const store = () => useTimerStore.getState()
const phase = () => stateAt(store().phases, timerElapsedMs(store(), Date.now())).phase

describe('timerStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 12, 18, 0, 0))
    vi.clearAllMocks()
    store().reset()
    vi.clearAllMocks()
  })

  afterEach(() => {
    store().reset()
    vi.useRealTimers()
  })

  it('starts a run: unlocks audio, announces the first phase, holds the screen', async () => {
    store().start(config)
    await vi.advanceTimersByTimeAsync(0)
    expect(store().status).toBe('running')
    expect(sound.unlock).toHaveBeenCalledTimes(1)
    expect(sound.start).toHaveBeenCalledTimes(1)
    expect(wakeLock.request).toHaveBeenCalledTimes(1)
    expect(phase()).toMatchObject({ kind: 'work', round: 1 })
  })

  it('ticks the last three seconds and announces each change of phase', async () => {
    store().start(config)
    await vi.advanceTimersByTimeAsync(6_900)
    expect(sound.tick).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(3_000) // through 3, 2 and 1
    expect(sound.tick).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(300) // into the rest
    expect(sound.done).toHaveBeenCalledTimes(1)
    expect(phase()).toMatchObject({ kind: 'rest', round: 1 })
    await vi.advanceTimersByTimeAsync(5_000) // into round 2
    expect(sound.start).toHaveBeenCalledTimes(2)
    expect(phase()).toMatchObject({ kind: 'work', round: 2 })
  })

  it('finishes by itself, once, and lets the screen sleep again', async () => {
    store().start(config)
    await vi.advanceTimersByTimeAsync(25_200)
    expect(store().status).toBe('done')
    expect(sound.complete).toHaveBeenCalledTimes(1)
    expect(release).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(sound.complete).toHaveBeenCalledTimes(1)
    expect(timerElapsedMs(store(), Date.now())).toBe(25_000)
  })

  it('pauses without losing its place, and resumes from it', async () => {
    store().start(config)
    await vi.advanceTimersByTimeAsync(4_000)
    store().pause()
    expect(store().status).toBe('paused')
    expect(release).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(timerElapsedMs(store(), Date.now())).toBe(4_000)
    store().resume()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(store().status).toBe('running')
    expect(timerElapsedMs(store(), Date.now())).toBe(5_000)
    expect(wakeLock.request).toHaveBeenCalledTimes(2)
  })

  it('skips to the next phase, and from the last one to the end', async () => {
    store().start(config)
    await vi.advanceTimersByTimeAsync(2_000)
    store().skip()
    expect(phase()).toMatchObject({ kind: 'rest', round: 1 })
    expect(sound.done).toHaveBeenCalledTimes(1)
    store().skip()
    expect(phase()).toMatchObject({ kind: 'work', round: 2 })
    store().skip()
    expect(store().status).toBe('done')
    expect(sound.complete).toHaveBeenCalledTimes(1)
  })

  it('skips while paused without making a sound until it runs again', async () => {
    store().start(config)
    await vi.advanceTimersByTimeAsync(2_000)
    store().pause()
    vi.clearAllMocks()
    store().skip()
    expect(phase()).toMatchObject({ kind: 'rest', round: 1 })
    expect(sound.done).not.toHaveBeenCalled()
    store().resume()
    await vi.advanceTimersByTimeAsync(100)
    expect(sound.done).toHaveBeenCalledTimes(1)
  })

  it('catches up after the tab slept, announcing only where it is now', async () => {
    store().start(config)
    await vi.advanceTimersByTimeAsync(1_000)
    vi.clearAllMocks()
    // No ticks for twelve seconds: the clock moved, the interval did not fire.
    vi.setSystemTime(Date.now() + 12_000)
    await vi.advanceTimersByTimeAsync(100)
    expect(phase()).toMatchObject({ kind: 'rest', round: 1 })
    expect(sound.done).toHaveBeenCalledTimes(1)
    expect(sound.start).not.toHaveBeenCalled()
  })

  it('resets to idle and keeps the configuration', async () => {
    store().start(config)
    await vi.advanceTimersByTimeAsync(3_000)
    store().reset()
    expect(store()).toMatchObject({ status: 'idle', elapsedMs: 0 })
    expect(store().config).toMatchObject({ workSec: 10, rounds: 2 })
    await vi.advanceTimersByTimeAsync(30_000)
    expect(sound.complete).not.toHaveBeenCalled()
  })
})
