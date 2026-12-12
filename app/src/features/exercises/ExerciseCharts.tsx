import { ChartSpline } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useSettings } from '@/data/hooks'
import type { Exercise, ExerciseHistoryEntry } from '@/data/types'
import { detectPlateau, type PlateauStatus } from '@/domain/plateau'
import { toDisplayWeight } from '@/domain/units'
import { useUiPref } from '@/state'
import { Card } from '@/ui/Card'
import { AreaChart, LineChart, type LinePoint } from '@/ui/charts'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount, formatDate, formatDistance, formatDuration, formatNumber, unitLabel } from '@/ui/format'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { Delta } from '@/ui/Stat'
import { StatusPill } from '@/ui/StatusPill'
import type { Tone } from '@/ui/tone'
import { CHART_RANGES, chartSeries, rangeStart, toChartRange, type ChartRange, type ChartSeries, type SeriesUnit } from './history'

export interface ExerciseChartsProps {
  exercise: Exercise
  /** Every workout the exercise was part of, newest first; `undefined` while loading. */
  history: ExerciseHistoryEntry[] | undefined
}

/** The same words and hues as the exercise's page in Stats: a plateau is one to watch (amber), a slide an alert (coral). */
const PLATEAU_LABELS: Record<Exclude<PlateauStatus, 'insufficient_data'>, { label: string; tone: Tone }> = {
  progressing: { label: 'Progressing', tone: 'mint' },
  plateau: { label: 'Plateau', tone: 'amber' },
  regressing: { label: 'Slipping', tone: 'coral' },
}

/**
 * How the exercise has moved over time: its headline measure in lime (the
 * estimated 1RM for a lift) and the supporting ones in grey, over a range the
 * user picks. Deload workouts are left out.
 */
export function ExerciseCharts({ exercise, history }: ExerciseChartsProps) {
  const [stored, setRange] = useUiPref<ChartRange>('exercises.chartRange', '6m')
  const range = toChartRange(stored)
  // Fixed while the tab is open, so the range does not creep as time passes.
  const [now] = useState(() => Date.now())

  const series = useMemo(
    () => (history ? chartSeries(history, exercise.tracking, rangeStart(range, now)).filter((item) => item.points.length > 0) : undefined),
    [history, exercise.tracking, range, now],
  )
  // Plateau detection looks at the whole history, whatever range is on show.
  const plateau = useMemo(() => {
    if (!history || exercise.tracking !== 'weight_reps') return undefined
    const all = chartSeries(history, exercise.tracking)[0]
    const result = all ? detectPlateau(all.points, { now }) : undefined
    return result && result.status !== 'insufficient_data' ? result : undefined
  }, [history, exercise.tracking, now])

  if (history === undefined || series === undefined) {
    return (
      <SkeletonGroup label="Loading the charts" className="flex flex-col gap-3">
        <Skeleton className="h-[300px] rounded-lg" />
        <Skeleton className="h-[220px] rounded-lg" />
      </SkeletonGroup>
    )
  }

  if (history.length === 0) {
    return (
      <EmptyState
        size="page"
        icon={<ChartSpline />}
        title="No workouts to chart"
        body="Once this exercise has been logged a few times, its progress is drawn here."
        className="min-h-[46dvh]"
      />
    )
  }

  const workouts = series[0]?.points.length ?? 0

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="tick">{formatCount(workouts, 'workout')} in range</span>
        <SegmentedControl label="Chart range" size="sm" mono value={range} onChange={setRange} options={CHART_RANGES} />
      </div>

      {series.length === 0 ? (
        <Card>
          <EmptyState title="Nothing in this range" body="No workouts fall inside it. Try a longer range." />
        </Card>
      ) : (
        series.map((item, index) => (
          <SeriesCard key={item.id} series={item} hero={index === 0} name={exercise.name}>
            {index === 0 && plateau ? (
              <div className="mt-3 flex items-start gap-2.5 border-t border-line pt-3">
                <StatusPill size="sm" tone={PLATEAU_LABELS[plateau.status as keyof typeof PLATEAU_LABELS].tone}>
                  {PLATEAU_LABELS[plateau.status as keyof typeof PLATEAU_LABELS].label}
                </StatusPill>
                <p className="min-w-0 flex-1 text-xs text-pretty text-fg-2">{plateau.summary}</p>
              </div>
            ) : null}
          </SeriesCard>
        ))
      )}
    </div>
  )
}

