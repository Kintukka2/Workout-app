import { ArrowUpRight, Play, Plus } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { ProgramSession } from '@/data/repos'
import type { Routine, Workout } from '@/data/types'
import { programProgress, programTitle } from '@/domain/program'
import { formatDurationEstimate, routineSessionDurations } from '@/domain/routineDuration'
import { MuscleFigure } from '@/features/exercises/ExercisePicker'
import { useActiveWorkout, useElapsedSec, useIsWorkoutActive, useWorkoutTotals } from '@/state'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { formatCount, formatTimer } from '@/ui/format'
import { IconButton } from '@/ui/IconButton'
import { ProgressBar } from '@/ui/ProgressBar'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { StatusPill } from '@/ui/StatusPill'
import { lastDoneText } from './lastDone'
import { suggestNextRoutine } from './nextUp'
import { weekNote } from './programs'
import { useRoutineFacts } from './useRoutineFacts'
import type { WorkoutStarter } from './useWorkoutStarter'

export interface NextUpCardProps {
  /** Routines in display order; `undefined` while loading. */
  routines: Routine[] | undefined
  /** Recent finished workouts, for the rotation and for typical lengths; `undefined` while loading. */
  workouts: Workout[] | undefined
  /** The running program's next session: `null` when no program is running, `undefined` while loading. */
  session: ProgramSession | null | undefined
  starter: WorkoutStarter
  /**
   * One line instead of the card: what is next and its start button. For the
   * tabs whose subject is a library to browse, where the card would push the
   * list off the screen.
   */
  compact?: boolean
}

/**
 * The lead card of the Train tab and its one lime action. It shows, in order
 * of precedence: the workout in progress, the next day of the running
 * program, the routine whose turn it is, or a quick start when there are no
 * routines yet.
 */
export function NextUpCard({ routines, workouts, session, starter, compact = false }: NextUpCardProps) {
  const active = useIsWorkoutActive()
  const rotation = useMemo(
    () => (routines && workouts ? suggestNextRoutine(routines, workouts) : undefined),
    [routines, workouts],
  )
  const nextRoutine = session?.routine ?? rotation?.routine
  const past = useMemo(
    () => (workouts && nextRoutine ? routineSessionDurations(workouts, nextRoutine.id) : undefined),
    [workouts, nextRoutine],
  )

  if (active) return <InProgress starter={starter} compact={compact} />

  if (routines === undefined || workouts === undefined || session === undefined) {
    if (compact) {
      return (
        <SkeletonGroup label="Loading the next workout">
          <Skeleton className="h-14 rounded-full" />
        </SkeletonGroup>
      )
    }
    return (
      <Card variant="hero" padding="lg">
        <SkeletonGroup label="Loading the next workout">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-4 h-9 w-44" />
          <Skeleton className="mt-3 h-3.5 w-56" />
          <Skeleton className="mt-6 h-12 w-full rounded-full" />
        </SkeletonGroup>
      </Card>
    )
  }

  if (session?.routine) {
    const name = session.day.name || session.routine.name
    const start = () => void starter.startProgramSession(name)
    if (compact) {
      return <CompactBar eyebrow="Next up" title={name} action="Start" actionLabel={`Start ${name}`} loading={starter.starting === 'program'} disabled={session.routine.exercises.length === 0} onAction={start} />
    }
    const progress = programProgress(session.program, session.active)
    const light = session.week.deload || (session.week.intensity ?? 1) < 1
    return (
      <RoutineHero
        routine={session.routine}
        name={name}
        past={past}
        pill={
          <StatusPill dot={false}>
            Week {progress.week} · Day {session.dayIndex + 1}
          </StatusPill>
        }
        note={light ? `Lighter week. ${weekNote({ intensity: session.week.intensity ?? 1, setDelta: session.week.setDelta ?? 0 }) ?? ''}.` : undefined}
        footer={
          <ProgressBar
            size="xs"
            value={progress.done}
            max={Math.max(1, progress.total)}
            label={programTitle(session.program.name)}
            valueLabel={`${progress.done} / ${progress.total}`}
            className="mt-5"
          />
        }
        starting={starter.starting === 'program'}
        onStart={start}
      />
    )
  }

  if (rotation) {
    const { routine, reason, after } = rotation
    const start = () => void starter.startRoutine(routine.id, routine.name)
    if (compact) {
      return <CompactBar eyebrow="Next up" title={routine.name} action="Start" actionLabel={`Start ${routine.name}`} loading={starter.starting === routine.id} disabled={routine.exercises.length === 0} onAction={start} />
    }
    return (
      <RoutineHero
        routine={routine}
        name={routine.name}
        past={past}
        pill={
          <span className="tick truncate">
            {reason === 'first' || !routine.lastPerformedAt
              ? 'Not done yet'
              : reason === 'longest_wait' || !after || after.id === routine.id
                ? lastDone(routine.lastPerformedAt)
                : `After ${after.name}`}
          </span>
        }
        starting={starter.starting === routine.id}
        onStart={start}
      />
    )
  }

  if (compact) {
    return <CompactBar eyebrow="Quick start" title="Empty workout" action="Start" actionLabel="Start empty workout" loading={starter.starting === 'empty'} onAction={() => void starter.startEmpty()} />
  }

  return (
    <Card variant="hero" padding="lg">
      <div className="eyebrow">Quick start</div>
      <h2 className="heading mt-3 text-3xl">Empty workout</h2>
      <p className="mt-2 max-w-[34ch] text-sm text-pretty text-fg-2">
        Start logging now and add exercises as you go. It can be saved as a routine afterwards.
      </p>
      <Button
        variant="primary"
        block
        className="mt-5"
        leading={<Plus className="size-5" />}
        loading={starter.starting === 'empty'}
        onClick={() => void starter.startEmpty()}
      >
        Start empty workout
      </Button>
    </Card>
  )
}

