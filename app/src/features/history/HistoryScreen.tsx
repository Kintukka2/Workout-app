import { CalendarDays, History, List as ListIcon, Play, SearchX } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useExerciseMap, useLibraryReady, useSettings, useWorkouts } from '@/data/hooks'
import type { Day, Workout } from '@/data/types'
import { monthKey, startOfMonth } from '@/domain/dates'
import { groupByMonth, searchWorkouts, trainingTotals, type TrainingTotals } from '@/domain/trainingStats'
import { useActiveWorkout, useUiPref } from '@/state'
import {
  Button,
  Calendar,
  Card,
  EmptyState,
  formatCount,
  formatDate,
  formatDuration,
  Screen,
  SearchField,
  SectionHeader,
  SegmentedControl,
  Skeleton,
  SkeletonGroup,
  useToday,
  type DayMarks,
} from '@/ui'
import { formatVolume } from './text'
import { VirtualRows } from './VirtualRows'
import { CARD_LINES, WorkoutCard } from './WorkoutCard'

type View = 'list' | 'calendar'

const VIEWS = [
  { value: 'list', label: <ListIcon />, ariaLabel: 'List' },
  { value: 'calendar', label: <CalendarDays />, ariaLabel: 'Calendar' },
] as const

type Row = { kind: 'month'; month: string; totals: TrainingTotals } | { kind: 'workout'; workout: Workout }

const NO_WORKOUTS: Workout[] = []

