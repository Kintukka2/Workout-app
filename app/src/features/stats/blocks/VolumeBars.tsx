import { ChartNoAxesColumn } from 'lucide-react'
import type { WeightUnit } from '@/data/types'
import { useUiPref } from '@/state'
import { Card, convertWeight, formatCompact, formatNumber, Num, SegmentedControl } from '@/ui'
import { BarChart } from '@/ui/charts'
import type { PeriodStats } from '../data'
import { BlockHint } from '../parts'
import { airyLabel, bucketLabel, bucketTitle, bucketUnit } from '../text'

type Metric = 'volume' | 'sets' | 'time'

const METRICS = [
  { value: 'volume', label: 'Vol', ariaLabel: 'Volume' },
  { value: 'sets', label: 'Sets', ariaLabel: 'Sets' },
  { value: 'time', label: 'Time', ariaLabel: 'Time' },
] as const

/**
 * The period as bars: one per day, week or four-week block, the newest in
 * lime. The bars add up to the headline number above.
 */
export function VolumeBars({ stats, unit, empty }: { stats: PeriodStats; unit: WeightUnit; empty: boolean }) {
  const [chosen, setMetric] = useUiPref<Metric>('stats.barsMetric', 'volume')
  const { window, buckets, totals } = stats
  // Training without external load (bodyweight work, holds) has no volume: show sets, and say why volume is off.
  const unloaded = totals.volumeKg === 0 && totals.sets > 0
  const metric: Metric = unloaded && chosen === 'volume' ? 'sets' : chosen

  // Time reads in minutes while the bars are short, in hours once they are not.
  const longest = buckets.reduce((max, b) => Math.max(max, b.durationSec), 0)
  const timeUnit = longest >= 3 * 3600 ? 'h' : 'min'
  const timeOf = (sec: number) => (timeUnit === 'h' ? sec / 3600 : sec / 60)

  const valueOf = (b: (typeof buckets)[number]) =>
    metric === 'volume' ? convertWeight(b.volumeKg, unit) : metric === 'sets' ? b.sets : timeOf(b.durationSec)
  const unitLabel = metric === 'volume' ? unit : metric === 'sets' ? 'sets' : timeUnit
  const total = metric === 'volume' ? convertWeight(totals.volumeKg, unit) : metric === 'sets' ? totals.sets : timeOf(totals.durationSec)
  // Average over the buckets that fall inside the weeks actually trained.
  const span = Math.min(buckets.length, Math.max(1, Math.round((window.weeks * 7) / window.bucketDays)))
  const average = total / span

  const data = window.buckets.map((bucket, i) => ({
    label: airyLabel(bucketLabel(bucket, window), window.buckets.length),
    title: bucketTitle(bucket),
    value: valueOf(buckets[i]),
  }))
  // The lime bar is the newest one with training in it: today's empty slot is not the point.
  const newest = buckets.reduce((last, bucket, i) => (bucket.workouts > 0 ? i : last), buckets.length - 1)
  const hasData = totals.workouts > 0
  // Bodyweight and timed work has no external load: sessions without a number to chart.
  const flat = hasData && data.every((bar) => bar.value === 0)
  const format = (v: number) => (metric === 'volume' ? formatCompact(v) : formatNumber(v, { maxDecimals: metric === 'time' && timeUnit === 'h' ? 1 : 0 }))

  return (
    <Card data-block="volume-bars">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0" data-stat="bars-total" data-metric={metric} data-value={total}>
          <div className="eyebrow truncate">Average per {bucketUnit(window)}</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <Num
              value={hasData ? average : 0}
              maxDecimals={metric === 'time' && timeUnit === 'h' ? 1 : 0}
              className="display text-2xl leading-none text-fg"
            />
            <span className="unit">{unitLabel}</span>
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
        <BlockHint icon={<ChartNoAxesColumn />} className="mt-4 border-t border-line pt-4">
          Nothing to chart for this measure in this period.
        </BlockHint>
      ) : hasData ? (
        <BarChart
          key={`${window.period}-${metric}`}
          className="mt-2"
          label={`${METRICS.find((m) => m.value === metric)?.ariaLabel} per ${bucketUnit(window)}`}
          data={data}
          unit={unitLabel}
          formatY={format}
          highlight={newest}
          height={176}
        />
      ) : (
        <BlockHint icon={<ChartNoAxesColumn />} className="mt-4 border-t border-line pt-4">
          {empty
            ? 'One bar per week of training: volume, sets or time. The newest week is in lime, so a dip or a jump stands out.'
            : 'No training in this period. Pick a longer one to see the bars.'}
        </BlockHint>
      )}
      {unloaded ? <p className="mt-2 text-xs text-fg-2">No external load in this period, so there is no volume to chart.</p> : null}
    </Card>
  )
}