/** When the routine was last done, as the cards write it: `Last 5 d ago`, `Last 28 Nov`, `Just done`. */
function lastDone(at: number): string {
  const when = lastDoneText(at)
  return when === 'Now' ? 'Just done' : `Last ${when}`
}

interface CompactBarProps {
  /** What the line is: `Next up`, `In progress`. */
  eyebrow: string
  /** The workout it is about. */
  title: string
  /** Label of the button. */
  action: string
  /** Its accessible name, which says what it starts. */
  actionLabel: string
  loading?: boolean
  disabled?: boolean
  onAction: () => void
}

/** The lead card folded down to one line: the same lime action, a fifth of the height. */
function CompactBar({ eyebrow, title, action, actionLabel, loading, disabled, onAction }: CompactBarProps) {
  return (
    <Card variant="hero" padding="none" data-next-up="compact" className="flex h-14 items-center gap-3 pr-2.5 pl-5">
      <span className="eyebrow shrink-0">{eyebrow}</span>
      <h2 className="heading min-w-0 flex-1 truncate text-lg leading-6">{title}</h2>
      <Button
        variant="primary"
        size="sm"
        aria-label={actionLabel}
        leading={<Play className="size-3.5 fill-current" />}
        loading={loading}
        disabled={disabled}
        onClick={onAction}
      >
        {action}
      </Button>
    </Card>
  )
}

interface RoutineHeroProps {
  routine: Routine
  name: string
  /** How long its recent sessions took, newest first. */
  past: readonly number[] | undefined
  /** End of the eyebrow line: where this sits in the program or the rotation. */
  pill: ReactNode
  note?: string | undefined
  footer?: ReactNode
  starting: boolean
  onStart: () => void
}

function RoutineHero({ routine, name, past, pill, note, footer, starting, onStart }: RoutineHeroProps) {
  const facts = useRoutineFacts(routine, past)
  return (
    <Card variant="hero" padding="lg" data-next-up="card">
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow shrink-0">Next up</span>
        {pill}
      </div>
      <div className="mt-3 flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="heading line-clamp-2 text-3xl leading-[1.04] text-balance">{name}</h2>
          {facts ? (
            <p className="mt-2 text-sm text-fg-2">
              {formatCount(facts.exercises, 'exercise')} · {formatCount(facts.sets.working, 'set')}
              {facts.sets.working > 0 ? <> · {formatDurationEstimate(facts.duration.seconds)}</> : null}
            </p>
          ) : null}
          {facts && facts.groups.length > 0 ? (
            <p className="tick mt-1.5 truncate">
              {facts.groups
                .slice(0, 3)
                .map((load) => load.group)
                .join(' · ')}
            </p>
          ) : null}
          {note ? <p className="mt-2 text-xs text-fg-2">{note}</p> : null}
        </div>
        <MuscleFigure levels={facts?.levels} height={92} tone="accent" />
      </div>
      {footer}
      <div className="mt-5 flex items-center gap-3">
        <Button
          variant="primary"
          className="min-w-0 flex-1"
          leading={<Play className="size-[18px] fill-current" />}
          loading={starting}
          disabled={routine.exercises.length === 0}
          onClick={onStart}
        >
          Start {name}
        </Button>
        <IconButton asChild label={`Open ${routine.name}`} variant="soft" size="lg" className="size-12">
          <Link to={`/train/routine/${routine.id}`}>
            <ArrowUpRight />
          </Link>
        </IconButton>
      </div>
    </Card>
  )
}

function InProgress({ starter, compact }: { starter: WorkoutStarter; compact: boolean }) {
  const name = useActiveWorkout((state) => state.workout?.name ?? 'Workout')
  const elapsed = useElapsedSec()
  const totals = useWorkoutTotals()
  if (compact) {
    return <CompactBar eyebrow="In progress" title={name} action="Resume" actionLabel="Resume workout" onAction={starter.resume} />
  }
  return (
    <Card variant="hero" padding="lg" data-next-up="card">
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow">In progress</span>
        <StatusPill tone="accent">{formatTimer(elapsed)}</StatusPill>
      </div>
      <h2 className="heading mt-3 line-clamp-2 text-3xl leading-[1.04] text-balance">{name}</h2>
      <p className="mt-2 text-sm text-fg-2">
        {totals.sets} of {totals.plannedSets} sets done · {formatCount(totals.exercises, 'exercise')}
      </p>
      <Button variant="primary" block className="mt-5" leading={<Play className="size-[18px] fill-current" />} onClick={starter.resume}>
        Resume workout
      </Button>
    </Card>
  )
}
