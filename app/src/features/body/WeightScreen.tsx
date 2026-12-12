import { useVirtualizer } from '@tanstack/react-virtual'
import { Plus, Scale, Target } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useBodyEntries, useGoals, useSettings } from '@/data/hooks'
import { bodyRepo, goalsRepo } from '@/data/repos'
import type { BodyEntry, Day, Goal } from '@/data/types'
import { addDays, dayStart, diffDays } from '@/domain/dates'
import { projectTargetDay, weightTrend, type TrendPoint } from '@/domain/trend'
import { fromDisplayWeight, round, toDisplayWeight } from '@/domain/units'
import { useUiPref } from '@/state'
import { Button, Card, EmptyState, IconButton, NumberPad, Screen, SectionHeader, SegmentedControl, Skeleton, SkeletonGroup, SkeletonRow, Stat, SwipeRow, haptics, toast, useScreenScroll, useToday } from '@/ui'
import { formatCount, formatDate, formatNumber, formatRelativeDay } from '@/ui/format'
import { CaptionUnit, Change, Fact } from './components/parts'
import { monthTick } from './components/monthTick'
import { TrendChart } from './components/TrendChart'
import { WeightPad } from './components/WeightPad'

type Range = '1m' | '3m' | '6m' | '1y' | 'all'
const RANGE_DAYS: Record<Range, number | undefined> = { '1m': 30, '3m': 90, '6m': 180, '1y': 365, all: undefined }
const RANGES: { value: Range; label: string }[] = [
  { value: '1m', label: '1M' },
  { value: '3m', label: '3M' },
  { value: '6m', label: '6M' },
  { value: '1y', label: '1Y' },
  { value: 'all', label: 'All' },
]

type Row = { kind: 'month'; id: string; label: string } | { kind: 'entry'; id: string; entry: BodyEntry; trend: number | undefined; change: number | undefined }

