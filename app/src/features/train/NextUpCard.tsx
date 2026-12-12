import { ArrowUpRight, Play, Plus } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { ProgramSession } from '@/data/repos'
import type { Routine, Workout } from '@/data/types'
import { programProgress } from '@/domain/program'
import { MuscleFigure } from '@/features/exercises/ExercisePicker'
import { useActiveWorkout, useElapsedSec, useIsWorkoutActive, useWorkoutTotals } from '@/state'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { formatCount, formatDuration, formatRelativeTime, formatTimer } from '@/ui/format'
import { IconButton } from '@/ui/IconButton'
import { ProgressBar } from '@/ui/ProgressBar'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { StatusPill } from '@/ui/StatusPill'
import { suggestNextRoutine } from './nextUp'
import { weekNote } from './programs'
import { typicalDurationSec } from './routineMath'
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
}

/**
 * The lead card of the Train tab and its one lime action. It shows, in order
 * of precedence: the workout in progress, the next day of the running
 * program, the routine whose turn it is, or a quick start when there are no
 * routines yet.
 */
export function NextUpCard({ routines, workouts, session, starter }: NextUpCardProps) {
  const active = useIsWorkoutActive()
  const rotation = useMemo(
    () => (routines && workouts ? suggestNextRoutine(routines, workouts) : undefined),
    [routines, workouts],
  )

  if (active) return <InProgress starter={starter} />

  if (routines === undefined || workouts === undefined || session === undefined) {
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
    const progress = programProgress(session.program, session.active)
    const light = session.week.deload || (session.week.intensity ?? 1) < 1
    return (
      <RoutineHero
        routine={session.routine}
        name={session.day.name || session.routine.name}
        typicalSec={typicalDurationSec(workouts, session.routine.id)}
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
            label={session.program.name}
            valueLabel={`${progress.done} / ${progress.total}`}
            className="mt-5"
          />
        }
        starting={starter.starting === 'program'}
        onStart={(name) => void starter.startProgramSession(name)}
      />
    )
  }

  if (rotation) {
    const { routine, reason, after } = rotation
    return (
      <RoutineHero
        routine={routine}
        name={routine.name}
        typicalSec={typicalDurationSec(workouts, routine.id)}
        pill={
          <span className="tick truncate">
            {reason === 'first' || !routine.lastPerformedAt
              ? 'Not done yet'
              : reason === 'longest_wait' || !after || after.id === routine.id
                ? `Last ${formatRelativeTime(routine.lastPerformedAt)}`
                : `After ${after.name}`}
          </span>
        }
        starting={starter.starting === routine.id}
        onStart={(name) => void starter.startRoutine(routine.id, name)}
      />
    )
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

interface RoutineHeroProps {
  routine: Routine
  name: string
  typicalSec: number | undefined
  /** End of the eyebrow line: where this sits in the program or the rotation. */
  pill: ReactNode
  note?: string | undefined
  footer?: ReactNode
  starting: boolean
  onStart: (name: string) => void
}

function RoutineHero({ routine, name, typicalSec, pill, note, footer, starting, onStart }: RoutineHeroProps) {
  const facts = useRoutineFacts(routine, typicalSec)
  return (
    <Card variant="hero" padding="lg">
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
              {facts.sets.working > 0 ? <> · {formatDuration(facts.durationSec)}</> : null}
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
          onClick={() => onStart(name)}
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

function InProgress({ starter }: { starter: WorkoutStarter }) {
  const name = useActiveWorkout((state) => state.workout?.name ?? 'Workout')
  const elapsed = useElapsedSec()
  const totals = useWorkoutTotals()
  return (
    <Card variant="hero" padding="lg">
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
