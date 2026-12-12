import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useSettings } from '@/data/hooks'
import { ACTIVITY_LEVEL_LABELS, SCAN_SOURCE_LABELS } from '@/data/types'
import { ACTIVITY_FACTORS, type AdaptiveTdee } from '@/domain/nutrition'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/cn'
import { formatCount, formatDate, formatEnergy, formatNumber, formatWeight, MINUS } from '@/ui/format'
import { Sheet } from '@/ui/Sheet'
import { StatusPill } from '@/ui/StatusPill'
import type { Tone } from '@/ui/tone'
import { ADAPTIVE_NEEDS, ADAPTIVE_WINDOW_DAYS, CONFIDENCE_LABELS, CONFIDENCE_NEEDS, RESTING_METHOD_LABELS, storedKcalPerDay } from '../lib/expenditure'
import type { Expenditure } from '../lib/useExpenditure'

export const CONFIDENCE_TONES: Record<AdaptiveTdee['confidence'], Tone> = { high: 'mint', medium: 'neutral', low: 'amber' }

export interface ExpenditureSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  expenditure: Expenditure
  /** Hide the link to the targets screen (when the sheet is opened from it). */
  hideTargetsLink?: boolean
}

/**
 * How the energy-expenditure estimate is derived, step by step, and how far
 * to trust it. The same numbers the diary and the targets screen show.
 */
