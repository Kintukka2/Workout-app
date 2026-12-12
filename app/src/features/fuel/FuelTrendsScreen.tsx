import { ChartNoAxesColumn, Plus } from 'lucide-react'
import { useCallback, useMemo, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useBodyEntries, useDailyIntake, useSettings } from '@/data/hooks'
import type { Day } from '@/data/types'
import { addDays, lastDays } from '@/domain/dates'
import { weightTrend } from '@/domain/trend'
import { toDisplayEnergy, toDisplayWeight } from '@/domain/units'
import { useUiPref } from '@/state'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { EmptyState } from '@/ui/EmptyState'
import { formatDate, formatEnergy, formatGrams, formatNumber, formatWeight, unitLabel } from '@/ui/format'
import { Screen } from '@/ui/Screen'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { Stat, type StatDelta } from '@/ui/Stat'
import { useToday } from '@/ui/useToday'
import { DayPanelsChart, type DayPanel } from './charts/DayPanelsChart'
import { useKeep, useTargetsLookup } from './lib/hooks'
import { bridgeGaps, byDay, daysOnTarget, intakeAverage, rollingMean } from './lib/insights'
import { addFoodPath } from './lib/meals'
import { energyLabel, energyValue, formatProteinRate } from './lib/units'
import { useExpenditure } from './lib/useExpenditure'

type Range = '7' | '30'