/** `/body/weight`: quick logging, the scale readings under their smoothed trend, and the log. */
export function Component() {
  const unit = useSettings().units.weight
  const today = useToday()
  const entries = useBodyEntries()
  const goals = useGoals()
  const [params] = useSearchParams()
  const [range, setRange] = useUiPref<Range>('body.weight.range', '3m')
  const [pad, setPad] = useState<{ day?: Day; startKg?: number } | null>(params.get('log') ? {} : null)
  const [goalPad, setGoalPad] = useState(false)

  const weights = useMemo(() => (entries ?? []).filter((entry) => entry.weightKg !== undefined), [entries])
  const trend = useMemo(() => weightTrend(weights), [weights])
  const goal = goals?.find((g) => g.kind === 'body_weight' && !g.achievedAt)
  const show = (kg: number) => toDisplayWeight(kg, unit)

  const days = RANGE_DAYS[range]
  const from = days ? addDays(today, -days) : undefined
  const points = useMemo(() => (from ? trend.points.filter((point) => point.day >= from) : trend.points), [trend, from])
  const rangeChange = points.length > 1 ? points[points.length - 1].trend - points[0].trend : undefined

  const last = weights[weights.length - 1]
  const lastInfo = last?.weightKg !== undefined ? { kg: last.weightKg, day: last.day } : undefined
  const todayEntry = weights.find((entry) => entry.day === today)

  return (
    <Screen
      title="Weight"
      eyebrow={weights.length > 0 ? formatCount(weights.length, 'weigh-in') : undefined}
      back="/body"
      actions={
        weights.length > 0 ? (
          <IconButton label={goal ? 'Change the goal weight' : 'Set a goal weight'} onClick={() => setGoalPad(true)}>
            <Target />
          </IconButton>
        ) : undefined
      }
      footer={
        weights.length > 0 ? (
          <Button variant="primary" block leading={<Plus className="size-5" />} onClick={() => setPad({ startKg: (todayEntry ?? last)?.weightKg })}>
            {todayEntry ? 'Update today’s weight' : 'Log weight'}
          </Button>
        ) : undefined
      }
    >
      {entries === undefined ? (
        <SkeletonGroup label="Loading weight" className="flex flex-col gap-5">
          <Skeleton className="h-28 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
          <div>
            {[0, 1, 2, 3].map((i) => (
              <SkeletonRow key={i} />
            ))}
          </div>
        </SkeletonGroup>
      ) : weights.length === 0 ? (
        <EmptyState
          size="page"
          icon={<Scale />}
          title="No weigh-ins yet"
          body="Log your weight most mornings. The trend line smooths out water and scale noise, so you see where it is really heading."
          action={
            <Button variant="primary" leading={<Plus className="size-5" />} onClick={() => setPad({})}>
              Log weight
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-5 pb-2">
          <Card variant="hero" padding="lg">
            <div className="flex items-start justify-between gap-3">
              <Stat
                label="Trend"
                size="xl"
                value={trend.trendKg !== undefined ? show(trend.trendKg) : undefined}
                unit={unit}
                format={{ decimals: 1 }}
                delta={trend.ratePerWeekKg !== undefined ? { value: show(trend.ratePerWeekKg), unit: ` ${unit} / wk`, good: 'neutral', decimals: 2 } : undefined}
              />
              {lastInfo ? (
                <div className="shrink-0 pt-0.5 text-right">
                  <div className="tick">Scale · {formatRelativeDay(lastInfo.day)}</div>
                  <div className="display mt-1 text-2xl leading-none text-fg">
                    {formatNumber(show(lastInfo.kg), { decimals: 1 })}
                    <span className="unit ml-1">{unit}</span>
                  </div>
                </div>
              ) : null}
            </div>
          </Card>

          <Card padding="md">
            <SegmentedControl size="sm" block mono label="Range" value={range} onChange={setRange} options={RANGES} />
            {points.length > 1 ? (
              <TrendChart
                className="mt-2"
                height={230}
                area
                label={`Body weight, ${RANGES.find((r) => r.value === range)?.label} range: scale readings and their smoothed trend`}
                unit={unit}
                formatY={(value) => formatNumber(value, { decimals: 1 })}
                formatX={days && days <= 180 ? (x) => formatDate(x, 'short') : monthTick}
                formatReadoutX={(x) => formatDate(x, 'medium')}
                target={goal ? { value: show(goal.targetValue), label: `Goal ${formatNumber(show(goal.targetValue), { maxDecimals: 1 })}`, unit } : undefined}
                series={[
                  { id: 'trend', label: 'Trend', data: points.map((point) => ({ x: dayStart(point.day), y: show(point.trend) })) },
                  { id: 'scale', label: 'Scale', muted: true, line: false, dots: true, data: points.map((point) => ({ x: dayStart(point.day), y: show(point.value) })) },
                ]}
              />
            ) : (
              <p className="mt-4 text-sm text-fg-2">{points.length === 1 ? 'One weigh-in in this range. The trend appears from the second.' : 'No weigh-ins in this range.'}</p>
            )}
            <div className="dotted-x mt-4" />
            <div className="mt-4 grid grid-cols-3 gap-3">
              <Fact
                label="This range"
                value={<Change value={rangeChange !== undefined ? show(rangeChange) : undefined} className="display font-semibold" />}
                unit={unit}
                sub={points.length > 1 ? `${formatCount(diffDays(points[0].day, points[points.length - 1].day), 'day')}` : undefined}
              />
              <Fact
                label="Per week"
                value={<Change value={trend.ratePerWeekKg !== undefined ? show(trend.ratePerWeekKg) : undefined} decimals={2} className="display font-semibold" />}
                unit={unit}
                sub="Last 14 days"
              />
              <GoalFact goal={goal} trend={trend.trendKg} rate={trend.ratePerWeekKg} today={today} unit={unit} onPress={() => setGoalPad(true)} />
            </div>
          </Card>

          <Log weights={weights} points={trend.points} unit={unit} onEdit={(entry) => setPad({ day: entry.day, startKg: entry.weightKg })} />
        </div>
      )}

      <WeightPad open={pad !== null} onOpenChange={(open) => !open && setPad(null)} day={pad?.day} startKg={pad?.startKg ?? lastInfo?.kg} last={lastInfo} />
      <GoalPad open={goalPad} onOpenChange={setGoalPad} goal={goal} currentKg={trend.trendKg ?? lastInfo?.kg} />
    </Screen>
  )
}

function GoalFact({ goal, trend, rate, today, unit, onPress }: { goal: Goal | undefined; trend: number | undefined; rate: number | undefined; today: Day; unit: 'kg' | 'lb'; onPress: () => void }) {
  const show = (kg: number) => toDisplayWeight(kg, unit)
  let sub: string
  if (!goal) sub = 'Tap to set'
  else if (trend === undefined) sub = 'No trend yet'
  else if (Math.abs(goal.targetValue - trend) < 0.1) sub = 'Reached'
  else {
    const eta = rate !== undefined ? projectTargetDay(trend, goal.targetValue, rate, today) : undefined
    sub = `${formatNumber(Math.abs(show(goal.targetValue - trend)), { decimals: 1 })} ${unit} to go${eta ? ` · ${formatDate(eta, 'auto')}` : ''}`
  }
  return (
    <button
      type="button"
      className="press -m-1.5 rounded-sm p-1.5 text-left active:bg-white/6"
      onClick={() => {
        haptics.tap()
        onPress()
      }}
    >
      <Fact label="Goal" value={goal ? formatNumber(show(goal.targetValue), { maxDecimals: 1 }) : '–'} unit={goal ? unit : undefined} sub={sub} />
    </button>
  )
}

/** Set, change or clear the goal weight. An empty value removes the goal. */
function GoalPad({ open, onOpenChange, goal, currentKg }: { open: boolean; onOpenChange: (open: boolean) => void; goal: Goal | undefined; currentKg: number | undefined }) {
  const unit = useSettings().units.weight
  const [typed, setTyped] = useState<number | null>(null)
  const [wasOpen, setWasOpen] = useState(false)
  // Each opening starts from the goal on record.
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setTyped(goal ? round(toDisplayWeight(goal.targetValue, unit), 1) : null)
  }

  const save = () => {
    const work = async () => {
      if (typed === null || typed === 0) {
        if (goal) {
          await goalsRepo.remove(goal.id)
          toast('Goal weight removed')
        }
        return
      }
      const targetValue = fromDisplayWeight(typed, unit)
      if (targetValue < 20 || targetValue > 350) {
        toast.warning('That does not look like a body weight', { description: 'The goal was not changed.' })
        return
      }
      if (goal) await goalsRepo.update(goal.id, { targetValue })
      else await goalsRepo.create({ kind: 'body_weight', title: 'Body weight', targetValue, startValue: currentKg })
      toast.success('Goal weight saved')
    }
    void work().catch(() => toast.error('The goal could not be saved'))
  }

  return (
    <NumberPad
      open={open}
      onOpenChange={onOpenChange}
      label="Goal weight"
      unit={unit}
      value={typed}
      onChange={setTyped}
      step={0.5}
      decimals={1}
      max={unit === 'kg' ? 350 : 770}
      hint={goal ? 'Clear the value to remove the goal' : 'Drawn as a line on the chart'}
      onDone={save}
    />
  )
}