/** `/history`: every finished workout, by month or on a calendar, searchable by routine and exercise. */
export function Component() {
  const loaded = useWorkouts()
  const index = useExerciseMap()
  const libraryReady = useLibraryReady()
  const settings = useSettings()
  const today = useToday()
  const navigate = useNavigate()
  const [view, setView] = useUiPref<View>('history.view', 'list')
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Day | null>(null)
  const [month, setMonth] = useState<Day | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  // A new search or another view starts at the top, wherever the list had been scrolled to.
  const toTop = () => bodyRef.current?.scrollTo({ top: 0 })

  const workouts = loaded ?? NO_WORKOUTS
  const units = settings.units
  const formula = settings.e1rmFormula
  const hour12 = settings.timeFormat === '12h'
  const searching = query.trim().length > 0

  const found = useMemo(
    () => (searching ? searchWorkouts(workouts, query, (id) => index.get(id)?.name) : workouts),
    [workouts, query, index, searching],
  )
  const groups = useMemo(() => groupByMonth(found), [found])
  const rows = useMemo<Row[]>(
    () =>
      groups.flatMap((group) => [
        { kind: 'month' as const, month: group.month, totals: group.totals },
        ...group.workouts.map((workout) => ({ kind: 'workout' as const, workout })),
      ]),
    [groups],
  )

  // Calendar: a dot on every trained day; the selected day's sessions under it.
  const marks = useMemo<DayMarks>(() => Object.fromEntries(workouts.map((w) => [w.day, 'done' as const])), [workouts])
  const latestDay = workouts[0]?.day
  const selectedDay = picked ?? latestDay ?? today
  const shownMonth = month ?? startOfMonth(selectedDay)
  const onDay = useMemo(
    () => workouts.filter((w) => w.day === selectedDay).sort((a, b) => a.startedAt - b.startedAt),
    [workouts, selectedDay],
  )
  const monthTotals = useMemo(
    () => trainingTotals(workouts.filter((w) => monthKey(w.day) === monthKey(shownMonth))),
    [workouts, shownMonth],
  )

  const start = async () => {
    await useActiveWorkout.getState().startEmpty()
    void navigate('/workout')
  }

  const loading = loaded === undefined || !libraryReady
  const empty = !loading && workouts.length === 0
  const summary = (totals: TrainingTotals) =>
    `${formatCount(totals.workouts, 'workout')} · ${formatDuration(totals.durationSec)} · ${formatVolume(totals.volumeKg, units.weight, true)}`

  return (
    <Screen
      title="History"
      eyebrow={loading || empty ? 'Workouts' : searching ? `${formatCount(found.length, 'match', 'matches')} of ${formatCount(workouts.length, 'workout')}` : formatCount(workouts.length, 'workout')}
      back="/stats"
      scrollRef={bodyRef}
      subheader={
        empty ? undefined : (
          <div className="flex items-center gap-2">
            <SearchField
              className="min-w-0 flex-1"
              value={query}
              onChange={(next) => {
                setQuery(next)
                toTop()
              }}
              label="Search workouts by routine or exercise"
              placeholder="Routine or exercise"
            />
            <SegmentedControl
              label="View"
              value={view}
              onChange={(next) => {
                setView(next)
                toTop()
              }}
              options={VIEWS}
              block={false}
            />
          </div>
        )
      }
    >
      {loading ? (
        <SkeletonGroup label="Loading history" className="flex flex-col gap-3 pt-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-44 rounded-lg" />
          <Skeleton className="h-44 rounded-lg" />
          <Skeleton className="h-44 rounded-lg" />
        </SkeletonGroup>
      ) : empty ? (
        <EmptyState
          size="page"
          icon={<History />}
          title="No workouts yet"
          body="Every workout you finish is kept here: by month, on a calendar, and searchable by routine or exercise."
          action={
            <Button variant="primary" leading={<Play className="size-5" />} onClick={start}>
              Start a workout
            </Button>
          }
        />
      ) : searching || view === 'list' ? (
        <div data-screen="history" data-view="list" data-count={found.length}>
          {rows.length === 0 ? (
            <EmptyState
              size="page"
              icon={<SearchX />}
              title="Nothing matches"
              body={`No workout has "${query.trim()}" in its name or among its exercises.`}
              action={<Button onClick={() => setQuery('')}>Clear search</Button>}
            />
          ) : (
            <VirtualRows
              items={rows}
              gap={12}
              getKey={(row) => (row.kind === 'month' ? `m-${row.month}` : row.workout.id)}
              // As measured: 41 for a month header; a card is 123 plus 24 a line, and 20 for the "+n more" line.
              estimateSize={(row) =>
                row.kind === 'month' ? 41 : 123 + 24 * Math.min(row.workout.exercises.length, CARD_LINES) + (row.workout.exercises.length > CARD_LINES ? 20 : 0)
              }
            >
              {(row) =>
                row.kind === 'month' ? (
                  <div
                    className="flex items-baseline justify-between gap-3 pt-4"
                    data-month={row.month}
                    data-workouts={row.totals.workouts}
                    data-volume={row.totals.volumeKg}
                  >
                    <h2 className="heading shrink-0 text-xl leading-6">{formatDate(`${row.month}-01`, 'month')}</h2>
                    <span className="tick truncate">{summary(row.totals)}</span>
                  </div>
                ) : (
                  <WorkoutCard workout={row.workout} index={index} units={units} formula={formula} hour12={hour12} />
                )
              }
            </VirtualRows>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-6 pt-2" data-screen="history" data-view="calendar" data-selected={selectedDay}>
          <Card>
            <Calendar
              value={selectedDay}
              onChange={setPicked}
              month={shownMonth}
              onMonthChange={setMonth}
              weekStartsOn={settings.weekStartsOn}
              marks={marks}
              max={today}
              today={today}
            />
            <p className="tick mt-3 border-t border-line pt-3" data-month-summary data-workouts={monthTotals.workouts}>
              {monthTotals.workouts > 0 ? summary(monthTotals) : `No workouts in ${formatDate(shownMonth, 'month')}`}
            </p>
          </Card>

          <section>
            <SectionHeader eyebrow={formatDate(selectedDay, 'long')} />
            {onDay.length === 0 ? (
              <Card data-block="rest-day">
                <p className="text-sm text-fg-2">Rest day. Days with a dot have a workout.</p>
              </Card>
            ) : (
              <div className="flex flex-col gap-3">
                {onDay.map((workout) => (
                  <WorkoutCard key={workout.id} workout={workout} index={index} units={units} formula={formula} hour12={hour12} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </Screen>
  )
}
