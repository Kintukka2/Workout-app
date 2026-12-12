import { ChevronRight, Dumbbell, Info } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useExercise, useExerciseHistory, useLibraryReady, useSettings } from '@/data/hooks'
import { MUSCLES, type UnitPrefs } from '@/data/types'
import { addDays } from '@/domain/dates'
import { toPerformancePoints } from '@/domain/history'
import { detectPlateau, type PlateauStatus } from '@/domain/plateau'
import {
  exerciseMeasures,
  measureSeries,
  repMaxes,
  sessionBests,
  type ExerciseMeasure,
  type MeasurePoint,
} from '@/domain/trainingStats'
import { useUiPref } from '@/state'
import {
  Button,
  Card,
  cn,
  convertDistance,
  convertWeight,
  Delta,
  EmptyState,
  formatCount,
  formatDate,
  formatNumber,
  formatRelativeDay,
  formatWeight,
  haptics,
  IconButton,
  List,
  Num,
  Screen,
  SectionHeader,
  SegmentedControl,
  StatusPill,
  useToday,
  type Tone,
} from '@/ui'
import { AreaChart, BarChart, LineChart } from '@/ui/charts'
import { RecordPill, StatsSkeleton } from './parts'
import { airyLabel, formatSet, formatSpan, MEASURE_TEXT } from './text'

type Range = '12w' | '6m' | '1y' | 'all'

const RANGES = [
  { value: '12w', label: '12W', ariaLabel: '12 weeks' },
  { value: '6m', label: '6M', ariaLabel: '6 months' },
  { value: '1y', label: '1Y', ariaLabel: '1 year' },
  { value: 'all', label: 'All', ariaLabel: 'All time' },
] as const

const RANGE_DAYS: Record<Range, number | undefined> = { '12w': 84, '6m': 182, '1y': 364, all: undefined }

const PLATEAU_PILL: Partial<Record<PlateauStatus, { label: string; tone: Tone }>> = {
  progressing: { label: 'Progressing', tone: 'mint' },
  plateau: { label: 'Plateau', tone: 'amber' },
  regressing: { label: 'Slipping', tone: 'coral' },
}

/** Measures that add up over a session. They are drawn as bars and include deload sessions; the others are trend lines. */
const TOTALS: ReadonlySet<ExerciseMeasure> = new Set(['volume', 'totalReps', 'totalTime', 'distance'])

/** Most bars a per-session chart can hold before they turn to hairlines. */
const MAX_BARS = 40
const PAGE = 20

/**
 * How a measure is turned into display numbers and text in the user's units.
 * `top` is the largest value to be charted: times are charted in seconds
 * while short and in minutes once longer, which keeps the axis on round steps.
 */
function measureView(measure: ExerciseMeasure, units: UnitPrefs, top: number) {
  const { kind } = MEASURE_TEXT[measure]
  if (kind === 'weight') {
    const decimals = measure === 'volume' ? 0 : measure === 'e1rm' ? 1 : 2
    return {
      unit: units.weight as string,
      toDisplay: (kg: number) => convertWeight(kg, units.weight),
      decimals,
      text: (kg: number) => formatWeight(kg, units.weight, { maxDecimals: decimals }),
      axis: undefined as ((v: number) => string) | undefined,
    }
  }
  if (kind === 'time') {
    const perUnit = top >= 120 ? 60 : 1
    return {
      unit: '',
      toDisplay: (sec: number) => sec / perUnit,
      decimals: 0,
      text: (sec: number) => formatSpan(sec),
      axis: (v: number) => formatSpan(v * perUnit),
    }
  }
  if (kind === 'distance') {
    return {
      unit: units.distance as string,
      toDisplay: (m: number) => convertDistance(m, units.distance),
      decimals: 2,
      text: (m: number) => `${formatNumber(convertDistance(m, units.distance), { maxDecimals: 2 })} ${units.distance}`,
      axis: undefined,
    }
  }
  return {
    unit: 'reps',
    toDisplay: (reps: number) => reps,
    decimals: 0,
    text: (reps: number) => formatCount(reps, 'rep'),
    axis: undefined,
  }
}

const topOf = (points: readonly MeasurePoint[]): number => points.reduce((max, p) => Math.max(max, p.value), 0)

/** Date labels for a time axis: day and month, with the year once the series runs to most of a year or more. */
function axisDate(points: readonly MeasurePoint[]): (x: number) => string {
  const first = points[0]
  const last = points[points.length - 1]
  const long = first !== undefined && last !== undefined && last.ts - first.ts > 300 * 86_400_000
  return (x) => formatDate(x, long ? 'medium' : 'short')
}

