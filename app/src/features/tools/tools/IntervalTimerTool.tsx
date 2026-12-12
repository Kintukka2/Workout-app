import { Check, Pause, Play, RotateCcw, SkipForward, Volume2, VolumeX } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { useSettings } from '@/data/hooks'
import { settingsRepo } from '@/data/repos'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { formatDuration, formatTimer } from '@/ui/format'
import { IconButton } from '@/ui/IconButton'
import { Screen } from '@/ui/Screen'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { sound } from '@/ui/sound'
import { Stepper } from '@/ui/Stepper'
import { toneVar, type Tone } from '@/ui/tone'
import { Note } from '../components/ToolFrame'
import { useToolPref } from '../components/toolState'
import { useRafNow } from '../components/useRafNow'
import {
  buildPhases,
  describeConfig,
  INTERVAL_LIMITS,
  INTERVAL_MODE_LABELS,
  INTERVAL_PRESETS,
  normalizeConfig,
  secondsLeft,
  stateAt,
  totalMs,
  workMs,
  type IntervalConfig,
  type IntervalMode,
  type Phase,
  type PhaseKind,
  type TimerState,
} from '../lib/intervalTimer'
import { timerElapsedMs, useTimerStore } from '../lib/timerStore'

const PHASE_LABEL: Record<PhaseKind, string> = { prepare: 'Get ready', work: 'Work', rest: 'Rest' }
/** Work is the point and is lime; rest is recovery and is cyan; the countdown is neutral. */
const PHASE_TONE: Record<PhaseKind, Tone> = { prepare: 'neutral', work: 'accent', rest: 'cyan' }

/** `/tools/timer`: Tabata, EMOM and custom rounds, with sound, haptics and the screen kept awake. */
export function Component() {
  const settings = useSettings()
  const status = useTimerStore((store) => store.status)
  const [mode, setMode] = useToolPref<IntervalMode>('timer', 'mode', 'tabata')
  const [configs, setConfigs] = useToolPref<Record<IntervalMode, IntervalConfig>>('timer', 'configs', INTERVAL_PRESETS)
  // `/tools/timer?mode=emom` opens on that kind (the `/tools/tabata` and `/tools/emom` addresses lead here).
  const [params] = useSearchParams()
  const requested = params.get('mode')
  useEffect(() => {
    if (requested === 'tabata' || requested === 'emom' || requested === 'custom') setMode(requested)
    // Applied when the address changes, not when the setter's identity does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requested])
  const config = normalizeConfig({ ...INTERVAL_PRESETS[mode], ...configs[mode], mode })
  const patch = (change: Partial<IntervalConfig>) => setConfigs({ ...configs, [mode]: normalizeConfig({ ...config, ...change }) })

  const toggleSound = () => {
    const next = !settings.sound
    sound.setEnabled(next)
    if (next) {
      sound.unlock()
      sound.tick()
    }
    void settingsRepo.update({ sound: next })
  }
  const soundButton = (
    <IconButton label={settings.sound ? 'Mute the timer sounds' : 'Turn the timer sounds on'} onClick={toggleSound}>
      {settings.sound ? <Volume2 /> : <VolumeX />}
    </IconButton>
  )

  if (status !== 'idle') return <Running soundButton={soundButton} />

  const phases = buildPhases(config)
  const isPreset = JSON.stringify(config) === JSON.stringify(INTERVAL_PRESETS[mode])

  return (
    <Screen
      title="Interval timer"
      eyebrow="Tools"
      back="/tools"
      actions={soundButton}
      footer={
        <Button variant="primary" block leading={<Play className="size-5" />} onClick={() => useTimerStore.getState().start(config)} data-testid="timer-start">
          Start
        </Button>
      }
    >
      <div className="stagger flex flex-col gap-6 pt-2 pb-4">
        <SegmentedControl
          label="Kind of timer"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'tabata', label: 'Tabata' },
            { value: 'emom', label: 'EMOM' },
            { value: 'custom', label: 'Custom' },
          ]}
        />

        <Card variant="hero" padding="lg">
          <div className="flex items-center justify-between gap-3">
            <span className="eyebrow">Total time</span>
            <span className="tick">{formatDuration(workMs(phases) / 1000, 'full')} of work</span>
          </div>
          <div className="display mt-3 text-6xl leading-none" data-testid="timer-total">
            {formatTimer((totalMs(phases) - config.prepareSec * 1000) / 1000)}
          </div>
          <p className="mt-3 text-sm text-fg-2">{describeConfig(config, formatTimer)}</p>
          <PhaseStrip phases={phases} className="mt-4" />
        </Card>

        <Card padding="none">
          <div className="flex flex-col [&>*+*]:border-t [&>*+*]:border-line">
            <ConfigRow
              title={mode === 'emom' ? 'Every' : 'Work'}
              subtitle={mode === 'emom' ? 'Start a set at the top of each' : undefined}
              control={
                <Stepper
                  label={mode === 'emom' ? 'Interval' : 'Work'}
                  value={config.workSec}
                  onChange={(workSec) => patch({ workSec })}
                  step={mode === 'emom' ? 15 : 5}
                  min={mode === 'emom' ? 15 : INTERVAL_LIMITS.workSec.min}
                  max={INTERVAL_LIMITS.workSec.max}
                  format={formatTimer}
                />
              }
            />
            {mode !== 'emom' ? (
              <ConfigRow
                title="Rest"
                control={
                  <Stepper
                    label="Rest"
                    value={config.restSec}
                    onChange={(restSec) => patch({ restSec })}
                    step={5}
                    min={0}
                    max={INTERVAL_LIMITS.restSec.max}
                    format={(seconds) => (seconds === 0 ? 'None' : formatTimer(seconds))}
                  />
                }
              />
            ) : null}
            <ConfigRow
              title="Rounds"
              control={
                <Stepper
                  label="Rounds"
                  value={config.rounds}
                  onChange={(rounds) => patch({ rounds })}
                  min={INTERVAL_LIMITS.rounds.min}
                  max={INTERVAL_LIMITS.rounds.max}
                />
              }
            />
            <ConfigRow
              title="Get ready"
              subtitle="A countdown before the first round"
              control={
                <Stepper
                  label="Get ready"
                  value={config.prepareSec}
                  onChange={(prepareSec) => patch({ prepareSec })}
                  step={5}
                  min={0}
                  max={INTERVAL_LIMITS.prepareSec.max}
                  format={(seconds) => (seconds === 0 ? 'None' : formatTimer(seconds))}
                />
              }
            />
          </div>
        </Card>

        <div className="flex items-start justify-between gap-3">
          <Note className="min-w-0 flex-1">
            {INTERVAL_MODE_LABELS[mode].summary}. The last three seconds of each part tick, and the screen stays on while the timer runs.
          </Note>
          {!isPreset ? (
            <Button size="sm" variant="ghost" className="shrink-0" leading={<RotateCcw className="size-4" />} onClick={() => setConfigs({ ...configs, [mode]: INTERVAL_PRESETS[mode] })}>
              Reset
            </Button>
          ) : null}
        </div>
      </div>
    </Screen>
  )
}

