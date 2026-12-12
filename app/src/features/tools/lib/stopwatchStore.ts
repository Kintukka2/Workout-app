/**
 * The stopwatch. Like the interval timer it lives outside its screen and is
 * defined by timestamps, so it keeps time across navigation and sleeping
 * tabs without counting ticks.
 */
import { create } from 'zustand'

export type StopwatchStatus = 'idle' | 'running' | 'stopped'

interface StopwatchStore {
  status: StopwatchStatus
  /** While running: the moment at which elapsed time was zero. */
  startedAt: number
  /** While stopped: the elapsed time at that point. */
  elapsedMs: number
  /** Elapsed time at each lap mark, oldest first. */
  marks: number[]

  start(): void
  stop(): void
  /** Mark a lap at the current time. Only while running. */
  lap(): void
  reset(): void
}

export const useStopwatchStore = create<StopwatchStore>()((set, get) => ({
  status: 'idle',
  startedAt: 0,
  elapsedMs: 0,
  marks: [],

  start() {
    const { status, elapsedMs } = get()
    if (status === 'running') return
    set({ status: 'running', startedAt: Date.now() - elapsedMs })
  },

  stop() {
    const { status, startedAt } = get()
    if (status !== 'running') return
    set({ status: 'stopped', elapsedMs: Date.now() - startedAt })
  },

  lap() {
    const { status, startedAt, marks } = get()
    if (status !== 'running') return
    set({ marks: [...marks, Date.now() - startedAt] })
  },

  reset() {
    set({ status: 'idle', startedAt: 0, elapsedMs: 0, marks: [] })
  },
}))

/** Elapsed time at `now`, whatever the status. */
export function stopwatchElapsedMs(store: Pick<StopwatchStore, 'status' | 'startedAt' | 'elapsedMs'>, now: number): number {
  return store.status === 'running' ? Math.max(0, now - store.startedAt) : store.elapsedMs
}

export interface Lap {
  /** 1-based. */
  number: number
  /** Length of the lap. */
  lapMs: number
  /** Elapsed time when the lap ended. */
  totalMs: number
}

/** Finished laps from the lap marks, oldest first. */
export function lapsFrom(marks: readonly number[]): Lap[] {
  return marks.map((totalMs, index) => ({ number: index + 1, lapMs: totalMs - (marks[index - 1] ?? 0), totalMs }))
}

/** The numbers of the fastest and slowest finished laps. Absent with fewer than two laps, where neither means anything. */
export function lapExtremes(laps: readonly Lap[]): { fastest: number; slowest: number } | undefined {
  if (laps.length < 2) return undefined
  let fastest = laps[0] as Lap
  let slowest = laps[0] as Lap
  for (const lap of laps) {
    if (lap.lapMs < fastest.lapMs) fastest = lap
    if (lap.lapMs > slowest.lapMs) slowest = lap
  }
  return fastest.number === slowest.number ? undefined : { fastest: fastest.number, slowest: slowest.number }
}

/** `1:05.42`, `12.08`: a stopwatch reading to hundredths. Hours appear only when needed. */
export function formatStopwatch(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 10))
  const hundredths = total % 100
  const seconds = Math.floor(total / 100) % 60
  const minutes = Math.floor(total / 6000) % 60
  const hours = Math.floor(total / 360_000)
  const pad = (n: number): string => String(n).padStart(2, '0')
  const tail = `${pad(seconds)}.${pad(hundredths)}`
  if (hours > 0) return `${hours}:${pad(minutes)}:${tail}`
  return `${minutes}:${tail}`
}
