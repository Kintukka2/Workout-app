import { Plus } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useNextProgramSession, useRoutines, useSettings, useWorkoutDays, useWorkouts } from '@/data/hooks'
import type { Routine } from '@/data/types'
import { addDays, startOfWeek } from '@/domain/dates'
import { ExerciseLibrary } from '@/features/exercises/ExercisePicker'
import { useIsWorkoutActive, useUiPref } from '@/state'
import { Button } from '@/ui/Button'
import { TabScreen } from '@/ui/Screen'
import { TabPanel, Tabs } from '@/ui/Tabs'
import { useToday } from '@/ui/useToday'
import { NextUpCard } from './NextUpCard'
import { ProgramsTab } from './ProgramsTab'
import { RoutinesTab } from './RoutinesTab'
import { useLastKnown } from './useLastKnown'
import { useWorkoutStarter } from './useWorkoutStarter'

type TrainTab = 'routines' | 'programs' | 'exercises'

const TABS: { value: TrainTab; label: string }[] = [
  { value: 'routines', label: 'Routines' },
  { value: 'programs', label: 'Programs' },
  { value: 'exercises', label: 'Exercises' },
]

const isTab = (value: string | null): value is TrainTab => TABS.some((tab) => tab.value === value)

/** Height of the pinned tab list, in pixels: what the library pins itself under. */
const TAB_LIST_HEIGHT = 49

/** How far back the rotation and the typical lengths look: this many workouts, within this many days. */
const RECENT_WORKOUTS = 60
const RECENT_DAYS = 180

/**
 * `/train`: what to do next, then routines, programs and the exercise library
 * as tabs. `/train?tab=programs` (or `exercises`, `routines`) opens on a tab.
 */
export function Component() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [tab, setTab] = useUiPref<TrainTab>('train.tab', 'routines')
  const requested = params.get('tab')

  // A link to a tab is honoured once, then the address goes back to plain /train.
  useEffect(() => {
    if (!isTab(requested)) return
    setTab(requested)
    void navigate('/train', { replace: true, viewTransition: false })
  }, [requested, setTab, navigate])

  const today = useToday()
  const settings = useSettings()
  const weekStart = startOfWeek(today, settings.weekStartsOn)
  const sessionsThisWeek = useWorkoutDays({ from: weekStart, to: today })?.length
  const target = settings.profile.trainingDaysPerWeek

  // Kept across visits, so returning to the tab shows it as it was rather than loading again.
  const routines = useLastKnown('routines', useRoutines())
  const workouts = useLastKnown('workouts', useWorkouts({ from: addDays(today, -RECENT_DAYS), limit: RECENT_WORKOUTS }))
  const starter = useWorkoutStarter()
  const workoutActive = useIsWorkoutActive()
  const current = isTab(requested) ? requested : tab

  // The routine that is the running program's next day starts as that day,
  // so the program moves on and the week's changes apply.
  const programDay = useLastKnown('programDay', useNextProgramSession())
  const programRoutineId = programDay?.routine?.id
  const startRoutine = (routine: Routine) => {
    if (programDay && routine.id === programRoutineId) void starter.startProgramSession(programDay.day.name || routine.name)
    else void starter.startRoutine(routine.id, routine.name)
  }
  const startingId = starter.starting === 'program' ? (programRoutineId ?? null) : starter.starting

  return (
    <TabScreen
      title="Train"
      eyebrow={sessionsThisWeek === undefined ? 'This week' : `This week · ${sessionsThisWeek} of ${target} sessions`}
    >
      <NextUpCard routines={routines} workouts={workouts} session={programDay} starter={starter} />

      {routines && routines.length > 0 && !workoutActive ? (
        <Button
          block
          className="mt-3"
          leading={<Plus className="size-5" />}
          loading={starter.starting === 'empty'}
          onClick={() => void starter.startEmpty()}
        >
          Start empty workout
        </Button>
      ) : null}

      <Tabs
        label="Train"
        value={current}
        onValueChange={setTab}
        tabs={TABS}
        bleed
        className="mt-4"
        listClassName="sticky top-0 z-(--z-header) bg-ground"
      >
        <TabPanel value="routines">
          <RoutinesTab
            routines={routines}
            workouts={workouts}
            onStart={startRoutine}
            startingId={startingId}
            onBrowsePrograms={() => setTab('programs')}
          />
        </TabPanel>
        <TabPanel value="programs">
          <ProgramsTab />
        </TabPanel>
        <TabPanel value="exercises" className="pt-2">
          <ExerciseLibrary stickyTop={TAB_LIST_HEIGHT} />
        </TabPanel>
      </Tabs>
    </TabScreen>
  )
}
