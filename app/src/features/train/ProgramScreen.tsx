import { CalendarRange, ChevronDown, Ellipsis, ListOrdered, Play, Plus, RotateCcw, SkipForward, Square, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useActiveProgram, usePrograms, useRoutines } from '@/data/hooks'
import { useExerciseMap } from '@/data/library'
import { getProgramTemplate } from '@/data/library/programs'
import { programsRepo } from '@/data/repos'
import type { ActiveProgram, Program } from '@/data/types'
import { TRAINING_GOAL_LABELS } from '@/data/types'
import { programProgress, programTitle } from '@/domain/program'
import { ExerciseThumb } from '@/features/exercises/ExercisePicker'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { confirm } from '@/ui/confirm'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { ProgressBar } from '@/ui/ProgressBar'
import { Screen } from '@/ui/Screen'
import { Sheet } from '@/ui/Sheet'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { StatusPill } from '@/ui/StatusPill'
import { toast } from '@/ui/toast'
import { ActionSheet, type SheetAction } from './ActionSheet'
import {
  addProgram,
  findAdded,
  LEVEL_LABELS,
  programSuits,
  removeProgram,
  viewOfProgram,
  viewOfTemplate,
  weekNote,
  type ProgramRoutineView,
  type ProgramView,
} from './programs'
import { useTargetFormatters } from './useEntrySuggestion'
import { useWorkoutStarter } from './useWorkoutStarter'

/**
 * `/train/program/:id`: a program's schedule, routines and who it suits. `:id`
 * is a built-in template (`upper-lower-4`) or a stored program; a template
 * that has been added shows as the added program, with its progress.
 */
export function Component() {
  const { id } = useParams()
  const template = id ? getProgramTemplate(id) : undefined
  const programs = usePrograms()
  const active = useActiveProgram()
  const routines = useRoutines({ includeArchived: true })
  const index = useExerciseMap()
  const fmt = useTargetFormatters()

  if (programs === undefined || active === undefined || routines === undefined) {
    return (
      <Screen title="Program" back="/train">
        <SkeletonGroup label="Loading the program" className="flex flex-col gap-4">
          <Skeleton className="h-[220px] rounded-xl" />
          <Skeleton className="h-[280px] rounded-lg" />
          <Skeleton className="h-[72px] rounded-lg" />
        </SkeletonGroup>
      </Screen>
    )
  }

  const stored = programs.find((program) => program.id === id) ?? (template ? findAdded(programs, template.id) : undefined)
  const view = stored ? viewOfProgram(stored, routines, index, fmt) : template ? viewOfTemplate(template, index, fmt) : undefined

  if (!view) {
    return (
      <Screen title="Program" back="/train">
        <EmptyState
          size="page"
          icon={<CalendarRange />}
          title="This program is not here"
          body="It may have been removed."
          action={
            <Button asChild>
              <Link to="/train?tab=programs">See programs</Link>
            </Button>
          }
        />
      </Screen>
    )
  }

  return <ProgramDetail view={view} stored={stored} templateId={stored?.templateId ?? template?.id} active={active} allPrograms={programs} />
}

interface ProgramDetailProps {
  view: ProgramView
  /** The stored program, once added. */
  stored: Program | undefined
  templateId: string | undefined
  active: ActiveProgram | null
  allPrograms: readonly Program[]
}

