import { ClipboardList, Copy, Ellipsis, FolderInput, Pencil, Play, Plus, Trash2, Trophy } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useFolders, useNextProgramSession, useRoutine, useSettings, useWorkouts } from '@/data/hooks'
import { useExercise } from '@/data/library'
import type { Routine, RoutineExercise, Workout } from '@/data/types'
import { MUSCLES } from '@/data/types'
import { durationEstimateParts, routineSessionDurations } from '@/domain/routineDuration'
import { ExerciseThumb } from '@/features/exercises/ExercisePicker'
import { BodyMap } from '@/ui/body'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Sparkline } from '@/ui/charts'
import { cn } from '@/ui/cn'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount, formatDate, formatDuration, formatNumber, formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { List, ListRow } from '@/ui/ListRow'
import { Screen } from '@/ui/Screen'
import { SectionHeader } from '@/ui/SectionHeader'
import { Skeleton, SkeletonGroup, SkeletonRow } from '@/ui/Skeleton'
import { StatusPill } from '@/ui/StatusPill'
import { ActionSheet, type SheetAction } from './ActionSheet'
import { lastDoneParts } from './lastDone'
import { weekNote } from './programs'
import { ACTION_LABELS, isStepUp } from './progressionText'
import { deleteRoutine, duplicateRoutine } from './routineActions'
import { entryPlanText, muscleLoads } from './routineMath'
import { MoveSheet } from './RoutineSheets'
import { supersetLetters } from './supersets'
import { useEntrySuggestion, useTargetFormatters, type WeekModifiers } from './useEntrySuggestion'
import { useRoutineFacts } from './useRoutineFacts'
import { useWorkoutStarter } from './useWorkoutStarter'

/** `/train/routine/:id`: what a routine holds, what it trains and how its last workouts went. */
export function Component() {
  const { id } = useParams()
  const routine = useRoutine(id)

  if (routine === undefined) {
    return (
      <Screen title="Routine" back="/train">
        <SkeletonGroup label="Loading the routine" className="flex flex-col gap-4">
          <Skeleton className="h-[76px] rounded-lg" />
          <Skeleton className="h-[260px] rounded-lg" />
          <div className="rounded-lg border border-line">
            {[0, 1, 2, 3].map((index) => (
              <SkeletonRow key={index} />
            ))}
          </div>
        </SkeletonGroup>
      </Screen>
    )
  }

  if (routine === null) {
    return (
      <Screen title="Routine" back="/train">
        <EmptyState
          size="page"
          icon={<ClipboardList />}
          title="This routine is not here"
          body="It may have been deleted."
          action={
            <Button asChild>
              <Link to="/train?tab=routines">See routines</Link>
            </Button>
          }
        />
      </Screen>
    )
  }

  return <RoutineDetail routine={routine} />
}