/** `/fuel/trends`: seven and thirty days of energy and protein against target, and intake against the weight trend. */
export function Component() {
  const today = useToday()
  const { units } = useSettings()
  const [range, setRange] = useUiPref<Range>('fuel.trendsRange', '7')
  const span = range === '30' ? 30 : 7
  const days = useMemo(() => lastDays(span, today), [span, today])
  const from = days[0] as Day

  // Six extra days of intake feed the seven-day mean; two months of weight settle the trend line.
  const intake = useKeep(useDailyIntake({ from: addDays(from, -6), to: today }))
  const body = useKeep(useBodyEntries({ from: addDays(from, -60), to: today }))
  const lookup = useTargetsLookup(useMemo(() => ({ from, to: today }), [from, today]))
  const expenditure = useExpenditure(today)

  const formatTick = useCallback((day: Day) => (span === 7 ? formatDate(day, 'weekday').slice(0, 3) : formatDate(day, 'short')), [span])
  const formatDay = useCallback((day: Day) => formatDate(day, 'weekday'), [])

  const model = useMemo(() => {
    if (!intake || !body || !lookup) return undefined
    const energy = (kcal: number | null) => (kcal == null ? null : toDisplayEnergy(kcal, units.energy))
    const kcal = byDay(days, intake, (row) => row.day, (row) => (row.totals.kcal > 0 ? row.totals.kcal : undefined))
    const kcalTarget = days.map((day) => lookup(day)?.kcal ?? null)
    const protein = byDay(days, intake, (row) => row.day, (row) => (row.totals.kcal > 0 ? row.totals.proteinG : undefined))
    const proteinTarget = days.map((day) => lookup(day)?.proteinG ?? null)

    // Averages leave today out: it is still being logged.
    const full = { from, to: addDays(today, -1) }
    const average = intakeAverage(intake, full, (day) => lookup(day)?.kcal)
    const proteinTargets = intake.filter((row) => row.day >= full.from && row.day <= full.to && row.totals.kcal > 0).map((row) => lookup(row.day)?.proteinG).filter((g): g is number => g !== undefined)
    const proteinTargetMean = proteinTargets.length > 0 ? proteinTargets.reduce((sum, g) => sum + g, 0) / proteinTargets.length : undefined
    const complete = (values: (number | null)[]) => values.map((value, i) => (days[i] === today ? null : value))

    const extended = lastDays(span + 6, today)
    const mean = rollingMean(byDay(extended, intake, (row) => row.day, (row) => (row.totals.kcal > 0 ? row.totals.kcal : undefined)).map((value, i) => (extended[i] === today ? null : value)), 7, 3).slice(6)

    const trend = weightTrend(body)
    const inRange = trend.points.filter((point) => point.day >= from)
    const weights = byDay(days, inRange, (point) => point.day, (point) => toDisplayWeight(point.value, units.weight))
    // The trend is a continuous line: days without a weigh-in sit between the days that have one.
    const weightLine = bridgeGaps(byDay(days, inRange, (point) => point.day, (point) => toDisplayWeight(point.trend, units.weight)))
    const firstTrend = inRange[0]?.trend
    const lastTrend = inRange[inRange.length - 1]?.trend
    const maintenance = expenditure?.measured.result?.tdeeKcal ?? expenditure?.formulaKcal

    return {
      kcal: kcal.map(energy),
      kcalTarget: kcalTarget.map(energy),
      protein,
      proteinTarget,
      average,
      proteinTargetMean,
      energyOnTarget: daysOnTarget(complete(kcal), kcalTarget),
      proteinOnTarget: daysOnTarget(complete(protein), proteinTarget),
      mean: mean.map(energy),
      maintenance,
      maintenanceMeasured: Boolean(expenditure?.measured.result),
      weights,
      weightLine,
      weightChangeKg: firstTrend !== undefined && lastTrend !== undefined && inRange.length > 1 ? lastTrend - firstTrend : undefined,
      latestTrendKg: lastTrend,
      hasIntake: kcal.some((value) => value != null),
      hasWeight: inRange.length > 0,
    }
  }, [intake, body, lookup, expenditure, days, from, today, span, units.energy, units.weight])

  const tag = range === '30' ? '30D' : '7D'
  const eUnit = energyLabel(units.energy)

  return (
    <Screen
      title="Trends"
      eyebrow="Fuel"
      back="/fuel"
      subheader={
        <SegmentedControl
          label="Range"
          mono
          value={range}
          onChange={setRange}
          options={[
            { value: '7', label: '7D', ariaLabel: 'Seven days' },
            { value: '30', label: '30D', ariaLabel: 'Thirty days' },
          ]}
        />
      }
    >
      {model === undefined ? (
        <SkeletonGroup label="Loading trends" className="flex flex-col gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-lg border border-line bg-surface-1 p-4">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="mt-3 h-9 w-32" />
              <Skeleton className="mt-5 h-36" />
            </div>
          ))}
        </SkeletonGroup>
      ) : !model.hasIntake && !model.hasWeight ? (
        <EmptyState
          size="page"
          icon={<ChartNoAxesColumn />}
          title="Nothing to chart yet"
          body={`Energy and protein against target, and intake against your weight trend, over ${span} days. Log what you eat and it fills in.`}
          action={
            <Button asChild variant="primary" leading={<Plus className="size-5" />}>
              <Link to={addFoodPath(today)}>Add food</Link>
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-4 pb-2" data-fuel="trends" data-range={range}>
          <Card padding="md" data-chart="energy">
            <Stat
              label={`Energy · ${tag}`}
              value={model.average ? energyValue(model.average.kcal, units.energy) : null}
              unit={`${eUnit} a day`}
              delta={targetDelta(model.average?.kcal, model.average?.targetKcal, (kcal) => formatEnergy(kcal, units.energy))}
            />
            <DayPanelsChart
              className="mt-2"
              label={`Energy eaten each day against the target, last ${span} days`}
              days={days}
              formatTick={formatTick}
              formatDay={formatDay}
              panels={[
                {
                  id: 'energy',
                  height: 132,
                  unit: eUnit,
                  formatY: (value) => formatNumber(value),
                  series: [
                    { id: 'eaten', label: 'Eaten', kind: 'bars', values: model.kcal, tone: 'amber' },
                    { id: 'target', label: 'Target', kind: 'step', values: model.kcalTarget },
                  ],
                },
              ]}
            />
            <Caption>{onTargetText(model.energyOnTarget)}</Caption>
          </Card>

          <Card padding="md" data-chart="protein">
            <Stat
              label={`Protein · ${tag}`}
              value={model.average ? Math.round(model.average.proteinG) : null}
              unit="g a day"
              delta={targetDelta(model.average?.proteinG, model.proteinTargetMean, (grams) => formatGrams(grams, { maxDecimals: 0 }))}
            />
            <DayPanelsChart
              className="mt-2"
              label={`Protein eaten each day against the target, last ${span} days`}
              days={days}
              formatTick={formatTick}
              formatDay={formatDay}
              panels={[
                {
                  id: 'protein',
                  height: 132,
                  unit: 'g',
                  formatY: (value) => formatNumber(value),
                  series: [
                    { id: 'eaten', label: 'Eaten', kind: 'bars', values: model.protein, tone: 'amber' },
                    { id: 'target', label: 'Target', kind: 'step', values: model.proteinTarget },
                  ],
                },
              ]}
            />
            <Caption>
              {onTargetText(model.proteinOnTarget)}
              {model.average && expenditure?.weightKg ? ` Average ${formatProteinRate(model.average.proteinG / expenditure.weightKg, units.weight)}.` : ''}
            </Caption>
          </Card>

          <Card padding="md" data-chart="balance">
            <Stat
              label={`Weight trend · ${tag}`}
              value={model.weightChangeKg !== undefined ? toDisplayWeight(model.weightChangeKg, units.weight) : null}
              unit={unitLabel(units.weight)}
              format={{ decimals: 1, sign: true }}
            />
            <DayPanelsChart
              className="mt-2"
              label={`Energy intake against the body-weight trend, last ${span} days`}
              days={days}
              formatTick={formatTick}
              formatDay={formatDay}
              panels={balancePanels(model, eUnit, unitLabel(units.weight), units.energy, units.weight)}
            />
            <Caption>
              {model.maintenance !== undefined
                ? `Eating above the dashed line (${formatEnergy(model.maintenance, units.energy)}, ${model.maintenanceMeasured ? 'measured from your log' : 'a formula estimate'}) pushes the weight trend up; below it, down.`
                : 'With an expenditure estimate, a dashed line shows where intake holds weight steady.'}
              {!model.hasWeight ? ' Log your weight on most mornings to see it here.' : ''}
            </Caption>
          </Card>
        </div>
      )}
    </Screen>
  )
}

