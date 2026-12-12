/**
 * Short synthesised cues for timers. No audio files: a couple of oscillators
 * through a gain envelope, so cues are instant and work offline.
 *
 *   sound.tick()       last seconds of a countdown
 *   sound.start()      a timer or interval begins
 *   sound.done()       rest is over
 *   sound.complete()   a workout or a long timer finished
 *   sound.error()      a refused action
 *
 * Browsers only start audio after a user gesture. Call `sound.unlock()` from
 * the tap that starts a timer; every cue also tries to resume on its own.
 */

const STORAGE_KEY = 'soma.sound'

interface Tone {
  /** Hz. */
  freq: number
  /** Seconds from the start of the cue. */
  at: number
  /** Seconds. */
  length: number
  /** 0 to 1. */
  level?: number
  type?: OscillatorType
  /** Glide to this frequency over the tone. */
  to?: number
}

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

// Reading `localStorage` can itself throw (a sandboxed frame), so the check lives inside readStored().
let enabled = readStored()
let volume = 0.5
let ctx: AudioContext | null = null
let master: GainNode | null = null

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    try {
      ctx = new Ctor({ latencyHint: 'interactive' })
      master = ctx.createGain()
      master.gain.value = volume
      master.connect(ctx.destination)
    } catch {
      ctx = null
      return null
    }
  }
  return ctx
}

function play(tones: Tone[]): void {
  if (!enabled) return
  const ac = context()
  if (!ac || !master) return
  if (ac.state === 'suspended') void ac.resume().catch(() => {})
  const t0 = ac.currentTime + 0.01
  for (const tone of tones) {
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    const start = t0 + tone.at
    const end = start + tone.length
    const level = tone.level ?? 0.5
    osc.type = tone.type ?? 'sine'
    osc.frequency.setValueAtTime(tone.freq, start)
    if (tone.to) osc.frequency.exponentialRampToValueAtTime(tone.to, end)
    // A 6ms attack and an exponential tail keep the cue free of clicks.
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(level, start + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, end)
    osc.connect(gain).connect(master)
    osc.start(start)
    osc.stop(end + 0.02)
  }
}

export const sound = {
  /** One soft blip. */
  tick: () => play([{ freq: 880, at: 0, length: 0.07, level: 0.35 }]),

  /** Rising pair. */
  start: () =>
    play([
      { freq: 660, at: 0, length: 0.09, level: 0.4 },
      { freq: 990, at: 0.09, length: 0.14, level: 0.45 },
    ]),

  /** Two clear notes: the rest timer ran out. */
  done: () =>
    play([
      { freq: 1046.5, at: 0, length: 0.16, level: 0.55 },
      { freq: 1568, at: 0.17, length: 0.32, level: 0.6 },
    ]),

  /** Three-note rise for the end of a session. */
  complete: () =>
    play([
      { freq: 783.99, at: 0, length: 0.14, level: 0.5 },
      { freq: 1046.5, at: 0.13, length: 0.14, level: 0.5 },
      { freq: 1568, at: 0.26, length: 0.5, level: 0.55 },
    ]),

  /** Low falling tone. */
  error: () => play([{ freq: 220, to: 150, at: 0, length: 0.22, level: 0.5, type: 'triangle' }]),

  /** Call from a user gesture so later cues can play without one. */
  unlock(): void {
    const ac = context()
    if (ac && ac.state === 'suspended') void ac.resume().catch(() => {})
  },

  isEnabled: () => enabled,

  setEnabled(next: boolean): void {
    enabled = next
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off')
    } catch {
      // Private mode: the switch still holds for this session.
    }
  },

  /** 0 to 1. */
  setVolume(next: number): void {
    volume = Math.min(1, Math.max(0, next))
    if (master) master.gain.value = volume
  },
}