function RoutineDetail({ routine }: { routine: Routine }) {
  const navigate = useNavigate()
  const folders = useFolders()
  const sessions = useWorkouts({ routineId: routine.id, limit: 12 })
  const next = useNextProgramSession()
  const starter = useWorkoutStarter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [moving, setMoving] = useState(false)

  const past = useMemo(() => (sessions ? routineSessionDurations(sessions, routine.id) : undefined), [sessions, routine.id])
  const facts = useRoutineFacts(routine, past)
  const folder = folders?.find((item) => item.id === routine.folderId)

  // When this routine is the running program's next day, it starts as that day,
  // with the week's changes, and the preview shows the same.
  const programDay = next && next.routine?.id === routine.id ? next : undefined
  const modifiers = useMemo<WeekModifiers | undefined>(() => {
    if (!programDay) return undefined
    const out: WeekModifiers = {}
    if (programDay.week.intensity !== undefined) out.intensity = programDay.week.intensity
    if (programDay.week.setDelta !== undefined) out.setDelta = programDay.week.setDelta
    return out
  }, [programDay])
  const lighter = programDay ? weekNote({ intensity: programDay.week.intensity ?? 1, setDelta: programDay.week.setDelta ?? 0 }) : undefined

  const letters = useMemo(() => supersetLetters(routine.exercises), [routine.exercises])
  const loads = facts ? muscleLoads(facts.muscleSets) : []
  const empty = routine.exercises.length === 0

  const start = () => {
    if (programDay) void starter.startProgramSession(programDay.day.name || routine.name)
    else void starter.startRoutine(routine.id, routine.name)
  }

  const actions: SheetAction[] = [
    { key: 'edit', label: 'Edit', icon: <Pencil />, onSelect: () => void navigate(`/train/routine/${routine.id}/edit`) },
    {
      key: 'duplicate',
      label: 'Duplicate',
      icon: <Copy />,
      onSelect: () =>
        void duplicateRoutine(routine).then((copy) => {
          if (copy) void navigate(`/train/routine/${copy.id}`, { replace: true })
        }),
    },
    { key: 'move', label: 'Move to folder', icon: <FolderInput />, onSelect: () => setMoving(true) },
    {
      key: 'delete',
      label: 'Delete',
      icon: <Trash2 />,
      danger: true,
      onSelect: () =>
        void deleteRoutine(routine).then((deleted) => {
          if (deleted) void navigate('/train', { replace: true })
        }),
    },
  ]

  return (
    <Screen
      title={routine.name}
      eyebrow={folder?.name ?? 'Routine'}
      back="/train"
      actions={
        <>
          <IconButton asChild label="Edit routine">
            <Link to={`/train/routine/${routine.id}/edit`}>
              <Pencil />
            </Link>
          </IconButton>
          <IconButton label="More actions" onClick={() => setMenuOpen(true)}>
            <Ellipsis />
          </IconButton>
        </>
      }
      footer={
        <Button
          variant="primary"
          block
          leading={<Play className="size-[18px] fill-current" />}
          loading={starter.starting !== null}
          disabled={empty}
          onClick={start}
        >
          {programDay ? `Start week ${programDay.weekIndex + 1}, day ${programDay.dayIndex + 1}` : 'Start workout'}
        </Button>
      }
    >
      <div className="stagger flex flex-col gap-4 pb-2">
        <Card padding="none" className="@container">
          {/*
            Four tiles, and no value in them is ever cut. They share the row equally while they fit; a tile
            that needs more than its quarter takes it from the others; and when the four cannot stand side
            by side (a narrow phone, or the rare routine that is long in every way) the second pair moves
            under the first. Each pair is drawn with a hairline above and before it, and the whole is
            shifted a pixel up and left: the lines at the card's own edge fall outside it, so only the ones
            between tiles show, however the pairs are laid out.
          */}
          <div className="-mt-px -ml-px flex w-[calc(100%+1px)] flex-wrap" data-routine-facts>
            <dl className={PAIR}>
              <Fact label="Exercises" value={formatNumber(routine.exercises.length)} />
              <Fact label="Sets" value={formatNumber(facts?.sets.working ?? 0)} />
            </dl>
            <dl className={PAIR}>
              <Fact
                label={facts?.duration.basis === 'history' ? 'Usually' : 'Time'}
                value={facts && facts.sets.working > 0 ? <Estimate seconds={facts.duration.seconds} /> : '–'}
              />
              <Fact label="Last" value={<Parts {...lastDoneParts(routine.lastPerformedAt)} />} />
            </dl>
          </div>
        </Card>

        {routine.note ? <p className="px-1 text-sm text-pretty text-fg-2">{routine.note}</p> : null}

        {programDay && lighter ? (
          <div className="flex items-start gap-3 rounded-md border border-line bg-surface-1 px-4 py-3">
            <StatusPill dot={false} className="mt-px">
              {programDay.week.deload ? 'Deload' : (programDay.week.name ?? `Week ${programDay.weekIndex + 1}`)}
            </StatusPill>
            <p className="min-w-0 text-sm text-fg-2">{lighter} this week. The targets below already include it.</p>
          </div>
        ) : null}

        {empty ? (
          <Card>
            <EmptyState
              icon={<ClipboardList />}
              title="No exercises yet"
              body="Add exercises with their sets and rep targets, then start it from here."
              action={
                <Button asChild leading={<Plus className="size-4" />}>
                  <Link to={`/train/routine/${routine.id}/edit`}>Add exercises</Link>
                </Button>
              }
            />
          </Card>
        ) : (
          <>
            <Card>
              <div className="flex items-center justify-between gap-3">
                <span className="eyebrow">Muscles</span>
                <span className="tick">Sets</span>
              </div>
              <div className="mt-3 flex items-center gap-4">
                <BodyMap
                  label={`Muscles trained by ${routine.name}`}
                  intensity={facts?.levels ?? {}}
                  viewLabels={false}
                  height={176}
                  formatValue={(_, id) => formatCount(facts?.muscleSets[id] ?? 0, 'set')}
                  className="shrink-0"
                />
                <ol className="flex min-w-0 flex-1 flex-col gap-2.5">
                  {loads.slice(0, 6).map((load) => {
                    const share = (loads[0]?.sets ?? 0) > 0 ? load.sets / (loads[0]?.sets ?? 1) : 0
                    return (
                      <li key={load.muscle}>
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm text-fg">{MUSCLES[load.muscle].name}</span>
                          <span className="font-mono text-label text-fg-2">{formatNumber(load.sets, { maxDecimals: 1 })}</span>
                        </span>
                        <span className="mt-1 block h-0.5 overflow-hidden rounded-full bg-white/8">
                          <span className="block h-full origin-left animate-grow-x rounded-full bg-fg-2" style={{ width: `${Math.max(4, share * 100)}%` }} />
                        </span>
                      </li>
                    )
                  })}
                </ol>
              </div>
            </Card>

            <section>
              <SectionHeader eyebrow="Exercises" trailing={<span className="tick">Next workout</span>} />
              <List inset="leading">
                {routine.exercises.map((entry) => (
                  <ExerciseTargetRow key={entry.id} entry={entry} letter={letters.get(entry.id)} modifiers={modifiers} />
                ))}
              </List>
            </section>
          </>
        )}

        <RecentWorkouts sessions={sessions} />
      </div>

      <ActionSheet open={menuOpen} onOpenChange={setMenuOpen} title={routine.name} actions={actions} />
      <MoveSheet open={moving} onOpenChange={setMoving} routine={routine} folders={folders ?? []} />
    </Screen>
  )
}