/** `/stats/exercise/:id`: one lift in depth. */
export function Component() {
  const { id } = useParams()
  const exercise = useExercise(id)
  const libraryReady = useLibraryReady()
  const history = useExerciseHistory(id)
  const settings = useSettings()
  const today = useToday()
  const [range, setRange] = useUiPref<Range>('stats.exerciseRange', 'all')
  const [shown, setShown] = useState(PAGE)

  const units = settings.units
  const tracking = exercise?.tracking ?? 'weight_reps'
  const measures = useMemo(() => exerciseMeasures(tracking), [tracking])
  const formula = settings.e1rmFormula

  const inRange = useMemo(() => {
    const days = RANGE_DAYS[range]
    const from = days === undefined ? undefined : addDays(today, -(days - 1))
    return (history ?? []).filter((entry) => from === undefined || entry.day >= from)
  }, [history, range, today])

  const series = useMemo(
    () =>
      Object.fromEntries(
        // Lines follow the trend, so deload sessions are left out of them; totals show every session.
        measures.map((measure) => [measure, measureSeries(inRange, measure, { includeDeloads: TOTALS.has(measure) })]),
      ) as Record<ExerciseMeasure, MeasurePoint[]>,
    [inRange, measures],
  )

  const plateau = useMemo(
    () => (tracking === 'weight_reps' && history ? detectPlateau(toPerformancePoints(history, 'bestE1rmKg')) : undefined),
    [history, tracking],
  )
  const table = useMemo(() => (measures.includes('e1rm') && history ? repMaxes(history, { formula }) : []), [history, formula, measures])
  const sessions = useMemo(() => sessionBests(inRange, tracking, formula), [inRange, tracking, formula])

  const name = exercise?.name ?? (libraryReady ? 'Unknown exercise' : '')
  const loading = history === undefined || !libraryReady
  const lead = measures[0]
  const leadSeries = series[lead] ?? []
  const leadView = measureView(lead, units, topOf(leadSeries))
  const current = leadSeries.at(-1)
  const first = leadSeries[0]
  const best = leadSeries.reduce<MeasurePoint | undefined>((top, p) => (!top || p.value > top.value ? p : top), undefined)
  const pill = plateau ? PLATEAU_PILL[plateau.status] : undefined

  return (
    <Screen
      title={name}
      eyebrow={exercise ? exercise.primary.map((m) => MUSCLES[m].name).join(' · ') : 'Exercise'}
      back="/stats"
      actions={
        id ? (
          <IconButton asChild label="Exercise details">
            <Link to={`/exercises/${id}`}>
              <Info />
            </Link>
          </IconButton>
        ) : null
      }
      subheader={(history ?? []).length > 0 ? <SegmentedControl label="Range" mono value={range} onChange={setRange} options={RANGES} /> : undefined}
    >
      {loading ? (
        <StatsSkeleton blocks={3} />
      ) : (history ?? []).length === 0 ? (
        <EmptyState
          size="page"
          icon={<Dumbbell />}
          title={exercise ? 'No sessions yet' : 'Exercise not found'}
          body={
            exercise
              ? 'Log this exercise in a workout and its trend, rep maxes and every session appear here.'
              : 'It may have been deleted. Its past workouts are still in the history.'
          }
          action={
            exercise ? (
              <Button asChild>
                <Link to={`/exercises/${id}`}>Exercise details</Link>
              </Button>
            ) : (
              <Button asChild>
                <Link to="/history">Open history</Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="stagger flex flex-col gap-8 pt-2" data-screen="exercise-stats" data-exercise={id} data-range={range} data-sessions={inRange.length}>
          <Card variant="hero" padding="lg" data-block="exercise-lead">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0" data-stat="lead-current" data-measure={lead} data-value={current?.value ?? 0}>
                <div className="eyebrow truncate">{MEASURE_TEXT[lead].title}</div>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  {MEASURE_TEXT[lead].kind === 'time' ? (
                    <span className="display text-5xl leading-none text-fg">{current ? leadView.text(current.value) : '–'}</span>
                  ) : (
                    <Num
                      value={current ? leadView.toDisplay(current.value) : null}
                      maxDecimals={leadView.decimals}
                      className="display text-5xl leading-none text-fg"
                    />
                  )}
                  {leadView.unit ? <span className="unit">{leadView.unit}</span> : null}
                </div>
              </div>
              {pill ? (
                <StatusPill tone={pill.tone} className="mt-0.5">
                  {pill.label}
                </StatusPill>
              ) : null}
            </div>

            {current && first && current !== first && MEASURE_TEXT[lead].kind !== 'time' ? (
              <Delta
                className="mt-2"
                value={leadView.toDisplay(current.value) - leadView.toDisplay(first.value)}
                unit={leadView.unit ? ` ${leadView.unit}` : ''}
                decimals={leadView.decimals}
                label={`since ${formatDate(first.ts, 'auto', today)}`}
              />
            ) : null}

            {leadSeries.length > 0 ? (
              <AreaChart
                key={`${lead}-${range}`}
                className="mt-2"
                label={MEASURE_TEXT[lead].chart}
                data={leadSeries.map((p) => ({ x: p.ts, y: leadView.toDisplay(p.value) }))}
                unit={leadView.unit || undefined}
                height={196}
                points={leadSeries.length <= 12}
                formatX={axisDate(leadSeries)}
                formatY={leadView.axis ?? ((v) => formatNumber(v, { maxDecimals: leadView.decimals }))}
              />
            ) : (
              <p className="mt-4 text-sm text-fg-2">Nothing to chart in this range. Pick a longer one.</p>
            )}
            {leadSeries.length === 1 ? <p className="mt-1 text-xs text-fg-2">One session so far. The next one starts the trend line.</p> : null}

            <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4">
              <div className="min-w-0" data-stat="lead-best" data-value={best?.value ?? 0}>
                <dt className="eyebrow truncate">Best</dt>
                <dd className="mt-1 truncate font-mono text-sm font-medium text-fg">{best ? leadView.text(best.value) : '–'}</dd>
                <dd className="tick mt-0.5 truncate">{best ? formatDate(best.ts, 'auto', today) : ''}</dd>
              </div>
              <div className="min-w-0">
                <dt className="eyebrow truncate">Sessions</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-fg">{formatNumber(inRange.length)}</dd>
                <dd className="tick mt-0.5 truncate">{range === 'all' ? 'All time' : `In ${RANGES.find((r) => r.value === range)?.ariaLabel}`}</dd>
              </div>
              <div className="min-w-0">
                <dt className="eyebrow truncate">Last</dt>
                <dd className="mt-1 truncate font-mono text-sm font-medium text-fg">{history?.[0] ? formatRelativeDay(history[0].day, today) : '–'}</dd>
                <dd className="tick mt-0.5 truncate">{history?.[0]?.workoutName ?? ''}</dd>
              </div>
            </dl>
            {plateau && plateau.status !== 'insufficient_data' ? (
              <p className="mt-3 text-pretty text-xs text-fg-2">{plateau.summary} Deload sessions are left out of the trend.</p>
            ) : null}
          </Card>

          {measures.slice(1).map((measure) => {
            const points = series[measure] ?? []
            if (points.length === 0) return null
            const view = measureView(measure, units, topOf(points))
            const latest = points.at(-1)
            const isTotal = TOTALS.has(measure)
            const bars = points.slice(-MAX_BARS)
            return (
              <section key={measure} data-block={`exercise-${measure}`}>
                <SectionHeader eyebrow={MEASURE_TEXT[measure].title} />
                <Card>
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex items-baseline gap-1.5" data-stat={`latest-${measure}`} data-value={latest?.value ?? 0}>
                      <span className="display text-2xl leading-none text-fg">
                        {latest ? (view.unit ? formatNumber(view.toDisplay(latest.value), { maxDecimals: view.decimals }) : view.text(latest.value)) : '–'}
                      </span>
                      {view.unit ? <span className="unit">{view.unit}</span> : null}
                    </div>
                    <span className="tick">{latest ? `Latest · ${formatDate(latest.ts, 'short')}` : ''}</span>
                  </div>
                  {isTotal ? (
                    <BarChart
                      key={`${measure}-${range}`}
                      className="mt-1"
                      label={MEASURE_TEXT[measure].chart}
                      data={bars.map((p) => ({
                        label: airyLabel(formatDate(p.ts, 'short'), bars.length),
                        title: formatDate(p.ts, 'weekday'),
                        value: view.toDisplay(p.value),
                      }))}
                      unit={view.unit || undefined}
                      height={164}
                      formatY={view.axis}
                    />
                  ) : (
                    <LineChart
                      key={`${measure}-${range}`}
                      className="mt-1"
                      label={MEASURE_TEXT[measure].chart}
                      data={points.map((p) => ({ x: p.ts, y: view.toDisplay(p.value) }))}
                      unit={view.unit || undefined}
                      height={164}
                      curve="step"
                      formatX={axisDate(points)}
                      formatY={view.axis ?? ((v) => formatNumber(v, { maxDecimals: view.decimals }))}
                    />
                  )}
                  {isTotal && points.length > MAX_BARS ? <p className="tick mt-2">Latest {MAX_BARS} sessions</p> : null}
                </Card>
              </section>
            )
          })}

          {table.some((row) => row.achievedKg !== undefined) ? (
            <section data-block="rep-maxes">
              <SectionHeader eyebrow="Rep maxes · all time" />
              <Card padding="none">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line">
                      <th scope="col" className="tick py-2.5 pl-4 text-left font-medium">Reps</th>
                      <th scope="col" className="tick py-2.5 text-right font-medium">Lifted</th>
                      <th scope="col" className="tick py-2.5 text-right font-medium">When</th>
                      <th scope="col" className="tick py-2.5 pr-4 text-right font-medium">Predicted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {table.map((row) => (
                      <tr key={row.reps} className="border-b border-line last:border-b-0" data-reps={row.reps} data-achieved={row.achievedKg ?? ''}>
                        <th scope="row" className="py-2 pl-4 text-left font-mono text-xs font-medium text-fg-2">
                          {formatNumber(row.reps)}RM
                        </th>
                        <td className={cn('py-2 text-right font-mono text-xs font-medium tabular-nums', row.achievedKg === undefined ? 'text-fg-3' : 'text-fg')}>
                          {row.achievedKg === undefined
                            ? '–'
                            : `${formatWeight(row.achievedKg, units.weight)}${row.achievedReps !== undefined && row.achievedReps !== row.reps ? ` × ${formatNumber(row.achievedReps)}` : ''}`}
                        </td>
                        <td className="py-2 text-right font-mono text-xs text-fg-2 tabular-nums">
                          {row.achievedTs === undefined ? '' : formatDate(row.achievedTs, 'auto', today)}
                        </td>
                        <td className="py-2 pr-4 text-right font-mono text-xs text-fg-2 tabular-nums">
                          {row.predictedKg === undefined ? '–' : formatWeight(row.predictedKg, units.weight, { maxDecimals: 1 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
              <p className="mt-2 px-1 text-pretty text-xs text-fg-2">
                Lifted is the heaviest weight moved for at least that many reps. Predicted comes from your best estimated 1RM ({formula === 'brzycki' ? 'Brzycki' : 'Epley'}).
              </p>
            </section>
          ) : null}

          <section data-block="exercise-sessions">
            <SectionHeader eyebrow={`Sessions · ${formatNumber(sessions.length)}`} />
            {sessions.length === 0 ? (
              <Card>
                <p className="text-sm text-fg-2">No sessions in this range.</p>
              </Card>
            ) : (
              <>
                <List>
                  {sessions.slice(0, shown).map(({ entry, best: top, records }) => (
                    <Link
                      key={entry.workoutId}
                      to={`/history/${entry.workoutId}`}
                      onClick={() => haptics.tap()}
                      data-session={entry.workoutId}
                      className="flex min-h-16 items-center gap-3 px-4 py-3 active:bg-white/5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="truncate text-base font-medium text-fg">{formatDate(entry.day, 'weekday')}</span>
                          <span className="shrink-0 font-mono text-sm font-medium text-fg tabular-nums">
                            {top ? formatSet(top, tracking, units) : 'Warm-up only'}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-baseline justify-between gap-3 text-sm text-fg-2">
                          <span className="truncate">
                            {entry.workoutName}
                            {entry.deload ? ' · Deload' : ''}
                          </span>
                          {entry.bestE1rmKg > 0 ? (
                            <span className="shrink-0 font-mono text-xs tabular-nums">
                              e1RM {formatWeight(entry.bestE1rmKg, units.weight, { maxDecimals: 1 })}
                            </span>
                          ) : null}
                        </div>
                        {records.length > 0 ? (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {records.map((type) => (
                              <RecordPill key={type} type={type} />
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <ChevronRight aria-hidden className="-mr-1 size-[18px] shrink-0 text-fg-3" />
                    </Link>
                  ))}
                </List>
                {sessions.length > shown ? (
                  <Button block variant="ghost" className="mt-2" onClick={() => setShown((n) => n + PAGE)}>
                    Show {formatNumber(Math.min(PAGE, sessions.length - shown))} more
                  </Button>
                ) : null}
              </>
            )}
          </section>
        </div>
      )}
    </Screen>
  )
}