function ProgramDetail({ view, stored, templateId, active, allPrograms }: ProgramDetailProps) {
  const navigate = useNavigate()
  const { id: routeId } = useParams()
  const starter = useWorkoutStarter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [jumping, setJumping] = useState(false)

  const running = stored !== undefined && active?.programId === stored.id ? active : undefined
  const progress = running && stored ? programProgress(stored, running) : undefined
  const other = active && (!stored || active.programId !== stored.id) ? allPrograms.find((program) => program.id === active.programId) : undefined

  const nextWeek = running ? view.weeks[running.weekIndex] : undefined
  const nextDay = running ? nextWeek?.days[running.dayIndex] : undefined
  const nextRoutine = nextDay ? view.routines.find((routine) => routine.key === nextDay.key) : undefined

  /** Switching away from a running program clears its place, so ask. */
  const confirmSwitch = async (): Promise<boolean> => {
    if (!other) return true
    return confirm({
      title: `Switch from ${programTitle(other.name)}?`,
      description: `${view.name} becomes the active program, from week 1. Your workouts stay; your place in ${programTitle(other.name)} is not kept.`,
      confirmLabel: 'Switch',
    })
  }

  const add = async () => {
    if (!templateId || busy || !(await confirmSwitch())) return
    setBusy(true)
    try {
      await addProgram(templateId)
      toast.success(`${view.name} added`, { description: 'Its routines are in a folder and week 1 is lined up.' })
    } catch {
      toast.error('Could not add the program')
    } finally {
      setBusy(false)
    }
  }

  const activate = async (message: string) => {
    if (!stored || busy || !(await confirmSwitch())) return
    setBusy(true)
    try {
      await programsRepo.start(stored.id)
      toast.success(message)
    } catch {
      toast.error('Could not start the program')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (keepRoutines: boolean) => {
    if (!stored) return
    const ok = await confirm({
      title: `Remove ${view.name}?`,
      description: keepRoutines
        ? 'The program and its schedule go. Its routines stay as ordinary routines, and your workouts are untouched.'
        : 'The program, its routines and their folder go. Your workouts are untouched.',
      confirmLabel: 'Remove',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await removeProgram(stored, { keepRoutines })
      toast('Program removed')
      // A built-in program stays on show under its template; anything else has nothing left to show.
      const isTemplate = templateId !== undefined && getProgramTemplate(templateId) !== undefined
      if (!isTemplate) void navigate('/train?tab=programs', { replace: true })
      else if (routeId !== templateId) void navigate(`/train/program/${templateId}`, { replace: true })
    } catch {
      toast.error('Could not remove the program')
    }
  }

  const jumpTo = async (weekIndex: number, dayIndex: number) => {
    setJumping(false)
    if (!running || (running.weekIndex === weekIndex && running.dayIndex === dayIndex)) return
    await programsRepo.setPosition(weekIndex, dayIndex)
    toast(`Now at week ${weekIndex + 1}, day ${dayIndex + 1}`)
  }

  const actions: SheetAction[] = running
    ? [
        {
          key: 'skip',
          label: 'Skip this workout',
          ...(nextDay ? { description: `${nextDay.name} is passed over without being logged.` } : {}),
          icon: <SkipForward />,
          onSelect: () => void programsRepo.advance().then(() => toast('Workout skipped')),
        },
        { key: 'jump', label: 'Move to another workout', icon: <ListOrdered />, onSelect: () => setJumping(true) },
        { key: 'restart', label: 'Restart from week 1', icon: <RotateCcw />, onSelect: () => void activate('Back at week 1') },
        {
          key: 'stop',
          label: 'Stop the program',
          description: 'It stays here, ready to start again.',
          icon: <Square />,
          onSelect: () => void programsRepo.stop().then(() => toast('Program stopped')),
        },
        { key: 'remove-keep', label: 'Remove, keep its routines', icon: <Trash2 />, onSelect: () => void remove(true) },
        { key: 'remove', label: 'Remove with its routines', icon: <Trash2 />, danger: true, onSelect: () => void remove(false) },
      ]
    : [
        { key: 'remove-keep', label: 'Remove, keep its routines', icon: <Trash2 />, onSelect: () => void remove(true) },
        { key: 'remove', label: 'Remove with its routines', icon: <Trash2 />, danger: true, onSelect: () => void remove(false) },
      ]

  const footer = running ? (
    <Button
      variant="primary"
      block
      leading={<Play className="size-[18px] fill-current" />}
      loading={starter.starting === 'program'}
      disabled={!nextRoutine?.routineId}
      onClick={() => void starter.startProgramSession(nextDay?.name ?? view.name)}
    >
      Start {nextDay?.name ?? 'next workout'}
    </Button>
  ) : stored ? (
    <Button variant="primary" block loading={busy} onClick={() => void activate(`${view.name} is the active program`)}>
      Make it the active program
    </Button>
  ) : (
    <Button variant="primary" block leading={<Plus className="size-5" />} loading={busy} onClick={() => void add()}>
      Add program
    </Button>
  )

  return (
    <Screen
      title={view.name}
      eyebrow="Program"
      back="/train"
      actions={
        stored ? (
          <IconButton label="More actions" onClick={() => setMenuOpen(true)}>
            <Ellipsis />
          </IconButton>
        ) : undefined
      }
      footer={footer}
    >
      <div className="stagger flex flex-col gap-4 pb-2">
        <Card variant={running ? 'hero' : 'raised'} padding="lg">
          <div className="flex items-center justify-between gap-3">
            <span className="tick truncate">
              {[view.level ? LEVEL_LABELS[view.level] : undefined, view.goal ? TRAINING_GOAL_LABELS[view.goal] : undefined]
                .filter((part) => part !== undefined)
                .join(' · ') || 'Program'}
            </span>
            {running ? <StatusPill tone="accent">Active</StatusPill> : stored ? <StatusPill dot={false}>Added</StatusPill> : null}
          </div>
          {view.description ? <p className="mt-3 text-base text-pretty text-fg">{view.description}</p> : null}
          <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4">
            <Figure value={view.daysPerWeek} label="Days a week" />
            <Figure value={view.weeks.length} label="Weeks" />
            <Figure value={view.sessions} label="Workouts" />
          </dl>
          {progress ? (
            <ProgressBar
              size="xs"
              value={progress.done}
              max={Math.max(1, progress.total)}
              label={`Week ${progress.week} of ${progress.weeks}`}
              valueLabel={`${progress.done} / ${progress.total}`}
              className="mt-5"
            />
          ) : null}
        </Card>

        <section className="px-1">
          <h2 className="eyebrow">Who it suits</h2>
          <p className="mt-1.5 text-sm text-pretty text-fg-2">{programSuits(view, templateId)}</p>
        </section>

        <Schedule view={view} running={running} />

        <section>
          <h2 className="eyebrow mb-3">Routines</h2>
          <div className="flex flex-col gap-3">
            {view.routines.map((routine, index) => (
              <SessionCard key={routine.key} routine={routine} number={index + 1} initiallyOpen={index === 0} />
            ))}
          </div>
        </section>
      </div>

      <ActionSheet open={menuOpen} onOpenChange={setMenuOpen} title={view.name} actions={actions} />
      <JumpSheet open={jumping} onOpenChange={setJumping} view={view} running={running} onJump={(week, day) => void jumpTo(week, day)} />
    </Screen>
  )
}

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex min-w-0 flex-col-reverse">
      <dt className="tick mt-1.5 truncate">{label}</dt>
      <dd className="display text-3xl leading-none text-fg">{value}</dd>
    </div>
  )
}

type SessionState = 'done' | 'next' | 'skipped' | 'ahead'

/** Where a workout of the schedule stands in the running program. Everything is `ahead` when it is not running. */
function sessionState(running: ActiveProgram | undefined, done: ReadonlySet<string>, weekIndex: number, dayIndex: number): SessionState {
  if (!running) return 'ahead'
  if (done.has(`${weekIndex}:${dayIndex}`)) return 'done'
  if (running.weekIndex === weekIndex && running.dayIndex === dayIndex) return 'next'
  const past = weekIndex < running.weekIndex || (weekIndex === running.weekIndex && dayIndex < running.dayIndex)
  return past ? 'skipped' : 'ahead'
}

const completedKeys = (running: ActiveProgram | undefined): Set<string> =>
  new Set((running?.completed ?? []).map((entry) => `${entry.weekIndex}:${entry.dayIndex}`))

const STATE_WORDS: Record<SessionState, string> = { done: 'done', next: 'next', skipped: 'skipped', ahead: '' }

interface ScheduleProps {
  view: ProgramView
  running: ActiveProgram | undefined
}

/**
 * The whole program as a grid: a row per week, a cell per training day,
 * numbered by routine. On the running program it is also the progress: done
 * cells are filled, the next one is ringed in lime, skipped ones are dashed.
 */
function Schedule({ view, running }: ScheduleProps) {
  const numbers = useMemo(() => new Map(view.routines.map((routine, index) => [routine.key, index + 1])), [view.routines])
  const done = useMemo(() => completedKeys(running), [running])
  const columns = Math.max(1, ...view.weeks.map((week) => week.days.length))
  const lighter = view.weeks.find((week) => week.deload || week.intensity !== 1 || week.setDelta !== 0)

  return (
    <Card>
      <h2 className="eyebrow">Schedule</h2>
      <div className="mt-3.5 flex flex-col gap-1.5" role="table" aria-label="Program schedule">
        {view.weeks.map((week, weekIndex) => {
          const note = week.intensity !== 1 ? `${Math.round(week.intensity * 100)}%` : week.setDelta !== 0 ? `${week.setDelta > 0 ? '+' : '−'}${Math.abs(week.setDelta)} set` : ''
          return (
            <div key={weekIndex} role="row" className="flex items-center gap-2">
              <span role="rowheader" className={cn('tick w-7 shrink-0', running?.weekIndex === weekIndex && 'text-fg')}>
                W{weekIndex + 1}
              </span>
              <div className="grid min-w-0 flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
                {week.days.map((day, dayIndex) => {
                  const state = sessionState(running, done, weekIndex, dayIndex)
                  return (
                    <span
                      key={dayIndex}
                      role="cell"
                      aria-label={`Week ${weekIndex + 1}, day ${dayIndex + 1}: ${day.name}${state === 'ahead' ? '' : `, ${STATE_WORDS[state]}`}`}
                      aria-current={state === 'next' ? 'step' : undefined}
                      className={cn(
                        'grid h-8 place-items-center rounded-[9px] border font-mono text-label font-medium',
                        state === 'done' && 'border-transparent bg-fg text-ink',
                        state === 'next' && 'border-accent bg-accent/12 text-accent',
                        state === 'skipped' && 'border-dashed border-line-strong text-fg-3',
                        state === 'ahead' && (week.deload ? 'border-line bg-transparent text-fg-2' : 'border-line bg-surface-3 text-fg-2'),
                      )}
                    >
                      {numbers.get(day.key) ?? '·'}
                    </span>
                  )
                })}
              </div>
              <span className="tick w-9 shrink-0 text-right">{note}</span>
            </div>
          )
        })}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line pt-3">
        {view.routines.map((routine, index) => (
          <li key={routine.key} className="flex items-center gap-1.5 text-sm text-fg-2">
            <span className="font-mono text-label font-medium text-fg">{index + 1}</span>
            {routine.name}
          </li>
        ))}
      </ul>
      {lighter ? <p className="mt-2.5 text-xs text-pretty text-fg-2">Outlined weeks are lighter: {weekNote(lighter)?.toLowerCase()}.</p> : null}
    </Card>
  )
}

interface JumpSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  view: ProgramView
  running: ActiveProgram | undefined
  onJump: (weekIndex: number, dayIndex: number) => void
}

