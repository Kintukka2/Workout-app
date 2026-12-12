import { ArrowDownRight, ArrowUpRight, ChartSpline } from 'lucide-react'
import type { ReactNode } from 'react'
import type { DailyCheckin, Day } from '@/data/types'
import { dayStart } from '@/domain/dates'
import { Card } from '@/ui/Card'
import { BarChart, Legend, LineChart } from '@/ui/charts'
import { cn } from '@/ui/cn'
import { EmptyState } from '@/ui/EmptyState'
import { formatDate, formatNumber } from '@/ui/format'
import type { Tone } from '@/ui/tone'
import { checkinTrend, formatSleep, joinWords, readingBaseline, type TrendSeries } from '../lib/recovery'

const DAYS = 14

interface TrendCardProps {
  title: string
  /** The latest value, as text, and its unit. */
  value: string
  unit?: string
  /** One line under the value: the average and how it compares. */
  caption: ReactNode
  children: ReactNode
}

function TrendCard({ title, value, unit, caption, children }: TrendCardProps) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="eyebrow">{title}</h3>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="display text-3xl leading-none text-fg">{value}</span>
            {unit ? <span className="unit">{unit}</span> : null}
          </div>
        </div>
        <div className="shrink-0 pt-0.5 text-right text-xs text-fg-2">{caption}</div>
      </div>
      <div className="mt-2">{children}</div>
    </Card>
  )
}

function average(series: TrendSeries, format: (value: number) => string, lowerIsBetter?: boolean): ReactNode {
  if (series.average === undefined) return null
  const change = series.previousAverage === undefined ? undefined : series.average - series.previousAverage
  const direction = change === undefined || Math.abs(change) < 1e-9 ? undefined : change > 0 ? 'up' : 'down'
  const good = direction === undefined || lowerIsBetter === undefined ? undefined : (direction === 'down') === lowerIsBetter
  return (
    <>
      <span className="tick block">14-day average</span>
      <span className="mt-0.5 block font-medium text-fg">{format(series.average)}</span>
      {change !== undefined && direction ? (
        <span className="mt-0.5 flex items-center justify-end gap-1">
          <span className={cn('flex items-center gap-0.5 font-medium', good === undefined ? 'text-fg-2' : good ? 'text-mint' : 'text-coral')}>
            {direction === 'up' ? <ArrowUpRight aria-hidden className="size-3.5" strokeWidth={2.25} /> : <ArrowDownRight aria-hidden className="size-3.5" strokeWidth={2.25} />}
            {format(Math.abs(change))}
            <span className="sr-only">{direction === 'up' ? ' up' : ' down'}</span>
          </span>
          <span>vs 14 d before</span>
        </span>
      ) : null}
    </>
  )
}

export interface TrendCardsProps {
  /** Check-ins covering at least the last 44 days: two windows and the baseline. */
  checkins: readonly DailyCheckin[]
  today: Day
}

/**
 * Fourteen days of sleep, resting heart rate and HRV. Each has its own chart
 * and its own scale; they share the same days, so a short night can be read
 * against the next morning's heart rate.
 */
export function TrendCards({ checkins, today }: TrendCardsProps) {
  const sleep = checkinTrend(checkins, 'sleepHours', today, DAYS)
  const heart = checkinTrend(checkins, 'restingHr', today, DAYS)
  const hrv = checkinTrend(checkins, 'hrvMs', today, DAYS)
  const heartBaseline = readingBaseline(checkins, 'restingHr', today)
  const hrvBaseline = readingBaseline(checkins, 'hrvMs', today)

  const line = (series: TrendSeries, name: string, unit: string, tone: Tone, baseline: number | undefined) => (
    <>
      <LineChart
        label={`${name} over the last ${DAYS} days${baseline ? `, against a baseline of ${Math.round(baseline)} ${unit}` : ''}`}
        data={series.points.map((point) => ({ x: dayStart(point.day), y: point.value }))}
        tone={tone}
        points
        curve="linear"
        height={150}
        yTicks={2}
        unit={unit}
        formatY={(value) => formatNumber(value)}
        formatX={(x) => formatDate(x, 'short')}
        target={baseline ? { value: baseline } : undefined}
      />
      {baseline ? <Legend className="mt-2" items={[{ label: 'Your 30-day baseline', muted: true, dashed: true, mark: 'line', value: `${Math.round(baseline)} ${unit}` }]} /> : null}
    </>
  )

  // The bar that stands out is the latest night that was logged, not an empty today.
  const lastNight = sleep.points.reduce((last, point, index) => (point.value !== null ? index : last), -1)

  const hasSleep = sleep.count >= 2
  const hasHeart = heart.count >= 2
  const hasHrv = hrv.count >= 2
  const missing = [hasSleep ? null : 'sleep', hasHeart ? null : 'resting heart rate', hasHrv ? null : 'HRV'].filter((name): name is string => name !== null)

  if (!hasSleep && !hasHeart && !hasHrv) {
    return (
      <Card padding="none">
        <EmptyState
          icon={<ChartSpline />}
          title="No trends yet"
          body="Sleep, resting heart rate and HRV from your check-ins are charted here once each has two days."
        />
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {hasSleep ? (
        <TrendCard title="Sleep" value={sleep.latest ? formatSleep(sleep.latest.value) : '–'} caption={average(sleep, formatSleep)}>
          <BarChart
            label={`Hours slept on each of the last ${DAYS} nights`}
            data={sleep.points.map((point) => ({ label: formatDate(point.day, 'weekday').slice(0, 1), value: point.value ?? 0, title: formatDate(point.day, 'weekday') }))}
            tone="violet"
            highlight={lastNight >= 0 ? lastNight : false}
            height={150}
            yTicks={2}
            max={10}
            showValue={false}
            formatY={(value) => formatNumber(value, { maxDecimals: 2 })}
            unit="h"
            target={{ value: 8 }}
          />
          {/* Named under the chart, as the baselines of the other two are: a label on the line is drawn in capitals ("8 H") and under the last bar. */}
          <Legend className="mt-2" items={[{ label: 'Usual guide', muted: true, dashed: true, mark: 'line', value: '8 h' }]} />
        </TrendCard>
      ) : null}

      {hasHeart ? (
        <TrendCard title="Resting heart rate" value={heart.latest ? formatNumber(heart.latest.value) : '–'} unit="bpm" caption={average(heart, (value) => `${formatNumber(value, { maxDecimals: 1 })} bpm`, true)}>
          {line(heart, 'Resting heart rate', 'bpm', 'coral', heartBaseline)}
        </TrendCard>
      ) : null}

      {hasHrv ? (
        <TrendCard title="HRV" value={hrv.latest ? formatNumber(hrv.latest.value) : '–'} unit="ms" caption={average(hrv, (value) => `${formatNumber(value, { maxDecimals: 1 })} ms`, false)}>
          {line(hrv, 'HRV', 'ms', 'cyan', hrvBaseline)}
        </TrendCard>
      ) : null}

      {missing.length > 0 ? <p className="px-1 text-xs text-fg-2">Log {joinWords(missing)} in the check-in on two days or more to chart {missing.length === 1 ? 'it' : 'them'} here.</p> : null}
    </div>
  )
}
