/**
 * The interval timer as pure functions: a configuration becomes a list of
 * phases, and the state of a run is a function of how much time has passed.
 * Nothing here ticks; the store (`timerStore.ts`) supplies the elapsed time,
 * which is why a timer survives a sleeping tab and can be tested without a
 * clock.
 */

export type IntervalMode = 'tabata' | 'emom' | 'custom'

export interface IntervalConfig {
  mode: IntervalMode
  /** Countdown before the first round, seconds. 0 for none. */
  prepareSec: number
  /** Length of the work part of a round, seconds. For EMOM this is the whole interval. */
  workSec: number
  /** Rest after each round except the last, seconds. 0 for none. */
  restSec: number
  rounds: number
}

export const INTERVAL_MODE_LABELS: Record<IntervalMode, { name: string; summary: string }> = {
  tabata: { name: 'Tabata', summary: 'Short all-out efforts with half as much rest' },
  emom: { name: 'EMOM', summary: 'Every minute on the minute: start a set as each interval begins' },
  custom: { name: 'Custom', summary: 'Your own work, rest and rounds' },
}

export const INTERVAL_PRESETS: Record<IntervalMode, IntervalConfig> = {
  tabata: { mode: 'tabata', prepareSec: 10, workSec: 20, restSec: 10, rounds: 8 },
  emom: { mode: 'emom', prepareSec: 10, workSec: 60, restSec: 0, rounds: 10 },
  custom: { mode: 'custom', prepareSec: 10, workSec: 40, restSec: 20, rounds: 6 },
}

export const INTERVAL_LIMITS = {
  prepareSec: { min: 0, max: 60 },
  workSec: { min: 5, max: 1800 },
  restSec: { min: 0, max: 900 },
  rounds: { min: 1, max: 99 },
} as const

/** A configuration with every value brought inside its limits. EMOM never has a rest. */
export function normalizeConfig(config: IntervalConfig): IntervalConfig {
  const clamp = (value: number, { min, max }: { min: number; max: number }): number =>
    Math.min(max, Math.max(min, Number.isFinite(value) ? Math.round(value) : min))
  return {
    mode: config.mode,
    prepareSec: clamp(config.prepareSec, INTERVAL_LIMITS.prepareSec),
    workSec: clamp(config.workSec, INTERVAL_LIMITS.workSec),
    restSec: config.mode === 'emom' ? 0 : clamp(config.restSec, INTERVAL_LIMITS.restSec),
    rounds: clamp(config.rounds, INTERVAL_LIMITS.rounds),
  }
}

export type PhaseKind = 'prepare' | 'work' | 'rest'

export interface Phase {
  kind: PhaseKind
  /** 1-based round the phase belongs to. 0 for the countdown before the first. */
  round: number
  durationMs: number
  /** Offset of the phase from the start of the run. */
  startMs: number
}

/**
 * The phases of a run, in order: an optional countdown, then work and rest
 * alternating. There is no rest after the last round: the run ends when the
 * last work ends.
 */
export function buildPhases(input: IntervalConfig): Phase[] {
  const config = normalizeConfig(input)
  const phases: Phase[] = []
  let startMs = 0
  const push = (kind: PhaseKind, round: number, seconds: number): void => {
    if (!(seconds > 0)) return
    phases.push({ kind, round, durationMs: seconds * 1000, startMs })
    startMs += seconds * 1000
  }
  push('prepare', 0, config.prepareSec)
  for (let round = 1; round <= config.rounds; round++) {
    push('work', round, config.workSec)
    if (round < config.rounds) push('rest', round, config.restSec)
  }
  return phases
}

/** Length of the whole run, countdown included. */
export function totalMs(phases: readonly Phase[]): number {
  const last = phases.at(-1)
  return last ? last.startMs + last.durationMs : 0
}

/** Time under work across the run, for the summary line. */
export function workMs(phases: readonly Phase[]): number {
  return phases.reduce((sum, phase) => (phase.kind === 'work' ? sum + phase.durationMs : sum), 0)
}

