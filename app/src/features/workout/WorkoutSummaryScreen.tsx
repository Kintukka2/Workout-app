import { SearchX } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useExerciseMap, useLibraryReady, useSettings, useWorkout } from '@/data/hooks'
import type { Workout } from '@/data/types'
import { useUiPref } from '@/state'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { formatDate } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { prefersReducedMotion } from '@/ui/motion'
import { Screen } from '@/ui/Screen'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { muscleWork, workoutRecap, workoutRecords, type RecordEventLike } from './lib/summary'
import { CELEBRATED_KEY, useRoutineOffer } from './lib/ui'
import { Comparison, Hero, Muscles, Recap, Records, Reflection, RoutineSection } from './summary/sections'
import './workout.css'

/** What the logger hands over when it navigates here after a finish. */
interface ArrivalState {
  fresh?: boolean
  records?: RecordEventLike[]
}

/** Workouts whose confetti has been fired in this page load. */
const fired = new Set<string>()

/** A short burst in the accent, once, and only for a record. */
function burst(): void {
  void import('canvas-confetti').then(({ default: confetti }) => {
    const shared = {
      colors: ['#C8FF2E', '#C8FF2E', '#F4F5F2', '#6C706B'],
      disableForReducedMotion: true,
      gravity: 1.15,
      scalar: 0.78,
      ticks: 120,
      startVelocity: 30,
      zIndex: 50,
    }
    void confetti({ ...shared, particleCount: 34, spread: 58, angle: 62, origin: { x: 0.12, y: 0.42 } })
    void confetti({ ...shared, particleCount: 34, spread: 58, angle: 118, origin: { x: 0.88, y: 0.42 } })
  })
}

/** `/workout/summary/:id`: what the session added, right after finishing it. */
export function Component() {
  const { id } = useParams()
  const workout = useWorkout(id)

  if (workout === undefined) {
    return (
      <Screen title="Summary" back="/">
        <SkeletonGroup label="Loading the workout" className="flex flex-col gap-6 pt-1">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-40 rounded-lg" />
          <Skeleton className="h-56 rounded-lg" />
        </SkeletonGroup>
      </Screen>
    )
  }

  if (workout === null) {
    return (
      <Screen title="Summary" back="/">
        <EmptyState
          size="page"
          icon={<SearchX />}
          title="This workout is not here"
          body="It may have been deleted. Your finished workouts are in History."
          action={
            <Button asChild>
              <Link to="/history">Open History</Link>
            </Button>
          }
        />
      </Screen>
    )
  }

  // Keyed, so the arrival state is read afresh for another workout.
  return <Summary key={workout.id} workout={workout} />
}

function Summary({ workout }: { workout: Workout }) {
  const navigate = useNavigate()
  const location = useLocation()
  const settings = useSettings()
  const library = useExerciseMap()
  const libraryReady = useLibraryReady()
  const [offer, clearOffer] = useRoutineOffer(workout.id)
  const [celebrated, setCelebrated] = useUiPref<string | null>(CELEBRATED_KEY, null)
  const arrival = location.state as ArrivalState | null

  // Arriving from the logger, for the first time: the numbers count up and a record gets its moment.
  const [fresh] = useState(() => arrival?.fresh === true && celebrated !== workout.id)
  // Less motion when the system or the app's own switch asks for it: no count-up, no confetti.
  const still = prefersReducedMotion() || settings.reducedMotion === true
  const [counted, setCounted] = useState(() => !fresh || still)
  useEffect(() => {
    if (!fresh) return
    setCelebrated(workout.id)
    const timers = [window.setTimeout(() => setCounted(true), 180)]
    if (workout.totals.prs > 0 && !fired.has(workout.id)) {
      timers.push(
        window.setTimeout(() => {
          fired.add(workout.id)
          haptics.success()
          if (!still) burst()
        }, 620),
      )
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer))
    // Runs once per arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const units = useMemo(
    () => ({ weight: settings.units.weight, distance: settings.units.distance }),
    [settings.units.weight, settings.units.distance],
  )
  const events = arrival?.records
  const records = useMemo(
    () => workoutRecords(workout, library, { formula: settings.e1rmFormula, ...(events ? { events } : {}) }),
    [workout, library, settings.e1rmFormula, events],
  )
  const work = useMemo(() => muscleWork(workout, library), [workout, library])
  const recap = useMemo(() => workoutRecap(workout, library), [workout, library])

  return (
    <Screen
      title="Summary"
      eyebrow={formatDate(workout.day, 'weekday')}
      back="/"
      footer={
        <Button variant="primary" block onClick={() => void navigate('/', { replace: true })}>
          Done
        </Button>
      }
    >
      <div className="stagger flex flex-col gap-7 pt-1" data-workout-summary>
        <Hero workout={workout} unit={units.weight} fresh={fresh} counted={counted} hour12={settings.timeFormat === '12h'} />
        {libraryReady ? <Records records={records} library={library} units={units} /> : null}
        <Reflection workout={workout} />
        <RoutineSection workout={workout} library={library} offer={offer} onOfferDone={clearOffer} />
        {workout.routineId ? <Comparison workout={workout} routineId={workout.routineId} unit={units.weight} /> : null}
        {libraryReady ? <Muscles work={work} /> : null}
        {libraryReady ? <Recap recap={recap} library={library} units={units} /> : null}
        <Link
          to={`/history/${workout.id}`}
          onClick={() => haptics.tap()}
          className="hit mx-auto mb-2 rounded-full px-3 py-1 text-sm font-medium text-fg-2 underline decoration-line-strong underline-offset-4 active:text-fg"
        >
          Open in History
        </Link>
      </div>
    </Screen>
  )
}
