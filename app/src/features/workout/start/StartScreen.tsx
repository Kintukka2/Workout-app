import { CalendarCheck, ClipboardList, Dumbbell, Play, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useExerciseMap, useNextProgramSession, useRoutines } from '@/data/hooks'
import type { Routine } from '@/data/types'
import { programTitle } from '@/domain/program'
import { useActiveWorkout } from '@/state'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount, formatDate, formatRelativeTime } from '@/ui/format'
import { IconTile } from '@/ui/IconTile'
import { List, ListRow } from '@/ui/ListRow'
import { Screen } from '@/ui/Screen'
import { SectionHeader } from '@/ui/SectionHeader'
import { SkeletonGroup, SkeletonRow } from '@/ui/Skeleton'
import { sound } from '@/ui/sound'
import { Spinner } from '@/ui/Spinner'
import { StatusPill } from '@/ui/StatusPill'
import { toast } from '@/ui/toast'
import { useToday } from '@/ui/useToday'
import { emptyWorkoutName } from '../lib/session'

/** How many routines the start screen lists before sending the user to Train. */
const RECENT_LIMIT = 8

/** Most recently performed first; routines never done keep their own order after those. */
function byRecency(a: Routine, b: Routine): number {
  const recent = (b.lastPerformedAt ?? 0) - (a.lastPerformedAt ?? 0)
  return recent !== 0 ? recent : a.order - b.order
}

/**
 * `/workout` with no session running: start the next session of the program,
 * an empty workout, or one of the routines done most recently.
 */
export function StartScreen() {
  const today = useToday()
  const routines = useRoutines()
  const session = useNextProgramSession()
  const library = useExerciseMap()
  const [busy, setBusy] = useState<string | null>(null)

  const recent = useMemo(() => (routines ? [...routines].sort(byRecency).slice(0, RECENT_LIMIT) : undefined), [routines])
  const programRoutine = session?.routine

  const start = async (key: string, begin: () => Promise<boolean>, failure: string) => {
    if (busy) return
    // Starting is the first tap of the session: it lets later timer cues play.
    sound.unlock()
    setBusy(key)
    try {
      if (!(await begin())) toast.error(failure)
    } catch {
      toast.error(failure)
    } finally {
      setBusy(null)
    }
  }
  const store = useActiveWorkout.getState()
  const startEmpty = () => start('empty', () => store.startEmpty({ name: emptyWorkoutName() }), 'The workout could not be started')
  const startProgram = () => start('program', () => store.startProgramSession(), 'The next workout of the program could not be started')
  const startRoutine = (routine: Routine) =>
    start(routine.id, () => store.startFromRoutine(routine.id), `${routine.name} could not be started`)

  const names = (routine: Routine): string => {
    const list = routine.exercises.map((entry) => library.get(entry.exerciseId)?.name).filter(Boolean) as string[]
    if (list.length === 0) return formatCount(routine.exercises.length, 'exercise')
    const shown = list.slice(0, 3).join(', ')
    return list.length > 3 ? `${shown} +${list.length - 3}` : shown
  }

  return (
    <Screen title="Workout" eyebrow={formatDate(today, 'weekday')} back="/">
      <div className="stagger flex flex-col gap-6 pt-1">
        {programRoutine && session ? (
          <Card variant="hero" padding="lg">
            <div className="flex items-center justify-between gap-3">
              <span className="eyebrow truncate">
                Next in program · Week {session.weekIndex + 1} · Day {session.dayIndex + 1}
              </span>
              {/* The same plain pill a deload gets in History and on the routine. */}
              {session.week.deload ? (
                <StatusPill size="sm" dot={false}>
                  Deload
                </StatusPill>
              ) : null}
            </div>
            <h2 className="heading mt-3 text-3xl text-fg">{session.day.name || programRoutine.name}</h2>
            <p className="mt-2 line-clamp-2 text-pretty text-sm text-fg-2">
              {programTitle(session.program.name)} · {names(programRoutine)}
            </p>
            <Button
              variant="primary"
              block
              size="lg"
              className="mt-5"
              loading={busy === 'program'}
              leading={<Play className="size-5 fill-current" />}
              onClick={() => void startProgram()}
            >
              Start {session.day.name || programRoutine.name}
            </Button>
          </Card>
        ) : null}

        <Button
          variant={programRoutine ? 'secondary' : 'primary'}
          block
          size="lg"
          loading={busy === 'empty'}
          leading={<Plus className="size-5" />}
          onClick={() => void startEmpty()}
        >
          Start an empty workout
        </Button>

        <section aria-label="Recent routines">
          <SectionHeader eyebrow="Recent routines" action="All" to="/train" />
          {recent === undefined ? (
            <SkeletonGroup label="Loading routines">
              <List>
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </List>
            </SkeletonGroup>
          ) : recent.length === 0 ? (
            <Card padding="none">
              <EmptyState
                icon={<ClipboardList />}
                title="No routines yet"
                body="A routine is a list of exercises with targets. Build one in Train, or start empty and save the workout as a routine when you finish."
                action={
                  <Button asChild size="sm">
                    <Link to="/train">Go to Train</Link>
                  </Button>
                }
              />
            </Card>
          ) : (
            <List inset="leading">
              {recent.map((routine) => (
                <ListRow
                  key={routine.id}
                  size="lg"
                  leading={<IconTile>{routine.programId ? <CalendarCheck /> : <Dumbbell />}</IconTile>}
                  title={routine.name}
                  subtitle={names(routine)}
                  eyebrow={
                    routine.lastPerformedAt
                      ? `${formatCount(routine.exercises.length, 'exercise')} · ${formatRelativeTime(routine.lastPerformedAt)}`
                      : `${formatCount(routine.exercises.length, 'exercise')} · not done yet`
                  }
                  trailing={busy === routine.id ? <Spinner size={18} /> : <Play aria-hidden className="size-4 fill-current text-fg-2" />}
                  disabled={routine.exercises.length === 0 || (busy !== null && busy !== routine.id)}
                  onClick={() => void startRoutine(routine)}
                />
              ))}
            </List>
          )}
        </section>
      </div>
    </Screen>
  )
}