export interface TimerState {
  /** Index of the current phase. Equal to `phases.length` once the run is over. */
  index: number
  /** The current phase, or `undefined` once the run is over. */
  phase: Phase | undefined
  /** The phase after this one, if any. */
  next: Phase | undefined
  /** Milliseconds left in the current phase. */
  remainingMs: number
  /** Share of the current phase that has passed, 0 to 1. */
  progress: number
  /** Milliseconds left in the whole run. */
  totalRemainingMs: number
  /** Rounds whose work is finished. */
  roundsDone: number
  done: boolean
}

/** Where a run is after `elapsedMs`. Negative time is read as the start. */
export function stateAt(phases: readonly Phase[], elapsedMs: number): TimerState {
  const total = totalMs(phases)
  const elapsed = Math.max(0, elapsedMs)
  const rounds = phases.reduce((max, phase) => Math.max(max, phase.round), 0)
  if (phases.length === 0 || elapsed >= total) {
    return { index: phases.length, phase: undefined, next: undefined, remainingMs: 0, progress: 1, totalRemainingMs: 0, roundsDone: rounds, done: true }
  }
  let index = 0
  for (let i = 0; i < phases.length; i++) {
    const phase = phases[i] as Phase
    if (elapsed < phase.startMs + phase.durationMs) {
      index = i
      break
    }
  }
  const phase = phases[index] as Phase
  const into = elapsed - phase.startMs
  return {
    index,
    phase,
    next: phases[index + 1],
    remainingMs: phase.durationMs - into,
    progress: phase.durationMs > 0 ? into / phase.durationMs : 1,
    totalRemainingMs: total - elapsed,
    // During work the round is still under way; during its rest it is done.
    roundsDone: phase.kind === 'work' ? phase.round - 1 : phase.round,
    done: false,
  }
}

/** The elapsed time at which the phase after `index` begins: where Skip jumps to. */
export function skipTarget(phases: readonly Phase[], index: number): number {
  const next = phases[index + 1]
  return next ? next.startMs : totalMs(phases)
}

/** Whole seconds left, the way a countdown reads: 0.2 s left shows 1, and 0 only at the end. */
export function secondsLeft(remainingMs: number): number {
  return Math.max(0, Math.ceil(remainingMs / 1000 - 1e-9))
}

export type TimerCue =
  /** A work phase begins. */
  | 'work'
  /** A rest phase begins. */
  | 'rest'
  /** The countdown before the first round begins. */
  | 'prepare'
  /** One of the last three seconds of a phase. */
  | 'tick'
  /** The run is over. */
  | 'complete'

/**
 * The cue to play when a run moves from one state to the next, if any. At
 * most one: a phase change wins over a tick, and when several phases went by
 * unseen (the tab was asleep) only the phase now running is announced.
 */
export function cueBetween(previous: TimerState | undefined, current: TimerState): TimerCue | undefined {
  if (current.done) return previous && !previous.done ? 'complete' : undefined
  if (!current.phase) return undefined
  if (!previous || previous.index !== current.index) return current.phase.kind
  const before = secondsLeft(previous.remainingMs)
  const now = secondsLeft(current.remainingMs)
  // Tick on 3, 2, 1, but not in phases too short to have a run-up.
  if (now !== before && now >= 1 && now <= 3 && current.phase.durationMs >= 5000) return 'tick'
  return undefined
}

/** `8 × 0:20 work, 0:10 rest`: the structure of a run in a line. */
export function describeConfig(input: IntervalConfig, formatTimer: (seconds: number) => string): string {
  const config = normalizeConfig(input)
  if (config.mode === 'emom') return `${config.rounds} × ${formatTimer(config.workSec)}`
  const rest = config.restSec > 0 ? `, ${formatTimer(config.restSec)} rest` : ', no rest'
  return `${config.rounds} × ${formatTimer(config.workSec)} work${rest}`
}
