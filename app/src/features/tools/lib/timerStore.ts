/**
 * The running interval timer. It lives outside the screen, so it keeps going
 * (and keeps giving its cues) when the user looks at another screen and comes
 * back. Time is never counted: the store holds when the run started, and the
 * state is worked out from the clock (see `intervalTimer.ts`), so a tab that
 * slept simply catches up.
 *
 * While a timer runs this module holds a wake lock, plays the sound cues and
 * fires the haptics. Both respect their switches in Settings.
 */
import { create } from 'zustand'
import { haptics } from '@/ui/haptics'
import { sound } from '@/ui/sound'
import { wakeLock } from '@/ui/wakeLock'
import {
  buildPhases,
  cueBetween,
  INTERVAL_PRESETS,
  normalizeConfig,
  skipTarget,
  stateAt,
  totalMs,
  type IntervalConfig,
  type Phase,
  type TimerCue,
  type TimerState,
} from './intervalTimer'

export type TimerStatus = 'idle' | 'running' | 'paused' | 'done'

interface TimerStore {
  status: TimerStatus
  /** The configuration of the current or last run. */
  config: IntervalConfig
  phases: Phase[]
  /** While running: the moment at which elapsed time was zero. */
  startedAt: number
  /** While paused or done: the elapsed time at that point. */
  elapsedMs: number

  start(config: IntervalConfig): void
  pause(): void
  resume(): void
  /** Jump to the start of the next phase, or finish from the last one. */
  skip(): void
  /** Back to idle; the configuration is kept. */
  reset(): void
}

const TICK_MS = 100

let ticker: ReturnType<typeof setInterval> | undefined
let previous: TimerState | undefined
let releaseWake: (() => void) | undefined
let wakeGeneration = 0

function playCue(cue: TimerCue): void {
  switch (cue) {
    case 'work':
      sound.start()
      haptics.pattern([70, 50, 70])
      break
    case 'rest':
      sound.done()
      haptics.pattern(160)
      break
    case 'prepare':
    case 'tick':
      sound.tick()
      haptics.tap()
      break
    case 'complete':
      sound.complete()
      haptics.pattern([90, 60, 90, 60, 240])
      break
  }
}

function holdWake(): void {
  const generation = ++wakeGeneration
  void wakeLock.request().then((release) => {
    // Paused or reset while the request was in flight: give it straight back.
    if (generation !== wakeGeneration) release()
    else releaseWake = release
  })
}

function dropWake(): void {
  wakeGeneration += 1
  releaseWake?.()
  releaseWake = undefined
}

function stopTicker(): void {
  if (ticker !== undefined) clearInterval(ticker)
  ticker = undefined
}

function tick(): void {
  const store = useTimerStore.getState()
  if (store.status !== 'running') return
  const state = stateAt(store.phases, Date.now() - store.startedAt)
  const cue = cueBetween(previous, state)
  previous = state
  if (cue) playCue(cue)
  if (state.done) {
    stopTicker()
    dropWake()
    useTimerStore.setState({ status: 'done', elapsedMs: totalMs(store.phases) })
  }
}

function startTicker(): void {
  stopTicker()
  ticker = setInterval(tick, TICK_MS)
  tick()
}

export const useTimerStore = create<TimerStore>()((set, get) => ({
  status: 'idle',
  config: INTERVAL_PRESETS.tabata,
  phases: buildPhases(INTERVAL_PRESETS.tabata),
  startedAt: 0,
  elapsedMs: 0,

  start(input) {
    const config = normalizeConfig(input)
    // Called from the tap that starts the timer, which is what lets audio play later without one.
    sound.unlock()
    previous = undefined
    set({ status: 'running', config, phases: buildPhases(config), startedAt: Date.now(), elapsedMs: 0 })
    holdWake()
    startTicker()
  },

  pause() {
    const { status, startedAt } = get()
    if (status !== 'running') return
    stopTicker()
    dropWake()
    set({ status: 'paused', elapsedMs: Date.now() - startedAt })
  },

  resume() {
    const { status, elapsedMs } = get()
    if (status !== 'paused') return
    sound.unlock()
    set({ status: 'running', startedAt: Date.now() - elapsedMs })
    holdWake()
    startTicker()
  },

  skip() {
    const { status, phases, startedAt, elapsedMs } = get()
    if (status !== 'running' && status !== 'paused') return
    const elapsed = status === 'running' ? Date.now() - startedAt : elapsedMs
    const target = skipTarget(phases, stateAt(phases, elapsed).index)
    if (status === 'running') {
      set({ startedAt: Date.now() - target })
      tick()
    } else if (target >= totalMs(phases)) {
      previous = undefined
      set({ status: 'done', elapsedMs: target })
    } else {
      set({ elapsedMs: target })
    }
  },

  reset() {
    stopTicker()
    dropWake()
    previous = undefined
    set({ status: 'idle', elapsedMs: 0, startedAt: 0 })
  },
}))

/** Elapsed time of the timer at `now`, whatever its status. */
export function timerElapsedMs(store: Pick<TimerStore, 'status' | 'startedAt' | 'elapsedMs'>, now: number): number {
  return store.status === 'running' ? Math.max(0, now - store.startedAt) : store.elapsedMs
}
