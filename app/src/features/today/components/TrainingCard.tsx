import { ArrowUpRight, Check, ChevronRight, Play, Timer } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Exercise, MuscleId, Settings } from '@/data/types'
import { MUSCLES } from '@/data/types'
import { describeDuration, durationParts } from '@/domain/dates'
import { programTitle } from '@/domain/program'
import type { MuscleRecovery } from '@/domain/recovery'
import { formatDurationEstimate } from '@/domain/routineDuration'
import { labelSets } from '@/domain/setLabels'
import { useActiveWorkout, useElapsedSec, useNextSet, useWorkoutTotals } from '@/state'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { convertWeight, formatCount, formatDuration, formatNumber, formatPercent, formatTime, formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { Num } from '@/ui/Num'
import { ProgressBar } from '@/ui/ProgressBar'
import { StatusPill } from '@/ui/StatusPill'
import { toast } from '@/ui/toast'
import {
  plannedSets,
  previewExercises,
  targetMuscles,
  weekAdjustment,
  type DurationEstimate,
  type NextSession,
  type RestReason,
  type TodayPlan,
  type TodayWorkout,
} from '../plan'
import { CardHead, CardSkeleton, Meter } from './parts'

/** Exercises listed before the rest are summed up as "+ n more". */
const PREVIEW_ROWS = 4

type Recovery = Record<MuscleId, MuscleRecovery>

export interface TrainingCardProps {
  plan: TodayPlan | undefined
  duration: DurationEstimate | undefined
  recovery: Recovery | undefined
  exercises: ReadonlyMap<string, Exercise>
  settings: Settings
}

/**
 * What to do today: the next workout with Start, one in progress with
 * Resume, the workout already done, a rest day, or the first step when there
 * is no plan yet. Which one is decided by `planToday()`.
 */
export function TrainingCard({ plan, duration, recovery, exercises, settings }: TrainingCardProps) {
  if (!plan) return <CardSkeleton height={332} label="Loading today's training" />
  switch (plan.kind) {
    case 'resume':
      return <Resume exercises={exercises} settings={settings} />
    case 'done':
      return <Done workout={plan.workout} next={plan.next} settings={settings} />
    case 'rest':
      return <Rest reason={plan.reason} next={plan.next} duration={duration} recovery={recovery} exercises={exercises} />
    case 'train':
      return <Train next={plan.next} duration={duration} recovery={recovery} exercises={exercises} />
    case 'empty':
      return <NoPlan />
  }
}

// ── Starting ───────────────────────────────────────────────────────────────

/** Start a workout through the store, then open the logger. Returns the busy flag and the starter. */
function useStart(): [boolean, (start: () => Promise<boolean>) => void] {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const run = (start: () => Promise<boolean>): void => {
    if (busy) return
    setBusy(true)
    start()
      .then((started) => {
        if (started) {
          void navigate('/workout')
        } else {
          toast.error('Could not start the workout', { description: 'The routine may have been removed. Check it in Train.' })
        }
      })
      .catch(() => toast.error('Could not start the workout'))
      .finally(() => setBusy(false))
  }
  return [busy, run]
}

const startNext = (next: NextSession): Promise<boolean> => {
  const store = useActiveWorkout.getState()
  return next.source === 'program' ? store.startProgramSession() : store.startFromRoutine(next.routine.id)
}

const sessionName = (next: NextSession): string => next.program?.dayName || next.routine.name

/** `58 min`, `1 h 35 min`: the estimate without its "about" sign, which each place sets itself. */
function durationText(duration: DurationEstimate | undefined): string | undefined {
  return duration && duration.seconds > 0 ? formatDurationEstimate(duration.seconds).replace(/^≈\s*/, '') : undefined
}

// ── Train ──────────────────────────────────────────────────────────────────

interface SessionProps {
  next: NextSession
  duration: DurationEstimate | undefined
  recovery: Recovery | undefined
  exercises: ReadonlyMap<string, Exercise>
}

function Train({ next, duration, recovery, exercises }: SessionProps) {
  const [busy, start] = useStart()
  const name = sessionName(next)
  const program = next.program
  // A program's lighter week changes the sets the engine will hand out: preview what will be done, not the template.
  const setDelta = program?.setDelta ?? 0
  const preview = previewExercises(next.routine, exercises, setDelta)
  const shown = preview.slice(0, PREVIEW_ROWS)
  const hidden = preview.length - shown.length
  const sets = plannedSets(next.routine, setDelta)
  const minutes = durationText(duration)
  const adjustment = program ? weekAdjustment(program) : ''

  return (
    <Card variant="raised" padding="lg">
      <CardHead
        eyebrow={program ? `${programTitle(program.programName)} · Week ${program.week} of ${program.weeks}` : 'Next in rotation'}
        trailing={
          program?.deload ? (
            <StatusPill tone="cyan" size="sm">
              Deload
            </StatusPill>
          ) : undefined
        }
      />

      <div className="mt-1.5 flex items-end justify-between gap-3">
        <h2 className="heading min-w-0 truncate text-2xl leading-8">{name}</h2>
        {minutes ? (
          // `unit`, not a caps annotation: minutes keep their case.
          <span className="unit mb-1.5 flex shrink-0 items-center gap-1">
            <Timer aria-hidden className="size-3.5" />
            <span className="sr-only">About </span>
            <span aria-hidden>≈ </span>
            {minutes}
            <span className="sr-only">{duration?.basis === 'history' ? ', going by your recent workouts' : ', going by the planned sets and rests'}</span>
          </span>
        ) : null}
      </div>
      {adjustment ? <p className="mt-0.5 text-xs text-fg-2">This week: {adjustment}.</p> : null}

      <ol className="mt-2.5 border-t border-line pt-2" aria-label={`${formatCount(preview.length, 'exercise')}, ${formatCount(sets, 'set')}`}>
        {shown.map((row, i) => (
          <li key={row.id} className="flex items-baseline gap-3 py-1">
            <span aria-hidden className="tick w-3.5 shrink-0 text-right">
              {i + 1}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm text-fg">{row.name}</span>
            <span className="unit shrink-0">
              {row.sets}
              {row.target ? ` × ${row.target}` : row.sets === 1 ? ' set' : ' sets'}
            </span>
          </li>
        ))}
        <li className="flex items-baseline gap-3 py-1">
          <span aria-hidden className="tick w-3.5 shrink-0 text-right">
            {hidden > 0 ? '+' : ''}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm text-fg-2">{hidden > 0 ? `${hidden} more` : ''}</span>
          <span className="unit shrink-0">{formatCount(sets, 'set')} in all</span>
        </li>
      </ol>

      <TargetFreshness next={next} recovery={recovery} exercises={exercises} />

      <div className="mt-4 flex items-center gap-2.5">
        <Button
          variant="primary"
          size="lg"
          block
          loading={busy}
          leading={<Play aria-hidden className="size-5 fill-current" />}
          onClick={() => start(() => startNext(next))}
          className="min-w-0 flex-1"
        >
          Start {name}
        </Button>
        <IconButton asChild variant="soft" size="lg" label={`Open ${next.routine.name}`}>
          <Link to={`/train/routine/${next.routine.id}`}>
            <ArrowUpRight />
          </Link>
        </IconButton>
      </div>
    </Card>
  )
}

/** The muscles the session leans on, each against how recovered it is right now. */
function TargetFreshness({ next, recovery, exercises }: Pick<SessionProps, 'next' | 'recovery' | 'exercises'>) {
  const targets = targetMuscles(next.routine, exercises, 3)
  if (!recovery || targets.length === 0) return null
  return (
    <div className="mt-2.5 border-t border-line pt-3">
      <div className="tick">Muscles · freshness</div>
      <ul className="mt-2 grid gap-3" style={{ gridTemplateColumns: `repeat(${targets.length}, minmax(0, 1fr))` }}>
        {targets.map(({ muscle }) => {
          const freshness = recovery[muscle].freshness
          return (
            <li key={muscle} className="min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-xs text-fg-2">{MUSCLES[muscle].name}</span>
                <span className="shrink-0 font-mono text-label font-medium text-fg">{formatPercent(freshness * 100)}</span>
              </div>
              <Meter value={freshness} tone="cyan" className="mt-1.5" />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ── Rest ───────────────────────────────────────────────────────────────────

const lower = (muscle: MuscleId): string => MUSCLES[muscle].name.toLowerCase()

function restCopy(reason: RestReason): { tag: string; title: string; body: string } {
  switch (reason.kind) {
    case 'goal_met':
      return {
        tag: 'Goal met',
        title: 'Rest day',
        body: `The week's goal is met: ${reason.sessions} of ${reason.target} training ${reason.target === 1 ? 'day' : 'days'}. Recovery is where the work turns into progress.`,
      }
    case 'low_readiness':
      return {
        tag: 'Low readiness',
        title: 'Rest, or keep it light',
        body: `Readiness is low today at ${reason.score}. A hard workout now costs more than it gives; the plan can wait a day.`,
      }
    case 'not_recovered': {
      const muscles = reason.muscles.map(lower)
      const names = muscles.length === 2 ? `${muscles[0]} and ${muscles[1]}` : (muscles[0] ?? 'the target muscles')
      const hours = Math.max(1, Math.round(reason.hoursToFresh))
      return {
        tag: 'Recovering',
        title: 'Rest day',
        body: `The next workout leans on ${names}, which are about ${formatPercent(reason.freshness * 100)} fresh. Give them roughly ${hours} more ${hours === 1 ? 'hour' : 'hours'}.`,
      }
    }
  }
}

function Rest({ reason, next, duration, recovery, exercises }: SessionProps & { reason: RestReason }) {
  const [busy, start] = useStart()
  const copy = restCopy(reason)
  const name = sessionName(next)
  const minutes = durationText(duration)
  const targets = targetMuscles(next.routine, exercises, 4)
  const waitHours = recovery && targets.length > 0 ? Math.max(...targets.map((t) => recovery[t.muscle].hoursToFresh)) : 0
  const readyLine = waitHours > 0.5 ? `fresh in ${formatNumber(Math.max(1, Math.round(waitHours)))} h` : 'muscles fresh'

  return (
    <Card variant="raised" padding="lg">
      <CardHead
        eyebrow="Today"
        trailing={
          <StatusPill tone="neutral" size="sm">
            {copy.tag}
          </StatusPill>
        }
      />
      <h2 className="heading mt-1.5 text-2xl leading-8">{copy.title}</h2>
      <p className="mt-1 text-pretty text-sm text-fg-2">{copy.body}</p>

      <Link
        to={`/train/routine/${next.routine.id}`}
        onClick={() => haptics.tap()}
        className="press hl mt-4 flex min-h-14 items-center gap-3 rounded-md border border-line bg-surface-3 px-4 py-2.5 active:bg-surface-4"
      >
        <span className="min-w-0 flex-1">
          <span className="tick block">Next up</span>
          <span className="mt-0.5 block truncate text-base font-medium text-fg">{name}</span>
          <span className="mt-0.5 block truncate text-sm text-fg-2">
            {[formatCount(next.routine.exercises.length, 'exercise'), minutes ? `≈ ${minutes}` : undefined, readyLine].filter(Boolean).join(' · ')}
          </span>
        </span>
        <ChevronRight aria-hidden className="-mr-1 size-[18px] shrink-0 text-fg-3" />
      </Link>

      <Button block loading={busy} className="mt-3" onClick={() => start(() => startNext(next))}>
        Start {name} anyway
      </Button>
    </Card>
  )
}

// ── Done ───────────────────────────────────────────────────────────────────

function Done({ workout, next, settings }: { workout: TodayWorkout; next: NextSession | undefined; settings: Settings }) {
  const unit = settings.units.weight
  const records = workout.totals.prs
  return (
    <Card variant="raised" padding="lg">
      <CardHead
        eyebrow={`Today · finished ${formatTime(workout.endedAt, settings.timeFormat === '12h')}`}
        trailing={
          <StatusPill tone="mint" size="sm" icon={<Check aria-hidden strokeWidth={3} />}>
            Done
          </StatusPill>
        }
      />
      <h2 className="heading mt-1.5 truncate text-2xl leading-8">{workout.name}</h2>

      <dl className="mt-3 flex justify-between gap-x-4 border-t border-line pt-3">
        <DoneStat label="Time" parts={durationParts(workout.durationSec)} />
        <DoneStat label="Sets" parts={[{ value: workout.totals.sets }]} />
        <DoneStat label="Volume" parts={[{ value: convertWeight(workout.totals.volumeKg, unit), unit }]} />
      </dl>

      <p className="mt-3 text-sm text-fg-2">
        {records > 0 ? `${formatCount(records, 'record')} set. ` : ''}
        {next ? `Next up: ${sessionName(next)}.` : 'Nothing else is planned.'}
      </p>

      <Button asChild block className="mt-4">
        <Link to={`/history/${workout.id}`}>View workout</Link>
      </Button>
    </Card>
  )
}

/** One number of the finished workout. Time comes as hours and minutes: each number with its unit. */
function DoneStat({ label, parts }: { label: string; parts: readonly { value: number; unit?: string }[] }) {
  return (
    <div className="min-w-0">
      <dt className="tick">{label}</dt>
      <dd className="mt-1 flex items-baseline gap-1.5 whitespace-nowrap">
        {parts.map((part, i) => (
          <span key={i} className="flex items-baseline gap-1">
            <span className="display text-2xl leading-none text-fg">{formatNumber(part.value)}</span>
            {part.unit ? <span className="unit">{part.unit}</span> : null}
          </span>
        ))}
      </dd>
    </div>
  )
}

// ── Resume ─────────────────────────────────────────────────────────────────

/** Ticks once a second, so it is its own component and the card around it stays still. */
function Elapsed() {
  const elapsed = useElapsedSec()
  return (
    <span className="display text-3xl leading-none text-fg tabular-nums" aria-label={`Elapsed ${describeDuration(elapsed)}`}>
      {formatDuration(elapsed, 'clock')}
    </span>
  )
}

function Resume({ exercises, settings }: { exercises: ReadonlyMap<string, Exercise>; settings: Settings }) {
  const navigate = useNavigate()
  const name = useActiveWorkout((s) => s.workout?.name)
  const startedAt = useActiveWorkout((s) => s.workout?.startedAt)
  const nextSet = useNextSet()
  const nextExerciseId = useActiveWorkout((s) => (nextSet ? s.workout?.exercises[nextSet.exerciseIndex]?.exerciseId : undefined))
  // Named as the logger names it: "Set 3" counts working sets, warm-ups count on their own.
  const nextSetName = useActiveWorkout((s) => {
    const sets = nextSet ? s.workout?.exercises[nextSet.exerciseIndex]?.sets : undefined
    return sets ? labelSets(sets)[nextSet?.setIndex ?? 0]?.name : undefined
  })
  const totals = useWorkoutTotals()
  const unit = settings.units.weight
  const nextName = nextExerciseId ? (exercises.get(nextExerciseId)?.name ?? 'Unknown exercise') : undefined

  const resume = (): void => {
    useActiveWorkout.getState().resume()
    void navigate('/workout')
  }

  return (
    <Card variant="raised" padding="lg">
      <CardHead
        eyebrow={startedAt ? `In progress · started ${formatTime(startedAt, settings.timeFormat === '12h')}` : 'In progress'}
        trailing={
          // Off-white: the lime of this card is the button that resumes the workout.
          <StatusPill size="sm">Live</StatusPill>
        }
      />
      <div className="mt-1.5 flex items-end justify-between gap-3">
        <h2 className="heading min-w-0 truncate text-2xl leading-8">{name || 'Workout'}</h2>
        <span className="mb-0.5 shrink-0">
          <Elapsed />
        </span>
      </div>

      <div className="mt-3 border-t border-line pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-fg">
            <Num value={totals.sets} className="font-semibold" />
            {totals.plannedSets > 0 ? ` of ${formatNumber(totals.plannedSets)}` : ''} {totals.sets === 1 && totals.plannedSets === 0 ? 'set' : 'sets'} done
          </span>
          <span className="unit">{formatWeight(totals.volumeKg, unit, { maxDecimals: 0 })}</span>
        </div>
        <ProgressBar
          value={totals.plannedSets > 0 ? totals.sets : 0}
          max={Math.max(1, totals.plannedSets)}
          tone="neutral"
          size="xs"
          ariaLabel="Sets done"
          className="mt-2.5"
        />
        <p className="mt-2.5 truncate text-sm text-fg-2">
          {nextSet && nextName ? `Next: ${nextName} · ${nextSetName ?? `Set ${nextSet.setIndex + 1}`}` : totals.plannedSets > 0 ? 'Every planned set is done.' : 'No exercises added yet.'}
        </p>
      </div>

      <Button variant="primary" size="lg" block leading={<Play aria-hidden className="size-5 fill-current" />} onClick={resume} className="mt-4">
        Resume workout
      </Button>
    </Card>
  )
}

// ── No plan ────────────────────────────────────────────────────────────────

function NoPlan() {
  const [busy, start] = useStart()
  return (
    <Card variant="raised" padding="lg">
      <CardHead eyebrow="Today" />
      <h2 className="heading mt-1.5 text-2xl leading-8">No plan yet</h2>
      <p className="mt-1 text-pretty text-sm text-fg-2">
        Pick a program or build a routine and the next workout waits here, with its exercises and how long it takes. Or log
        one as it comes.
      </p>
      <Button
        variant="primary"
        size="lg"
        block
        loading={busy}
        leading={<Play aria-hidden className="size-5 fill-current" />}
        onClick={() => start(() => useActiveWorkout.getState().startEmpty())}
        className="mt-4"
      >
        Start empty workout
      </Button>
      <Button asChild block className="mt-2.5">
        <Link to="/train">Choose a program</Link>
      </Button>
    </Card>
  )
}
