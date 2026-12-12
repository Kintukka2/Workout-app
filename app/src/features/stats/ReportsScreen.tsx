import { ChevronLeft, ChevronRight, ClipboardList } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Day, DayRange } from '@/data/types'
import { addDays, addMonths, describeDuration, diffDays, eachDay, endOfMonth, endOfWeek, startOfMonth, startOfWeek } from '@/domain/dates'
import {
  exerciseTotals,
  groupRecordEvents,
  recordEvents,
  trainingTotals,
  workoutsInRange,
} from '@/domain/trainingStats'
import { groupBalance, muscleSets } from '@/domain/volume'
import { useUiPref } from '@/state'
import {
  Calendar,
  Card,
  cn,
  EmptyState,
  formatCount,
  formatDate,
  formatDayRange,
  formatNumber,
  IconButton,
  List,
  ListRow,
  Screen,
  SectionHeader,
  SegmentedControl,
  type DayMarks,
} from '@/ui'
import { BarChart } from '@/ui/charts'
import { GroupBars } from './blocks/GroupBars'
import { Headline } from './blocks/Headline'
import { RecordFeed, TopExercises } from './blocks/Lists'
import { useStatsData } from './data'
import { BlockHint, CardEyebrow, StatsSkeleton } from './parts'
import { formatVolume } from './text'

type Mode = 'month' | 'week'

const MODES = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
] as const