interface SeriesCardProps {
  series: ChartSeries
  /** The headline chart: lime, with an area, taller. */
  hero: boolean
  name: string
  children?: ReactNode
}

function SeriesCard({ series, hero, name, children }: SeriesCardProps) {
  const { units } = useSettings()
  const [scrub, setScrub] = useState<LinePoint | null>(null)

  const view = useMemo(() => unitView(series.unit, units.weight, units.distance), [series.unit, units.weight, units.distance])
  const data = useMemo<LinePoint[]>(() => series.points.map((point) => ({ x: point.ts, y: view.convert(point.value) })), [series.points, view])

  const first = data[0]
  const last = data[data.length - 1]
  const shown = scrub ?? last
  const change = first && last && first.y !== null && last.y !== null && data.length > 1 ? last.y - first.y : undefined
  const Chart = hero ? AreaChart : LineChart

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="eyebrow">{series.title}</h3>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="display text-3xl leading-none text-fg">{shown && shown.y !== null ? view.format(shown.y) : '–'}</span>
            {view.unit ? <span className="unit">{view.unit}</span> : null}
          </div>
        </div>
        <span className="tick shrink-0 pt-0.5">{shown ? formatDate(shown.x, 'auto') : ''}</span>
      </div>
      {change !== undefined && !scrub ? (
        <Delta
          value={view.delta(change)}
          {...(view.deltaUnit ? { unit: view.deltaUnit } : {})}
          label={first ? `since ${formatDate(first.x, 'auto')}` : undefined}
          decimals={1}
          className="mt-2"
        />
      ) : (
        <div className="mt-2 h-4" />
      )}

      {data.length >= 2 ? (
        <Chart
          label={`${series.title} of ${name} per workout`}
          data={data}
          height={hero ? 188 : 132}
          tone={hero ? 'accent' : 'neutral'}
          curve={series.id === 'topWeight' ? 'step' : 'smooth'}
          points={data.length <= 12}
          highlight={hero ? 'last' : false}
          formatX={(x) => formatDate(x, 'short')}
          formatY={view.tick}
          {...(view.unit ? { unit: view.unit } : {})}
          yTicks={hero ? 4 : 3}
          onScrub={setScrub}
          className="mt-3"
        />
      ) : (
        <p className="mt-3 rounded-md border border-dashed border-line-strong px-3 py-3 text-sm text-pretty text-fg-2">
          One workout in this range. A line needs two.
        </p>
      )}
      {children}
    </Card>
  )
}

interface UnitView {
  /** Stored value to the number that is plotted. */
  convert: (value: number) => number
  /** The headline value. */
  format: (value: number) => string
  /** An axis tick. */
  tick: (value: number) => string
  /** Unit beside the headline value and in the chart's readout. */
  unit?: string
  /** The change between two plotted values, as the number `Delta` prints. */
  delta: (change: number) => number
  deltaUnit?: string
}

function unitView(unit: SeriesUnit, weightUnit: 'kg' | 'lb', distanceUnit: 'km' | 'mi'): UnitView {
  switch (unit) {
    case 'weight':
      return {
        convert: (kg) => toDisplayWeight(kg, weightUnit),
        format: (value) => formatNumber(value, { maxDecimals: value >= 1000 ? 0 : 1 }),
        tick: (value) => formatNumber(value, { maxDecimals: value >= 1000 ? 0 : 1 }),
        unit: unitLabel(weightUnit),
        delta: (change) => change,
        deltaUnit: ` ${unitLabel(weightUnit)}`,
      }
    case 'reps':
      return {
        convert: (value) => value,
        format: (value) => formatNumber(value),
        tick: (value) => formatNumber(value, { maxDecimals: 0 }),
        unit: 'reps',
        delta: (change) => change,
        deltaUnit: ' reps',
      }
    case 'duration':
      return {
        convert: (value) => value,
        format: (value) => formatDuration(value, 'full'),
        tick: (value) => formatDuration(value, 'full'),
        delta: (change) => change,
        deltaUnit: ' s',
      }
    case 'distance':
      return {
        convert: (metres) => metres,
        format: (value) => formatDistance(value, distanceUnit, { unit: false }),
        tick: (value) => formatDistance(value, distanceUnit, { unit: false }),
        unit: unitLabel(distanceUnit),
        delta: (change) => (distanceUnit === 'mi' ? change / 1609.344 : change / 1000),
        deltaUnit: ` ${unitLabel(distanceUnit)}`,
      }
  }
}
