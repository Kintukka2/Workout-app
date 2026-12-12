import { ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useDailyIntake, useSettings } from '@/data/hooks'
import type { Day, Macros } from '@/data/types'
import { Card } from '@/ui/Card'
import { formatCount, formatEnergy, formatPercent, formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { Num } from '@/ui/Num'
import { Skeleton } from '@/ui/Skeleton'
import { StatusPill } from '@/ui/StatusPill'
import { ADAPTIVE_NEEDS, CONFIDENCE_LABELS } from '../lib/expenditure'
import { useTargetsLookup } from '../lib/hooks'
import { fullDaysWindow, intakeAverage, proteinPerKg } from '../lib/insights'
import type { DayTargets } from '../lib/plan'
import { energyLabel, energyValue, formatProteinRate, proteinRateLabel, proteinRateValue } from '../lib/units'
import type { Expenditure } from '../lib/useExpenditure'
import { CONFIDENCE_TONES, ExpenditureSheet } from '../sheets/ExpenditureSheet'

export interface InsightsProps {
  /** The selected day. */
  day: Day
  today: Day
  totals: Macros
  targets: DayTargets | null
  /** Body weight on the selected day, kg. */
  weightKg: number | null | undefined
  expenditure: Expenditure | undefined
}

/**
 * Three readings on top of the diary: protein per unit of body weight, the
 * seven-day average against target, and the measured energy expenditure with
 * how it is worked out.
 */
export function Insights({ day, today, totals, targets, weightKg, expenditure }: InsightsProps) {
  const { units } = useSettings()
  const [sheetOpen, setSheetOpen] = useState(false)

  const window = useMemo(() => fullDaysWindow(day, today), [day, today])
  const intake = useDailyIntake(window)
  const lookup = useTargetsLookup(window)
  const average = useMemo(
    () => (intake && lookup ? (intakeAverage(intake, window, (d) => lookup(d)?.kcal) ?? null) : undefined),
    [intake, lookup, window],
  )

  const weight = weightKg ?? expenditure?.weightKg
  const protein = proteinPerKg(totals.proteinG, weight)
  const proteinTarget = targets && weight ? targets.proteinG / weight : undefined

  const result = expenditure?.measured.result
  const shownKcal = result?.tdeeKcal ?? expenditure?.formulaKcal

  return (
    <div className="flex flex-col gap-3" data-fuel="insights">
      <div className="grid grid-cols-2 gap-3">
        <Card padding="md" data-insight="protein">
          <div className="eyebrow truncate">Protein</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            {protein === undefined ? (
              <span className="display text-3xl leading-none text-fg-3">–</span>
            ) : (
              <Num value={proteinRateValue(protein, units.weight)} decimals={units.weight === 'lb' ? 2 : 1} className="display text-3xl leading-none text-fg" />
            )}
            <span className="unit">{proteinRateLabel(units.weight)}</span>
          </div>
          <p className="mt-2 text-xs text-pretty text-fg-2">
            {weight
              ? `${proteinTarget !== undefined ? `Target ${formatProteinRate(proteinTarget, units.weight, false)} · ` : ''}at ${formatWeight(weight, units.weight, { maxDecimals: 1 })}`
              : 'Log a body weight to see protein per kilogram.'}
          </p>
        </Card>

        <Card asChild interactive padding="md" data-insight="average">
          <Link to="/fuel/trends" onClick={() => haptics.tap()}>
            <div className="flex items-center justify-between gap-2">
              <span className="eyebrow truncate">7-day average</span>
              <ChevronRight aria-hidden className="-mr-1 size-4 shrink-0 text-fg-3" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              {average === undefined ? (
                <Skeleton className="h-9 w-20" />
              ) : average === null ? (
                <span className="display text-3xl leading-none text-fg-3">–</span>
              ) : (
                <Num value={energyValue(average.kcal, units.energy)} className="display text-3xl leading-none text-fg" />
              )}
              <span className="unit">{energyLabel(units.energy)}</span>
            </div>
            <p className="mt-2 text-xs text-pretty text-fg-2">
              {average
                ? `${average.ratio !== undefined ? `${formatPercent(average.ratio * 100)} of target · ` : ''}${average.loggedDays} of ${average.windowDays} days logged`
                : 'Nothing logged in the last seven full days.'}
            </p>
          </Link>
        </Card>
      </div>

      <Card asChild interactive padding="md" data-insight="expenditure">
        <button
          type="button"
          className="w-full"
          onClick={() => {
            haptics.tap()
            setSheetOpen(true)
          }}
        >
          <div className="flex min-h-6 items-center justify-between gap-3">
            <span className="eyebrow truncate">Energy expenditure</span>
            {result ? (
              <StatusPill tone={CONFIDENCE_TONES[result.confidence]}>{CONFIDENCE_LABELS[result.confidence]}</StatusPill>
            ) : expenditure?.formulaKcal !== undefined ? (
              <StatusPill variant="outline">Formula estimate</StatusPill>
            ) : null}
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            {expenditure === undefined ? (
              <Skeleton className="h-9 w-24" />
            ) : shownKcal === undefined ? (
              <span className="display text-3xl leading-none text-fg-3">–</span>
            ) : (
              <Num value={energyValue(shownKcal, units.energy)} className="display text-3xl leading-none text-fg" />
            )}
            <span className="unit">{energyLabel(units.energy)} / day</span>
          </div>
          <p className="mt-2 text-sm text-pretty text-fg-2">
            {expenditure === undefined
              ? ' '
              : result
                ? `You ate ${formatEnergy(result.averageIntakeKcal, units.energy)} a day over ${formatCount(result.intakeDays, 'logged day')} while your weight ${
                    Math.abs(result.weightChangeKgPerWeek) < 0.02
                      ? 'held steady'
                      : `${result.weightChangeKgPerWeek > 0 ? 'rose' : 'fell'} ${formatWeight(Math.abs(result.weightChangeKgPerWeek), units.weight, { maxDecimals: 2 })} a week`
                  }.`
                : `A measured estimate needs ${ADAPTIVE_NEEDS.intakeDays} logged days and ${ADAPTIVE_NEEDS.weighIns} weigh-ins over ${ADAPTIVE_NEEDS.spanDays} days. So far: ${formatCount(
                    expenditure.measured.progress.intakeDays,
                    'day',
                  )}, ${formatCount(expenditure.measured.progress.weighIns, 'weigh-in')}.`}
          </p>
          <span className="mt-3 flex items-center gap-0.5 text-sm font-medium text-fg">
            How this is worked out
            <ChevronRight aria-hidden className="size-4 text-fg-3" />
          </span>
        </button>
      </Card>

      {expenditure ? <ExpenditureSheet open={sheetOpen} onOpenChange={setSheetOpen} expenditure={expenditure} /> : null}
    </div>
  )
}