function ConfigRow({ title, subtitle, control }: { title: string; subtitle?: string | undefined; control: ReactNode }) {
  return (
    <div className="flex min-h-16 items-center gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="truncate text-base font-medium text-fg">{title}</div>
        {subtitle ? <div className="mt-0.5 text-sm text-fg-2">{subtitle}</div> : null}
      </div>
      {control}
    </div>
  )
}

/**
 * The run as a strip of its parts, each as wide as it is long: lime for
 * work, cyan for rest, grey for the countdown. With `state` it is a
 * timeline: what has passed is dimmed, and the edge between dim and lit is
 * now.
 */
function PhaseStrip({ phases, state, className }: { phases: readonly Phase[]; state?: TimerState; className?: string }) {
  return (
    <div aria-hidden className={cn('flex h-2 gap-[2px]', className)}>
      {phases.map((phase, index) => {
        const color = toneVar[PHASE_TONE[phase.kind]]
        const passed = `color-mix(in oklab, ${color} 20%, var(--color-surface-3))`
        const current = state ? index === state.index : false
        const lit = !state || index > state.index
        return (
          <span
            key={index}
            className="relative h-full min-w-[2px] overflow-hidden rounded-[2px]"
            style={{ flexGrow: phase.durationMs, flexBasis: 0, background: lit ? `color-mix(in oklab, ${color} ${state ? 55 : 85}%, var(--color-surface-3))` : passed }}
          >
            {current && state ? <span className="absolute inset-y-0 right-0" style={{ width: `${(1 - state.progress) * 100}%`, background: color }} /> : null}
          </span>
        )
      })}
    </div>
  )
}

const RING = 300
const RADIUS = 132
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