/** `/stats/reports`: a month or a week in review, stepping back through time. */
export function Component() {
  const data = useStatsData()
  const [mode, setMode] = useUiPref<Mode>('stats.reportMode', 'month')
  // Any day inside the period on show. The current one to begin with.
  const [anchor, setAnchor] = useState<Day | null>(null)

  const { workouts, index, settings, today, firstDay } = data
  const weekStartsOn = settings.weekStartsOn
  const units = settings.units
  const day = anchor ?? today

  const range: Required<DayRange> =
    mode === 'month' ? { from: startOfMonth(day), to: endOfMonth(day) } : { from: startOfWeek(day, weekStartsOn), to: endOfWeek(day, weekStartsOn) }
  const isCurrent = today >= range.from && today <= range.to
  const beforeWhole: Required<DayRange> =
    mode === 'month'
      ? { from: startOfMonth(addMonths(range.from, -1)), to: endOfMonth(addMonths(range.from, -1)) }
      : { from: addDays(range.from, -7), to: addDays(range.from, -1) }
  // A month or week still running is compared with the same number of days of the one before: like with like.
  const elapsed = diffDays(range.from, isCurrent ? today : range.to) + 1
  const beforeEnd = addDays(beforeWhole.from, elapsed - 1)
  const before: Required<DayRange> = isCurrent && beforeEnd < beforeWhole.to ? { from: beforeWhole.from, to: beforeEnd } : beforeWhole
  const canGoForward = range.to < today
  const canGoBack = firstDay !== undefined && range.from > firstDay
  const step = (direction: 1 | -1) => setAnchor(mode === 'month' ? addMonths(range.from, direction) : addDays(range.from, 7 * direction))

  const report = useMemo(() => {
    const current = workoutsInRange(workouts, range)
    const previous = workoutsInRange(workouts, before)
    const setsByDay = new Map<Day, number>()
    for (const workout of current) setsByDay.set(workout.day, (setsByDay.get(workout.day) ?? 0) + workout.totals.sets)
    return {
      current,
      totals: trainingTotals(current),
      previousTotals: previous.length > 0 ? trainingTotals(previous) : undefined,
      setsByDay,
      balance: groupBalance(muscleSets(current, index)),
      previousBalance: previous.length > 0 ? groupBalance(muscleSets(previous, index)) : undefined,
      records: groupRecordEvents(recordEvents(current, { formula: settings.e1rmFormula, index })),
      exercises: exerciseTotals(current, index),
    }
    // The ranges are rebuilt every render; their bounds are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workouts, index, settings.e1rmFormula, range.from, range.to, before.from, before.to])

  const name = mode === 'month' ? formatDate(range.from, 'month') : formatDayRange(range.from, range.to)
  const partial = before.to !== beforeWhole.to
  const beforeName = partial ? formatDayRange(before.from, before.to) : mode === 'month' ? formatDate(before.from, 'month').split(' ')[0] : 'the week before'
  // What the stretch is called on its cards: the month by its name, the week by where it stands. Only the week
  // that holds today is "this week"; an earlier one is named by the day it starts on.
  const shortName = mode === 'month' ? formatDate(range.from, 'month').split(' ')[0] : isCurrent ? 'This week' : `Week of ${formatDate(range.from, 'short')}`
  const inWords = mode === 'month' ? `in ${name}` : isCurrent ? 'this week' : `in the week of ${formatDate(range.from, 'short')}`
  const empty = data.ready && workouts.length === 0
  const { totals } = report

  const marks = useMemo<DayMarks>(() => {
    const most = Math.max(1, ...report.setsByDay.values())
    // Even a light day stays clearly marked.
    return Object.fromEntries([...report.setsByDay].map(([d, sets]) => [d, 0.35 + 0.65 * (sets / most)]))
  }, [report.setsByDay])

  const daysInRange = elapsed
  const target = settings.profile.trainingDaysPerWeek
  const weekDays = mode === 'week' ? eachDay(range.from, range.to) : []
  const trainedToday = isCurrent && (report.setsByDay.get(today) ?? 0) > 0

  return (
    <Screen
      title="Reports"
      eyebrow={empty ? 'Month and week in review' : name}
      back="/stats"
      subheader={
        <SegmentedControl
          label="Report"
          value={mode}
          onChange={(next) => {
            // Each report opens on the current month or week.
            setAnchor(null)
            setMode(next)
          }}
          options={MODES}
        />
      }
    >
      {!data.ready ? (
        <StatsSkeleton blocks={3} />
      ) : empty ? (
        <EmptyState
          size="page"
          icon={<ClipboardList />}
          title="No report yet"
          body="After your first workout, each month and week gets a review here: days trained, totals against the one before, sets by muscle group, records and most trained exercises."
        />
      ) : (
        <div className="stagger flex flex-col gap-8 pt-2" data-screen="reports" data-mode={mode} data-from={range.from} data-to={range.to}>
          <Card data-block="report-days">
            {mode === 'month' ? (
              <Calendar
                month={range.from}
                onMonthChange={setAnchor}
                weekStartsOn={weekStartsOn}
                marks={marks}
                {...(firstDay ? { min: firstDay } : {})}
                max={today}
                today={today}
              />
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="heading text-xl leading-6" aria-live="polite">
                    {formatDayRange(range.from, range.to)}
                  </h3>
                  <div className="-mr-2 flex">
                    <IconButton label="Previous week" size="sm" disabled={!canGoBack} onClick={() => step(-1)}>
                      <ChevronLeft />
                    </IconButton>
                    <IconButton label="Next week" size="sm" disabled={!canGoForward} onClick={() => step(1)}>
                      <ChevronRight />
                    </IconButton>
                  </div>
                </div>
                {totals.workouts > 0 ? (
                  <>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span className="eyebrow">Sets · per day</span>
                      {trainedToday ? (
                        <span className="flex items-center gap-1.5">
                          <span aria-hidden className="size-2 rounded-[2px] bg-accent" />
                          <span className="tick">Today</span>
                        </span>
                      ) : null}
                    </div>
                    {/* The lime bar is today, and the key says so. A day without training, or a week gone by, has no bar to single out. */}
                    <BarChart
                      key={range.from}
                      label={`Working sets per day, ${formatDayRange(range.from, range.to)}`}
                      data={weekDays.map((d) => ({
                        label: formatDate(d, 'weekday').slice(0, 3),
                        title: formatDate(d, 'weekday'),
                        value: report.setsByDay.get(d) ?? 0,
                      }))}
                      unit="sets"
                      highlight={trainedToday ? weekDays.indexOf(today) : false}
                      height={150}
                    />
                  </>
                ) : null}
              </>
            )}

            <div className={cn('flex items-center justify-between gap-3 border-t border-line pt-3', mode === 'month' || totals.workouts > 0 ? 'mt-3' : 'mt-4')}>
              <div className="flex items-baseline gap-2" data-stat="days-trained" data-value={totals.days}>
                <span className="display text-2xl leading-none text-fg">{formatNumber(totals.days)}</span>
                <span className="tick">
                  {totals.days === 1 ? 'day' : 'days'} trained of {formatNumber(daysInRange)}
                  {isCurrent ? ' so far' : ''}
                </span>
              </div>
              {mode === 'week' ? (
                <span className="flex items-center gap-2" data-stat="week-target" data-value={target}>
                  <span aria-hidden className="flex gap-[3px]">
                    {Array.from({ length: Math.max(target, totals.days) }, (_, i) => (
                      <span key={i} className={cn('h-2 w-3.5 rounded-[2px]', i < totals.days ? 'bg-fg' : 'bg-white/10')} />
                    ))}
                  </span>
                  <span className="tick">Target {formatNumber(target)}</span>
                </span>
              ) : (
                <span className="tick">Brighter is more sets</span>
              )}
            </div>
          </Card>

          {totals.workouts === 0 ? (
            <Card data-block="report-empty">
              <BlockHint icon={<ClipboardList />}>
                No training {inWords}. Step back to a {mode} with workouts in it.
              </BlockHint>
            </Card>
          ) : (
            <>
              <section>
                <Headline
                  scope={shortName}
                  totals={totals}
                  before={report.previousTotals}
                  compare={`vs ${beforeName}`}
                  unit={units.weight}
                />
                {partial && report.previousTotals ? (
                  <p className="mt-2 px-1 text-xs text-fg-2">
                    {mode === 'month' ? 'The month' : 'The week'} is still running, so it is compared with the same days of the one before.
                  </p>
                ) : null}
              </section>

              <section>
                <SectionHeader eyebrow="Sets by muscle group" action="Muscles" to="/stats/muscles" />
                <Card>
                  <GroupBars
                    balance={report.balance}
                    before={report.previousBalance}
                    label={shortName}
                    beforeLabel={partial ? beforeName : mode === 'month' ? beforeName : 'Week before'}
                  />
                </Card>
              </section>

              <section>
                <SectionHeader eyebrow={`Records · ${formatNumber(totals.prs)}`} action="All" to="/stats/records" />
                <RecordFeed
                  groups={report.records}
                  index={index}
                  units={units}
                  today={today}
                  none={`No records ${inWords}.`}
                />
              </section>

              <section>
                <SectionHeader eyebrow="Most trained" />
                <TopExercises exercises={report.exercises} index={index} units={units} />
              </section>

              <section>
                <SectionHeader eyebrow={`Workouts · ${formatNumber(totals.workouts)}`} action="History" to="/history" />
                {mode === 'week' || report.current.length <= 6 ? (
                  <List data-block="report-sessions">
                    {[...report.current].reverse().map((workout) => (
                      <ListRow
                        key={workout.id}
                        to={`/history/${workout.id}`}
                        title={workout.name}
                        subtitle={`${formatDate(workout.day, 'weekday')} · ${describeDuration(workout.durationSec)} · ${formatCount(workout.totals.sets, 'set')}`}
                        trailing={
                          <span data-col="report-volume" className="font-mono text-xs font-medium text-fg tabular-nums">
                            {formatVolume(workout.totals.volumeKg, units.weight)}
                          </span>
                        }
                      />
                    ))}
                  </List>
                ) : (
                  <Card data-block="report-sessions">
                    <CardEyebrow>
                      {formatCount(totals.workouts, 'workout')} on {formatCount(totals.days, 'day')}
                    </CardEyebrow>
                    <p className="mt-1 text-sm text-fg-2">
                      {describeDuration(totals.durationSec / totals.workouts)} and {formatVolume(totals.volumeKg / totals.workouts, units.weight)} a
                      workout on average. The history has each one.
                    </p>
                  </Card>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </Screen>
  )
}
