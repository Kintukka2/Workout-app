import { ChartNoAxesColumn } from 'lucide-react'
import type { WeightUnit } from '@/data/types'
import { describeDuration } from '@/domain/dates'
import { useUiPref } from '@/state'
import { convertWeight, formatNumber, Num, SegmentedControl } from '@/ui'
import { BarChart } from '@/ui/charts'
import type { PeriodStats } from '../data'
import { BlockHint, Duration } from '../parts'
import { airyLabel, bucketLabel, bucketTitle, bucketUnit } from '../text'

type Metric = 'volume' | 'sets' | 'time'

const METRICS = [
  { value: 'volume', label: 'Vol', ariaLabel: 'Volume' },
  { value: 'sets', label: 'Sets', ariaLabel: 'Sets' },
  { value: 'time', label: 'Time', ariaLabel: 'Time' },
] as const

/** Width of the plot at the narrowest screen the app is drawn for, and of one character of a bar's value, in pixels. */
const PLOT_WIDTH = 290
const TICK_CHAR_WIDTH = 6.6

/**
 * The period as bars, inside the headline card: one per day, week or
 * four-week block, with the newest one that has training in it in lime. The
 * bars add up to the headline number above them.
 */
export function VolumeBars({ stats, unit }: { stats: PeriodStats; unit: WeightUnit }) {
  const [chosen, setMetric] = useUiPref<Metric>('stats.barsMetric', 'volume')
  const { window, buckets, totals } = stats
  // Training without external load (bodyweight work, holds) has no volume: show sets, and say why volume is off.
  const unloaded = totals.volumeKg === 0 && totals.sets > 0
  const metric: Metric = unloaded && chosen === 'volume' ? 'sets' : chosen

  // Time is charted in seconds and written in hours and minutes.
  const valueOf = (b: (typeof buckets)[number]) => (metric === 'volume' ? convertWeight(b.volumeKg, unit) : metric === 'sets' ? b.sets : b.durationSec)
  const total = valueOf(totals)
  // Average over the buckets that fall inside the weeks actually trained.
  const span = Math.min(buckets.length, Math.max(1, Math.round((window.weeks * 7) / window.bucketDays)))
  const hasData = totals.workouts > 0
  const average = hasData ? total / span : 0

  const data = window.buckets.map((bucket, i) => ({
    label: airyLabel(bucketLabel(bucket, window), window.buckets.length),
    title: bucketTitle(bucket),
    value: valueOf(buckets[i]),
  }))
  // The lime bar is the newest one with training in it: today's empty slot is not the point.
  const newest = buckets.reduce((last, bucket, i) => (bucket.workouts > 0 ? i : last), buckets.length - 1)
  // Bodyweight and timed work has no external load: workouts without a number to chart.
  const flat = hasData && data.every((bar) => bar.value === 0)
  const name = METRICS.find((m) => m.value === metric)?.ariaLabel ?? 'Volume'

  // The lime bar carries its value in full while there is room over it. On a long series the number would run
  // into the bars beside it, so there it is left to the finger: sliding along the bars reads each one.
  const cap = metric === 'time' ? describeDuration(data[newest]?.value ?? 0) : formatNumber(data[newest]?.value ?? 0)
  const capFits = cap.length * TICK_CHAR_WIDTH <= PLOT_WIDTH / Math.max(1, data.length) + 6

  return (
    <div data-block="volume-bars">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0" data-stat="bars-total" data-metric={metric} data-value={total}>
          {/* The unit beside the number says which measure it is. */}
          <div className="eyebrow truncate">Average per {bucketUnit(window)}</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            {metric === 'time' ? (
              <Duration seconds={average} className="display text-xl leading-none text-fg" />
            ) : (
              <>
                <Num value={average} className="display text-xl leading-none text-fg" />
                <span className="unit">{metric === 'volume' ? unit : 'sets'}</span>
              </>
            )}
          </div>
        </div>
        <SegmentedControl
          label="Bars show"
          size="sm"
          mono
          value={metric}
          onChange={setMetric}
          options={unloaded ? METRICS.map((option) => (option.value === 'volume' ? { ...option, disabled: true } : option)) : METRICS}
        />
      </div>

      {flat ? (
        <BlockHint icon={<ChartNoAxesColumn />} className="mt-4">
          Nothing to chart for this measure in this period.
        </BlockHint>
      ) : hasData ? (
        <BarChart
          key={`${window.period}-${metric}`}
          className="mt-1"
          label={`${name} per ${bucketUnit(window)}`}
          data={data}
          highlight={newest}
          showValue={capFits}
          height={148}
          // An axis in hours and minutes cannot be set in the caps of the chart ticks, so time is read off the bars.
          {...(metric === 'time' ? { formatY: (seconds: number) => describeDuration(seconds), showYAxis: false } : { unit: metric === 'volume' ? unit : 'sets' })}
        />
      ) : (
        <BlockHint icon={<ChartNoAxesColumn />} className="mt-4">
          No training in this period. Pick a longer one to see the bars.
        </BlockHint>
      )}
      {unloaded ? <p className="mt-2 text-xs text-fg-2">No external load in this period, so there is no volume to chart.</p> : null}
    </div>
  )
}
