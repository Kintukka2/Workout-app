import { ArrowDownRight, ArrowUpRight, Check, Minus } from 'lucide-react'
import type { WeekStreak } from '@/domain/streaks'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { convertWeight, formatCount, formatDayRange, formatPercent, formatWeight, type WeightUnit } from '@/ui/format'
import { Num } from '@/ui/Num'
import type { VolumeVerdict, WeekDay, WeekSummary } from '../week'
import { CardHead, CardLink, cardPress, CardSkeleton, Meter } from './parts'

/** Tallest and shortest bar of a trained day, pixels. */
const BAR_MAX = 34
const BAR_MIN = 8

export interface WeekCardProps {
  week: WeekSummary | undefined
  streak: WeekStreak | undefined
  unit: WeightUnit
}

/**
 * The training week: a strip of its seven days with a bar for each day
 * trained, days trained against the weekly goal, and volume against last week.
 *
 * The lime of the card is the day bars. The goal and the volume are off-white:
 * the goal is counted, not charted, and volume against last week is a fact
 * with no goal behind it, so nothing about it is coloured.
 */
export function WeekCard({ week, streak, unit }: WeekCardProps) {
  if (!week) return <CardSkeleton height={228} label="Loading the week" />
  const goalMet = week.remaining === 0

  return (
    <Card padding="lg" className={cardPress}>
      <CardLink to="/history" label="Open workout history" />
      <CardHead eyebrow={`This week · ${formatDayRange(week.weekStart, week.weekEnd)}`} action="History" />

      <ol className="mt-4 grid grid-cols-7" aria-label="Days of this week">
        {week.days.map((day, i) => (
          <DayColumn key={day.day} day={day} max={week.maxDaySets} index={i} />
        ))}
      </ol>

      <div className="mt-4 grid grid-cols-2 gap-5 border-t border-line pt-4">
        <div className="min-w-0">
          <div className="eyebrow">Days trained</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <Num value={week.sessions} className="display text-3xl leading-none text-fg" />
            <span className="unit">/ {week.target}</span>
          </div>
          <div aria-hidden className="mt-2.5 flex gap-1">
            {Array.from({ length: week.target }, (_, i) => (
              <span key={i} className={cn('h-1 min-w-0 flex-1 rounded-full', i < week.sessions ? 'bg-fg' : 'bg-surface-4')} />
            ))}
          </div>
          <p className="mt-2 flex items-start gap-1 text-xs text-fg-2">
            {goalMet ? <Check aria-hidden className="mt-px size-3.5 shrink-0 text-mint" strokeWidth={2.5} /> : null}
            <span className="min-w-0 text-pretty">
              {goalMet ? 'Goal met' : `${week.remaining} to go`}
              {streak && streak.current >= 2 ? ` · ${streak.current}-week streak` : ''}
            </span>
          </p>
        </div>

        <div className="min-w-0">
          <div className="eyebrow">Volume</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <Num value={convertWeight(week.volumeKg, unit)} className="display text-3xl leading-none text-fg" />
            <span className="unit">{unit}</span>
          </div>
          <Meter value={week.shareOfLastWeek ?? 0} tone="neutral" className="mt-2.5" />
          <Verdict verdict={week.verdict} unit={unit} />
        </div>
      </div>
    </Card>
  )
}

function DayColumn({ day, max, index }: { day: WeekDay; max: number; index: number }) {
  const trained = day.workouts > 0
  const height = trained ? Math.round(BAR_MIN + (BAR_MAX - BAR_MIN) * Math.min(1, day.sets / max)) : 0
  const summary = trained
    ? `${formatCount(day.sets, 'set')}${day.workouts > 1 ? ` in ${day.workouts} workouts` : ''}`
    : day.isFuture
      ? 'to come'
      : day.isToday
        ? 'not trained yet'
        : 'rest'
  return (
    <li className="flex flex-col items-center gap-1.5" aria-label={`${day.name} ${day.date}${day.isToday ? ', today' : ''}: ${summary}`}>
      <span aria-hidden className="tick">
        {day.letter}
      </span>
      <span aria-hidden className="flex items-end justify-center" style={{ height: BAR_MAX }}>
        {trained ? (
          <span
            className="w-2 origin-bottom animate-grow-y rounded-full bg-accent"
            style={{ height, animationDelay: `${120 + index * 40}ms` }}
          />
        ) : (
          <span
            className={cn(
              'mb-0.5 size-1.5 rounded-full',
              day.isToday ? 'border border-fg-2' : day.isFuture ? 'bg-surface-4' : 'bg-fg-3/70',
            )}
          />
        )}
      </span>
      <span
        aria-hidden
        className={cn(
          'grid size-7 place-items-center rounded-full text-sm tabular-nums',
          day.isToday ? 'bg-fg font-semibold text-ink' : 'text-fg-2',
        )}
      >
        {day.date}
      </span>
    </li>
  )
}

/** Volume against last week, in words: the bar above shows the share, this says whether the pace is ahead. */
function Verdict({ verdict, unit }: { verdict: VolumeVerdict; unit: WeightUnit }) {
  const weight = (kg: number): string => formatWeight(Math.abs(kg), unit, { maxDecimals: 0 })
  let Icon: typeof Minus | undefined
  let text: string
  switch (verdict.kind) {
    case 'no_baseline':
      text = 'No workouts last week'
      break
    case 'not_started':
      text = `Last week ${weight(verdict.lastWeekKg)}`
      break
    case 'beaten':
      Icon = ArrowUpRight
      text = verdict.fraction < 0.005 ? 'Level with last week' : `${formatPercent(verdict.fraction * 100)} over last week`
      break
    case 'ahead':
      Icon = ArrowUpRight
      text = `${weight(verdict.differenceKg)} ahead of last week's pace`
      break
    case 'behind':
      Icon = ArrowDownRight
      text = `${weight(verdict.differenceKg)} behind last week's pace`
      break
    case 'level':
      Icon = Minus
      text = "Level with last week's pace"
      break
  }
  return (
    <p className="mt-2 flex items-start gap-1 text-xs text-fg-2">
      {Icon ? <Icon aria-hidden className="mt-px size-3.5 shrink-0" strokeWidth={2.25} /> : null}
      <span className="min-w-0 text-pretty">{text}</span>
    </p>
  )
}