type Model = {
  mean: (number | null)[]
  maintenance: number | undefined
  weights: (number | null)[]
  weightLine: (number | null)[]
  hasWeight: boolean
  latestTrendKg: number | undefined
  average: { kcal: number } | undefined
}

/** Intake above, weight below, on one day axis. Two panels, each with its own scale. */
function balancePanels(model: Model, energyUnitLabel: string, weightUnitLabel: string, energyUnit: 'kcal' | 'kJ', weightUnit: 'kg' | 'lb'): DayPanel[] {
  const panels: DayPanel[] = [
    {
      id: 'intake',
      title: 'Intake · 7-day mean',
      ...(model.average ? { figure: formatEnergy(model.average.kcal, energyUnit) } : {}),
      height: 96,
      unit: energyUnitLabel,
      domain: 'auto',
      formatY: (value) => formatNumber(value),
      series: [
        { id: 'mean', label: 'Intake, 7-day mean', kind: 'line', values: model.mean, tone: 'amber', area: true },
        ...(model.maintenance !== undefined
          ? [{ id: 'maintenance', label: 'Maintenance', kind: 'step' as const, values: model.mean.map(() => toDisplayEnergy(model.maintenance as number, energyUnit)) }]
          : []),
      ],
    },
  ]
  if (model.hasWeight) {
    panels.push({
      id: 'weight',
      title: 'Body weight',
      ...(model.latestTrendKg !== undefined ? { figure: formatWeight(model.latestTrendKg, weightUnit, { maxDecimals: 1 }) } : {}),
      height: 96,
      unit: weightUnitLabel,
      domain: 'auto',
      formatY: (value) => formatNumber(value, { decimals: 1 }),
      series: [
        { id: 'weighins', label: 'Weigh-ins', kind: 'dots', values: model.weights },
        { id: 'trend', label: 'Weight trend', kind: 'line', values: model.weightLine, tone: 'accent' },
      ],
    })
  }
  return panels
}

/**
 * The average against the average target, as a percentage change, naming the target with its unit (`formatTarget`).
 * No colour: over or under is not good or bad by itself.
 */
function targetDelta(value: number | undefined, target: number | undefined, formatTarget: (target: number) => string): StatDelta | undefined {
  if (value === undefined || target === undefined || !(target > 0)) return undefined
  return { value: ((value - target) / target) * 100, unit: '%', label: `vs target of ${formatTarget(target)}`, good: 'neutral', decimals: 0 }
}

function onTargetText({ on, of }: { on: number; of: number }): string {
  if (of === 0) return 'No full day with both a log and a target yet.'
  return `Within 10% of target on ${on} of ${of} logged ${of === 1 ? 'day' : 'days'}.`
}

function Caption({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-xs text-pretty text-fg-2">{children}</p>
}