export function ExpenditureSheet({ open, onOpenChange, expenditure, hideTargetsLink }: ExpenditureSheetProps) {
  const { units } = useSettings()
  const navigate = useNavigate()
  const { measured, resting, formulaKcal, activity } = expenditure
  const result = measured.result
  const energy = (kcal: number) => formatEnergy(kcal, units.energy)

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Energy expenditure"
      description="What you burn in a day, worked out from your own log."
      footer={
        hideTargetsLink ? undefined : (
          <Button
            block
            onClick={() => {
              onOpenChange(false)
              void navigate('/fuel/targets')
            }}
          >
            Review targets
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-6 pt-1">
        {result ? (
          <>
            <section>
              <h3 className="eyebrow mb-1">Measured · last {ADAPTIVE_WINDOW_DAYS} days</h3>
              <dl>
                <Step
                  label="Average intake"
                  value={energy(result.averageIntakeKcal)}
                  note={`${formatCount(result.intakeDays, 'logged day')}. Days without a log are left out, not counted as zero.`}
                />
                <Step
                  label="Weight trend"
                  value={`${formatWeight(result.weightChangeKgPerWeek, units.weight, { sign: true, maxDecimals: 2 })} / week`}
                  note={`A straight line through ${formatCount(result.weighIns, 'weigh-in')} over ${formatCount(result.spanDays, 'day')}, so daily water swings cancel out.`}
                />
                <Step
                  sign={result.weightChangeKgPerWeek >= 0 ? MINUS : '+'}
                  label={result.weightChangeKgPerWeek >= 0 ? 'Stored each day' : 'Drawn from stores each day'}
                  value={energy(Math.abs(storedKcalPerDay(result.weightChangeKgPerWeek)))}
                  note="A kilogram of body weight holds about 7,700 kcal: the weekly change, spread over seven days."
                />
                <Step sign="=" label="Expenditure" value={`${energy(result.tdeeKcal)} / day`} total />
              </dl>
            </section>

            <section>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h3 className="eyebrow">How sure</h3>
                <StatusPill tone={CONFIDENCE_TONES[result.confidence]}>{CONFIDENCE_LABELS[result.confidence]}</StatusPill>
              </div>
              <p className="text-sm text-pretty text-fg-2">
                {CONFIDENCE_NEEDS[result.confidence]} Food that was eaten but not logged makes the number too low; logging whole days and weighing most
                mornings firms it up.
              </p>
            </section>
          </>
        ) : (
          <section>
            <h3 className="eyebrow mb-2">Not enough of a log yet</h3>
            <p className="text-sm text-pretty text-fg-2">
              The measured estimate compares what you eat with how your weight moves. It needs {ADAPTIVE_NEEDS.intakeDays} logged days and{' '}
              {ADAPTIVE_NEEDS.weighIns} weigh-ins spread over {ADAPTIVE_NEEDS.spanDays} days, within the last {ADAPTIVE_WINDOW_DAYS}.
            </p>
            <dl className="mt-3 grid grid-cols-3 gap-2">
              <Progress label="Logged days" value={measured.progress.intakeDays} need={ADAPTIVE_NEEDS.intakeDays} />
              <Progress label="Weigh-ins" value={measured.progress.weighIns} need={ADAPTIVE_NEEDS.weighIns} />
              <Progress label="Days apart" value={measured.progress.spanDays} need={ADAPTIVE_NEEDS.spanDays} />
            </dl>
          </section>
        )}

        <section>
          <h3 className="eyebrow mb-1">{result ? 'Formula, for comparison' : 'Formula estimate'}</h3>
          {resting && formulaKcal !== undefined ? (
            <dl>
              <Step
                label="Resting energy"
                value={energy(resting.kcal)}
                note={
                  resting.scan
                    ? `${RESTING_METHOD_LABELS[resting.method]}: ${SCAN_SOURCE_LABELS[resting.scan.source]}, ${formatDate(resting.scan.day, 'auto')}${
                        resting.leanKg !== undefined ? `, ${formatWeight(resting.leanKg, units.weight, { maxDecimals: 1 })} lean` : ''
                      }.`
                    : `${RESTING_METHOD_LABELS[resting.method]}.`
                }
              />
              <Step sign="×" label="Activity" value={formatNumber(ACTIVITY_FACTORS[activity], { maxDecimals: 3 })} note={`${ACTIVITY_LEVEL_LABELS[activity].name}: ${ACTIVITY_LEVEL_LABELS[activity].summary.toLowerCase()}.`} />
              <Step sign="=" label="Expenditure" value={`${energy(formulaKcal)} / day`} total />
            </dl>
          ) : (
            <p className="mt-1 text-sm text-pretty text-fg-2">
              Needs {expenditure.missing.length > 0 ? listWords(expenditure.missing) : 'a body scan or a complete profile'}. A body scan with lean mass or
              its own BMR is used when there is one.
            </p>
          )}
        </section>
      </div>
    </Sheet>
  )
}

/** One line of the working: an operator, what it is, the figure, and a note under it. */
function Step({ sign, label, value, note, total }: { sign?: ReactNode; label: string; value: string; note?: string; total?: boolean }) {
  return (
    <div className={cn('grid grid-cols-[1.25rem_1fr_auto] items-baseline gap-x-2 py-2.5', total ? 'border-t border-line-strong' : 'border-t border-line first:border-t-0')}>
      <span aria-hidden className="font-mono text-sm text-fg-2">
        {sign}
      </span>
      <dt className={cn('text-base', total ? 'font-semibold text-fg' : 'text-fg')}>{label}</dt>
      <dd className={cn('text-right tabular-nums', total ? 'display text-xl text-fg' : 'text-base font-medium text-fg')}>{value}</dd>
      {note ? <p className="col-start-2 col-end-4 mt-0.5 text-xs text-pretty text-fg-2">{note}</p> : null}
    </div>
  )
}

function Progress({ label, value, need }: { label: string; value: number; need: number }) {
  const met = value >= need
  return (
    <div className="hl rounded-md border border-line bg-surface-2 px-3 py-2.5">
      <dt className="tick truncate">{label}</dt>
      <dd className="mt-1 flex items-baseline gap-1">
        <span className="display text-xl leading-none text-fg">{formatNumber(value)}</span>
        <span className="text-xs text-fg-2">of {need}</span>
        {met ? <Check aria-label="enough" className="ml-auto size-3.5 self-center text-mint" strokeWidth={2.5} /> : null}
      </dd>
    </div>
  )
}

/** `height, birth year and sex`. */
function listWords(words: readonly string[]): string {
  if (words.length <= 1) return words.join('')
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}
