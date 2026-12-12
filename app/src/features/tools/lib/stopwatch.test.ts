import { describe, expect, it } from 'vitest'
import { formatStopwatch, lapExtremes, lapsFrom, stopwatchElapsedMs } from './stopwatchStore'

describe('formatStopwatch', () => {
  it('reads to hundredths', () => {
    expect(formatStopwatch(0)).toBe('0:00.00')
    expect(formatStopwatch(12_080)).toBe('0:12.08')
    expect(formatStopwatch(65_420)).toBe('1:05.42')
    expect(formatStopwatch(65_429)).toBe('1:05.42')
  })

  it('adds hours only when needed', () => {
    expect(formatStopwatch(3_599_990)).toBe('59:59.99')
    expect(formatStopwatch(3_661_000)).toBe('1:01:01.00')
  })

  it('never reads below zero', () => {
    expect(formatStopwatch(-50)).toBe('0:00.00')
  })
})

describe('laps', () => {
  it('are the gaps between lap marks', () => {
    expect(lapsFrom([30_000, 75_000, 100_000])).toEqual([
      { number: 1, lapMs: 30_000, totalMs: 30_000 },
      { number: 2, lapMs: 45_000, totalMs: 75_000 },
      { number: 3, lapMs: 25_000, totalMs: 100_000 },
    ])
  })

  it('name the fastest and slowest once there are two', () => {
    expect(lapExtremes(lapsFrom([30_000]))).toBeUndefined()
    expect(lapExtremes(lapsFrom([30_000, 75_000, 100_000]))).toEqual({ fastest: 3, slowest: 2 })
  })

  it('name neither when every lap is the same', () => {
    expect(lapExtremes(lapsFrom([10_000, 20_000]))).toBeUndefined()
  })
})

describe('stopwatchElapsedMs', () => {
  it('follows the clock while running and holds while stopped', () => {
    expect(stopwatchElapsedMs({ status: 'running', startedAt: 1_000, elapsedMs: 0 }, 4_500)).toBe(3_500)
    expect(stopwatchElapsedMs({ status: 'stopped', startedAt: 1_000, elapsedMs: 2_000 }, 9_000)).toBe(2_000)
    expect(stopwatchElapsedMs({ status: 'idle', startedAt: 0, elapsedMs: 0 }, 9_000)).toBe(0)
  })
})
