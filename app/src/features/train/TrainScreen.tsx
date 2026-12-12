import { Plus } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useNextProgramSession, useRoutines, useSettings, useWorkoutDays, useWorkouts } from '@/data/hooks'
import type { Routine } from '@/data/types'
import { addDays, startOfWeek } from '@/domain/dates'
import { ROUTINE_HISTORY_DAYS } from '@/domain/routineDuration'
import { ExerciseLibrary } from '@/features/exercises/ExercisePicker'
import { useIsWorkoutActive, useUiPref } from '@/state'
import { Button } from '@/ui/Button'
import { formatCount } from '@/ui/format'
import { TabScreen } from '@/ui/Screen'
import { TabPanel, Tabs } from '@/ui/Tabs'
import { useToday } from '@/ui/useToday'
import { NextUpCard } from './NextUpCard'
import { ProgramsTab } from './ProgramsTab'
import { RoutinesTab } from './RoutinesTab'
import { useHeightTransition } from './useHeightTransition'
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

/** How long a tab chosen from the pinned list is held in place while its content arrives, in milliseconds. */
const SETTLE_MS = 600

/**
 * `/train`: what to do next, then routines, programs and the exercise library
 * as tabs. `/train?tab=programs` (or `exercises`, `routines`) opens on a tab.
 *
 * The lead card belongs to the Routines tab. On the other two, where there is
 * a list to browse, it folds down to one line, so the list starts near the top
 * of the screen. The tab list pins there once it is reached.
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
  const workoutsThisWeek = useWorkoutDays({ from: weekStart, to: today })?.length
  const target = settings.profile.trainingDaysPerWeek

  // Kept across visits, so returning to the tab shows it as it was rather than loading again.
  const routines = useLastKnown('routines', useRoutines())
  // The workouts a routine's usual length is judged by, which are also plenty for the rotation.
  const workouts = useLastKnown('workouts', useWorkouts({ from: addDays(today, -ROUTINE_HISTORY_DAYS) }))
  const starter = useWorkoutStarter()
  const workoutActive = useIsWorkoutActive()
  const current = isTab(requested) ? requested : tab
  const compact = current !== 'routines'

  // The routine that is the running program's next day starts as that day,
  // so the program moves on and the week's changes apply.
  const programDay = useLastKnown('programDay', useNextProgramSession())
  const programRoutineId = programDay?.routine?.id
  const startRoutine = (routine: Routine) => {
    if (programDay && routine.id === programRoutineId) void starter.startProgramSession(programDay.day.name || routine.name)
    else void starter.startRoutine(routine.id, routine.name)
  }
  const startingId = starter.starting === 'program' ? (programRoutineId ?? null) : starter.starting

  const scrollRef = useRef<HTMLDivElement>(null)
  const leadRef = useRef<HTMLDivElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)
  /** Set by a tab press made while the tab list was pinned, until the new tab has been put in place. */
  const pinned = useRef(false)

  /** How far the screen is scrolled when the tab list reaches its top and pins. */
  const pinOffset = (): number | undefined => {
    const scroller = scrollRef.current
    const tabs = tabsRef.current
    if (!scroller || !tabs) return undefined
    return Math.round(tabs.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop)
  }

  const selectTab = (next: TrainTab) => {
    if (next === current) return
    const offset = pinOffset()
    pinned.current = offset !== undefined && offset > 0 && (scrollRef.current?.scrollTop ?? 0) >= offset - 1
    setTab(next)
  }

  // The lead card folds and unfolds with a spring. Not while the tab list is pinned: the card is out of sight then.
  useHeightTransition(leadRef, compact ? 'line' : 'card', pinned)

  // A tab chosen from the pinned list opens at its top, with the list still pinned. Declared after the
  // transition above, which must see `pinned` before it is cleared here.
  useLayoutEffect(() => {
    if (!pinned.current) return
    pinned.current = false
    const scroller = scrollRef.current
    if (!scroller) return
    const place = () => {
      const offset = pinOffset()
      if (offset !== undefined) scroller.scrollTop = offset
    }
    place()
    // The tab's content is rendered a moment after the switch, and the lead card above changes size:
    // hold the place until both have settled, or the screen is touched.
    const observer = new ResizeObserver(place)
    for (const child of Array.from(scroller.children)) observer.observe(child)
    const stop = () => {
      observer.disconnect()
      window.clearTimeout(timer)
      scroller.removeEventListener('pointerdown', stop)
      scroller.removeEventListener('wheel', stop)
    }
    const timer = window.setTimeout(stop, SETTLE_MS)
    scroller.addEventListener('pointerdown', stop, { passive: true })
    scroller.addEventListener('wheel', stop, { passive: true })
    return stop
  }, [current])

  return (
    <TabScreen
      title="Train"
      eyebrow={workoutsThisWeek === undefined ? 'This week' : `This week · ${workoutsThisWeek} of ${formatCount(target, 'workout')}`}
      scrollRef={scrollRef}
    >
      <div ref={leadRef}>
        {/* This box stays mounted: it is what the height transition measures. */}
        <div>
          <div key={compact ? 'line' : 'card'} className="animate-fade-in">
            <NextUpCard routines={routines} workouts={workouts} session={programDay} starter={starter} compact={compact} />
            {routines && routines.length > 0 && !workoutActive && !compact ? (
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
          </div>
        </div>
      </div>

      <div ref={tabsRef} className="mt-4">
        <Tabs
          label="Train"
          value={current}
          onValueChange={selectTab}
          tabs={TABS}
          bleed
          listClassName="sticky top-0 z-(--z-header) bg-ground"
        >
          <TabPanel value="routines">
            <RoutinesTab
              routines={routines}
              workouts={workouts}
              onStart={startRoutine}
              startingId={startingId}
              onBrowsePrograms={() => selectTab('programs')}
            />
          </TabPanel>
          <TabPanel value="programs">
            <ProgramsTab />
          </TabPanel>
          <TabPanel value="exercises" className="pt-2">
            <ExerciseLibrary stickyTop={TAB_LIST_HEIGHT} />
          </TabPanel>
        </Tabs>
      </div>
    </TabScreen>
  )
}