/**
 * Two tiles of the header. On a card too narrow for four in a row the pair always takes a row of its
 * own, so every routine reads the same there; on a wider one it shares the row unless it cannot.
 */
const PAIR = 'flex min-w-max flex-[1_1_0] border-t border-l border-line @max-[339px]:basis-full'

/** One tile of the header: a value over its label. It is never narrower than what it says. */
function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div
      className="flex min-w-max flex-[1_1_0] flex-col-reverse px-3 py-3.5 whitespace-nowrap not-first:border-l not-first:border-line first:pl-4 last:pr-4"
      data-fact={label}
    >
      <dt className="tick mt-1.5">{label}</dt>
      <dd className="display text-2xl leading-none text-fg">{value}</dd>
    </div>
  )
}

/** A value in display type with what follows it set small: `5` `d ago`, `28` `Nov`. */
function Parts({ value, unit }: { value: string; unit?: string }) {
  return (
    <>
      {value}
      {unit ? <span className="unit ml-1">{unit}</span> : null}
    </>
  )
}

/** An estimated length in display type, its units set small beside the numbers: `≈ 58 min`, `≈ 1 h 35 min`. */
function Estimate({ seconds }: { seconds: number }) {
  const { hours, minutes } = durationEstimateParts(seconds)
  return (
    <span data-estimate>
      ≈ <Parts value={String(hours > 0 ? hours : minutes)} unit={hours > 0 ? 'h' : 'min'} />
      {hours > 0 && minutes > 0 ? (
        <>
          {' '}
          <Parts value={String(minutes)} unit="min" />
        </>
      ) : null}
    </span>
  )
}

interface ExerciseTargetRowProps {
  entry: RoutineExercise
  /** Letter of the superset the entry belongs to. */
  letter: string | undefined
  modifiers: WeekModifiers | undefined
}