/** Every workout of the running program as a list, to continue from a chosen one. */
function JumpSheet({ open, onOpenChange, view, running, onJump }: JumpSheetProps) {
  const done = completedKeys(running)
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Move to a workout"
      description="The program continues from the one you choose. Nothing is logged for the workouts in between."
      size="full"
      padded={false}
    >
      <div className="px-2 pb-2">
        {view.weeks.map((week, weekIndex) => (
          <div key={weekIndex} role="group" aria-label={`Week ${weekIndex + 1}`}>
            <div className="eyebrow flex items-center justify-between px-3 pt-3 pb-1.5">
              <span>Week {weekIndex + 1}</span>
              {weekNote(week) ? <span className="tick">{weekNote(week)}</span> : null}
            </div>
            {week.days.map((day, dayIndex) => {
              const state = sessionState(running, done, weekIndex, dayIndex)
              return (
                <button
                  key={dayIndex}
                  type="button"
                  aria-current={state === 'next' ? 'step' : undefined}
                  onClick={() => {
                    haptics.select()
                    onJump(weekIndex, dayIndex)
                  }}
                  className={cn(
                    'flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-left',
                    'transition-colors duration-(--dur-base) ease-out active:bg-white/6',
                    state === 'next' && 'bg-white/5',
                  )}
                >
                  <span className="w-12 shrink-0 font-mono text-label text-fg-2">Day {dayIndex + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-base font-medium text-fg">{day.name}</span>
                  {state !== 'ahead' ? <span className={cn('tick shrink-0', state === 'next' && 'text-fg')}>{STATE_WORDS[state]}</span> : null}
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </Sheet>
  )
}

function SessionCard({ routine, number, initiallyOpen }: { routine: ProgramRoutineView; number: number; initiallyOpen: boolean }) {
  const index = useExerciseMap()
  const [open, setOpen] = useState(initiallyOpen)
  return (
    <Card padding="none">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          haptics.tap()
          setOpen(!open)
        }}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-white/8 font-mono text-sm font-medium text-fg">{number}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-md font-semibold text-fg">{routine.name}</span>
          <span className="tick mt-0.5 block">{formatCount(routine.exercises.length, 'exercise')}</span>
        </span>
        <ChevronDown aria-hidden className={cn('size-[18px] shrink-0 text-fg-2 transition-transform duration-(--dur-spring) ease-spring', open && 'rotate-180')} />
      </button>
      <div
        inert={!open}
        className={cn('grid transition-[grid-template-rows] duration-(--dur-spring) ease-spring', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}
      >
        <div className="min-h-0 overflow-hidden">
          <ul className="border-t border-line">
            {routine.exercises.length === 0 ? <li className="px-4 py-3 text-sm text-fg-2">This routine has no exercises left.</li> : null}
            {routine.exercises.map((item, position) => {
              const exercise = index.get(item.exerciseId)
              return (
                <li key={`${item.exerciseId}:${position}`} className="border-t border-line first:border-t-0">
                  <Link
                    to={`/exercises/${item.exerciseId}`}
                    onClick={() => haptics.tap()}
                    className="flex min-h-14 items-center gap-3 px-4 py-2 transition-colors duration-(--dur-base) ease-out active:bg-white/5"
                  >
                    <ExerciseThumb exercise={exercise} size={40} />
                    <span className="min-w-0 flex-1 truncate text-base text-fg">{exercise?.name ?? 'Unknown exercise'}</span>
                    <span className="flex shrink-0 flex-col items-end">
                      <span className="text-sm font-medium text-fg">{item.text}</span>
                      {item.warmups > 0 ? <span className="tick">+{item.warmups} warm-up</span> : null}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
          {routine.routineId ? (
            <div className="border-t border-line p-2">
              <Button asChild variant="ghost" size="sm">
                <Link to={`/train/routine/${routine.routineId}`}>Open the routine</Link>
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  )
}