/** Every weigh-in, newest first, virtualised: years of daily readings stay smooth. */
function Log({ weights, points, unit, onEdit }: { weights: BodyEntry[]; points: TrendPoint[]; unit: 'kg' | 'lb'; onEdit: (entry: BodyEntry) => void }) {
  const scrollRef = useScreenScroll()
  const listRef = useRef<HTMLDivElement>(null)
  const [offset, setOffset] = useState(0)

  const rows = useMemo<Row[]>(() => {
    const trendByDay = new Map(points.map((point) => [point.day, point.trend]))
    const out: Row[] = []
    let month = ''
    for (let i = weights.length - 1; i >= 0; i--) {
      const entry = weights[i]
      const before = weights[i - 1]
      if (entry.day.slice(0, 7) !== month) {
        month = entry.day.slice(0, 7)
        out.push({ kind: 'month', id: `month-${month}`, label: formatDate(entry.day, 'month') })
      }
      out.push({
        kind: 'entry',
        id: entry.id,
        entry,
        trend: trendByDay.get(entry.day),
        change: before?.weightKg !== undefined && entry.weightKg !== undefined ? entry.weightKg - before.weightKg : undefined,
      })
    }
    return out
  }, [weights, points])

  // Where the list starts inside the screen's scroll area.
  useLayoutEffect(() => {
    const list = listRef.current
    const scroller = scrollRef.current
    if (!list || !scroller) return
    const measure = () => setOffset(list.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(scroller.firstElementChild ?? scroller)
    return () => observer.disconnect()
  }, [scrollRef])

  // TanStack Virtual returns functions that cannot be memoised; nothing here memoises them.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (index) => (rows[index].kind === 'month' ? 36 : 60),
    getItemKey: (index) => rows[index].id,
    overscan: 8,
    scrollMargin: offset,
  })

  const remove = (entry: BodyEntry) => {
    const { weightKg, day, ts } = entry
    void bodyRepo.clearWeight(entry.id).then(() => {
      if (weightKg === undefined) return
      toast.undo(`Weigh-in of ${formatDate(day, 'short')} deleted`, () => void bodyRepo.logWeight(weightKg, { day, ts }))
    })
  }

  return (
    <section>
      <SectionHeader eyebrow="Log" trailing={<span className="tick">Tap to edit · swipe to delete</span>} />
      <div ref={listRef} className="relative" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((item) => {
          const row = rows[item.index]
          return (
            <div key={item.key} className="absolute inset-x-0 top-0" style={{ height: item.size, transform: `translateY(${item.start - offset}px)` }}>
              {row.kind === 'month' ? (
                <div className="tick flex h-full items-end pb-1.5">{row.label}</div>
              ) : (
                <SwipeRow onDelete={() => remove(row.entry)} className="border-b border-line">
                  <button
                    type="button"
                    className="flex h-[59px] w-full items-center gap-3 bg-ground text-left transition-colors duration-(--dur-base) ease-out active:bg-surface-2"
                    onClick={() => {
                      haptics.tap()
                      onEdit(row.entry)
                    }}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-medium text-fg">{formatDate(row.entry.day, 'weekday')}</span>
                      <span className="tick mt-0.5 block">
                        Trend {row.trend !== undefined ? formatNumber(toDisplayWeight(row.trend, unit), { decimals: 1 }) : '–'}
                        {row.trend !== undefined ? <CaptionUnit className="ml-1">{unit}</CaptionUnit> : null}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end">
                      <span className="text-base font-semibold text-fg tabular-nums">
                        {formatNumber(row.entry.weightKg !== undefined ? toDisplayWeight(row.entry.weightKg, unit) : undefined, { decimals: 1 })}
                        <span className="unit ml-1">{unit}</span>
                      </span>
                      <span className="mt-0.5 text-xs">
                        <Change value={row.change !== undefined ? toDisplayWeight(row.change, unit) : undefined} unit={` ${unit}`} />
                      </span>
                    </span>
                  </button>
                </SwipeRow>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