/** One exercise of the routine: what is planned, and what the engine will ask for next time. */
function ExerciseTargetRow({ entry, letter, modifiers }: ExerciseTargetRowProps) {
  const exercise = useExercise(entry.exerciseId)
  const settings = useSettings()
  const fmt = useTargetFormatters()
  const result = useEntrySuggestion(entry, modifiers)
  const tracking = exercise?.tracking ?? 'weight_reps'

  const rest = entry.restSec ?? settings.restTimer.defaultSec
  const plan = entryPlanText(entry.sets, tracking, fmt, rest > 0 ? formatDuration(rest, 'clock') : undefined)

  // The headline of the suggestion: its load, or what counts when there is none.
  const first = result?.suggestion.sets.find((set) => set.type !== 'warmup')
  const headline =
    first === undefined
      ? undefined
      : first.weightKg !== undefined && first.weightKg > 0
        ? formatWeight(first.weightKg, settings.units.weight)
        : first.durationSec !== undefined
          ? fmt.duration(first.durationSec)
          : first.reps !== undefined
            ? formatCount(first.reps, 'rep')
            : undefined
  const action = result?.suggestion.action

  const content = (
    <>
      {letter ? <span aria-hidden className="absolute top-0 bottom-0 left-0 w-0.5 bg-fg-2" /> : null}
      <ExerciseThumb exercise={exercise} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium text-fg">{exercise?.name ?? 'Unknown exercise'}</span>
        <span className="mt-0.5 block truncate text-sm text-fg-2">
          {letter ? <span className="tick mr-1.5 text-fg">Superset {letter}</span> : null}
          {plan}
        </span>
      </span>
      {headline && action ? (
        <span className="flex shrink-0 flex-col items-end">
          <span className="text-base font-medium text-fg">{headline}</span>
          <span className={cn('tick mt-0.5', isStepUp(action) && 'text-mint')}>{ACTION_LABELS[action]}</span>
        </span>
      ) : null}
    </>
  )
  const classes = 'relative flex min-h-17 w-full items-center gap-3 px-4 py-3 text-left'

  return exercise ? (
    <Link
      to={`/exercises/${exercise.id}`}
      className={cn(classes, 'transition-colors duration-(--dur-base) ease-out active:bg-white/5')}
      onClick={() => haptics.tap()}
    >
      {content}
    </Link>
  ) : (
    <div className={classes}>{content}</div>
  )
}

function RecentWorkouts({ sessions }: { sessions: Workout[] | undefined }) {
  const { units } = useSettings()
  if (sessions === undefined) return null
  const volumes = [...sessions].reverse().map((session) => session.totals.volumeKg)
  const showTrend = volumes.length >= 3 && volumes.some((value) => value > 0)

  return (
    <section>
      <SectionHeader
        eyebrow="Recent workouts"
        trailing={showTrend ? <Sparkline data={volumes} width={88} height={24} label="Volume of recent workouts, oldest first" /> : undefined}
      />
      {sessions.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-strong px-4 py-4 text-sm text-pretty text-fg-2">
          Not done yet. The first workout sets the weights the next ones build on.
        </p>
      ) : (
        <List>
          {sessions.slice(0, 5).map((session) => (
            <ListRow
              key={session.id}
              to={`/history/${session.id}`}
              title={formatDate(session.startedAt, 'weekday')}
              subtitle={[
                formatDuration(session.durationSec),
                formatCount(session.totals.sets, 'set'),
                session.totals.volumeKg > 0 ? formatWeight(session.totals.volumeKg, units.weight, { maxDecimals: 0 }) : undefined,
              ]
                .filter((part) => part !== undefined)
                .join(' · ')}
              trailing={
                session.deload || session.totals.prs > 0 ? (
                  <span className="flex items-center gap-1.5">
                    {session.deload ? (
                      <StatusPill size="sm" dot={false}>
                        Deload
                      </StatusPill>
                    ) : null}
                    {/* A record is lime wherever it shows. */}
                    {session.totals.prs > 0 ? (
                      <StatusPill tone="accent" size="sm" icon={<Trophy />}>
                        <span aria-label={formatCount(session.totals.prs, 'record')}>{formatNumber(session.totals.prs)}</span>
                      </StatusPill>
                    ) : null}
                  </span>
                ) : undefined
              }
            />
          ))}
        </List>
      )}
    </section>
  )
}