function Running({ soundButton }: { soundButton: ReactNode }) {
  const store = useTimerStore()
  const now = useRafNow(store.status === 'running')
  const state = stateAt(store.phases, timerElapsedMs(store, now))
  const { phase } = state
  const rounds = store.config.rounds
  const finished = store.status === 'done' || state.done
  const paused = store.status === 'paused'
  const tone = phase ? PHASE_TONE[phase.kind] : 'accent'
  const color = toneVar[tone]
  const left = secondsLeft(state.remainingMs)
  const phaseName = PHASE_LABEL[phase?.kind ?? 'work']

  return (
    <Screen
      title="Interval timer"
      eyebrow="Tools"
      back="/tools"
      actions={soundButton}
      footer={
        finished ? (
          <div className="flex gap-2">
            <Button className="shrink-0" size="lg" onClick={() => store.reset()}>
              Change
            </Button>
            <Button
              variant="primary"
              className="min-w-0 flex-1"
              size="lg"
              leading={<RotateCcw className="size-5" />}
              onClick={() => store.start(store.config)}
              data-testid="timer-again"
            >
              Again
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <IconButton label="Stop and reset" variant="soft" size="lg" onClick={() => store.reset()}>
              <RotateCcw />
            </IconButton>
            {/* Lime belongs to the work phase while the timer runs; the button takes it only when it is the way to go on. */}
            <Button
              variant={paused ? 'primary' : 'secondary'}
              className="min-w-0 flex-1"
              size="lg"
              leading={paused ? <Play className="size-5" /> : <Pause className="size-5" />}
              onClick={() => (paused ? store.resume() : store.pause())}
              data-testid="timer-toggle"
            >
              {paused ? 'Resume' : 'Pause'}
            </Button>
            <IconButton label="Skip to the next part" variant="soft" size="lg" onClick={() => store.skip()}>
              <SkipForward />
            </IconButton>
          </div>
        )
      }
    >
      <div className="flex min-h-full flex-col items-center pt-3 pb-2" data-testid="timer-running" data-phase={finished ? 'done' : phase?.kind}>
        {/* What to do now, large enough to read from the floor. */}
        <div className="text-center">
          <div
            className="heading text-4xl leading-none transition-colors duration-(--dur-base) ease-out"
            style={{ color: finished || paused || tone === 'neutral' ? undefined : color }}
            aria-live="polite"
            data-testid="timer-phase"
          >
            {finished ? 'Finished' : paused ? 'Paused' : phaseName}
          </div>
          <div className="eyebrow mt-2.5" data-testid="timer-round">
            {finished
              ? describeConfig(store.config, formatTimer)
              : `${paused ? `${phaseName} · ` : ''}${phase && phase.round > 0 ? `Round ${phase.round} of ${rounds}` : `${rounds} ${rounds === 1 ? 'round' : 'rounds'} to go`}`}
          </div>
        </div>

        <div className="relative my-auto grid place-items-center" style={{ width: 'min(100%, 296px)', aspectRatio: '1' }}>
          <svg viewBox={`0 0 ${RING} ${RING}`} className="absolute inset-0 size-full -rotate-90" fill="none" aria-hidden>
            {/* Tick ruler: one mark per second of a minute. */}
            {Array.from({ length: 60 }, (_, i) => {
              const angle = (i / 60) * 2 * Math.PI
              const inner = i % 5 === 0 ? 141 : 144
              return (
                <line
                  key={i}
                  x1={RING / 2 + inner * Math.cos(angle)}
                  y1={RING / 2 + inner * Math.sin(angle)}
                  x2={RING / 2 + 148 * Math.cos(angle)}
                  y2={RING / 2 + 148 * Math.sin(angle)}
                  stroke="var(--color-fg-3)"
                  strokeWidth={1}
                  opacity={i % 5 === 0 ? 0.9 : 0.45}
                />
              )
            })}
            <circle cx={RING / 2} cy={RING / 2} r={RADIUS} strokeWidth={5} style={{ stroke: `color-mix(in oklab, ${color} 16%, var(--color-surface-3))` }} />
            {!finished && state.progress < 1 ? (
              <circle
                cx={RING / 2}
                cy={RING / 2}
                r={RADIUS}
                strokeWidth={5}
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                // The arc is what is left of the part: full at its start, empty at its end.
                strokeDashoffset={CIRCUMFERENCE * state.progress}
                style={{ stroke: color, opacity: paused ? 0.45 : 1 }}
              />
            ) : null}
          </svg>

          {finished ? (
            <div className="relative flex flex-col items-center text-center">
              <Check className="size-12 text-accent" strokeWidth={2.25} aria-hidden />
              <div className="display mt-3 text-5xl leading-none">{formatTimer(totalMs(store.phases) / 1000 - store.config.prepareSec)}</div>
              <div className="eyebrow mt-2.5">Complete</div>
            </div>
          ) : (
            <div
              // The size comes first: the class merger drops a line height that precedes a font size.
              className={cn('dot relative text-fg', left >= 600 ? 'text-5xl' : left >= 60 ? 'text-[5rem]' : 'text-[9.5rem]', 'leading-none', paused && 'opacity-60')}
              role="timer"
              aria-live="off"
              data-testid="timer-count"
            >
              {left >= 60 ? formatTimer(left) : left}
            </div>
          )}
        </div>

        <div className="w-full">
          {finished ? null : (
            <div className="tick mb-3 text-center" data-testid="timer-next">
              {state.next ? `Next · ${PHASE_LABEL[state.next.kind]} ${formatTimer(state.next.durationMs / 1000)}` : 'Last part'}
            </div>
          )}
          <PhaseStrip phases={store.phases} state={finished ? undefined : state} />
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="tick">
              {finished ? `${formatDuration(workMs(store.phases) / 1000, 'full')} of work` : `${formatTimer(secondsLeft(state.totalRemainingMs))} left`}
            </span>
            <span className="tick">
              {state.roundsDone} of {rounds} done
            </span>
          </div>
        </div>
      </div>
    </Screen>
  )
}
