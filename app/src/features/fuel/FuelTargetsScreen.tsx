import { ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useSettings, useTargetsHistory, useWorkoutDays } from '@/data/hooks'
import { nutritionRepo, settingsRepo } from '@/data/repos'
import {
  ACTIVITY_LEVEL_LABELS,
  ACTIVITY_LEVELS,
  NUTRITION_GOAL_LABELS,
  SCAN_SOURCE_LABELS,
  type ActivityLevel,
  type Day,
  type NutritionTargets,
} from '@/data/types'
import { addDays } from '@/domain/dates'
import { ACTIVITY_FACTORS, KCAL_PER_G_CARBS, KCAL_PER_G_FAT, KCAL_PER_G_PROTEIN } from '@/domain/nutrition'
import { fromDisplayWeight, round, toDisplayWeight } from '@/domain/units'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Chip } from '@/ui/Chip'
import { formatCount, formatDate, formatEnergy, formatGrams, formatNumber, formatPercent, formatVolume, formatWeight, unitLabel } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { List, ListRow } from '@/ui/ListRow'
import { Num } from '@/ui/Num'
import { NumberPad } from '@/ui/NumberPad'
import { Screen } from '@/ui/Screen'
import { SectionHeader } from '@/ui/SectionHeader'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Select } from '@/ui/Select'
import { Skeleton, SkeletonGroup, SkeletonRow } from '@/ui/Skeleton'
import { Slider } from '@/ui/Slider'
import { StatusPill } from '@/ui/StatusPill'
import { Stepper } from '@/ui/Stepper'
import { SwipeRow } from '@/ui/SwipeRow'
import { SwitchRow } from '@/ui/Switch'
import { toast } from '@/ui/toast'
import { useToday } from '@/ui/useToday'
import { Field, PadField } from './components/parts'
import { reportFailure } from './lib/entries'
import { ADAPTIVE_NEEDS, CONFIDENCE_LABELS, CONFIDENCE_TONES, RESTING_METHOD_LABELS, type ExpenditureSource } from './lib/expenditure'
import { useKeep } from './lib/hooks'
import { macroLine } from './lib/meals'
import {
  FAT_SHARE_LIMITS,
  GOAL_KIND_LABELS,
  GOAL_KINDS,
  RATE_LIMITS,
  rateShareOfBodyWeight,
  rateToKcalPerDay,
  SPLIT_DIFFERENCE_LIMITS,
  suggestTrainingWeekdays,
  targetsOn,
  type FuelTargets,
  type MacroSet,
} from './lib/plan'
import { initialDraft, matchesStored, resolveDraft, withGoal, type DraftContext, type TargetsDraft } from './lib/targetsDraft'
import {
  energyLabel,
  energyToKcal,
  energyValue,
  proteinRateFromDisplay,
  proteinRateLabel,
  proteinRateRange,
  proteinRateValue,
  rateFromDisplay,
  rateStep,
  rateToDisplay,
  waterToMl,
  waterValue,
} from './lib/units'
import { useExpenditure, type Expenditure } from './lib/useExpenditure'
import { ExpenditureSheet } from './sheets/ExpenditureSheet'

/** `/fuel/targets`: the goal, the expenditure behind it, the macro split and the history of targets. */
export function Component() {
  const today = useToday()
  const { profile } = useSettings()
  const history = useTargetsHistory() as FuelTargets[] | undefined
  const expenditure = useExpenditure(today)
  const recentWorkouts = useWorkoutDays({ from: addDays(today, -56), to: today })

  if (history === undefined || expenditure === undefined || recentWorkouts === undefined) {
    return (
      <Screen title="Targets" eyebrow="Fuel" back="/fuel">
        <SkeletonGroup label="Loading targets" className="flex flex-col gap-7">
          <div className="rounded-xl border border-line bg-surface-2 p-5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-4 h-14 w-44" />
            <Skeleton className="mt-5 h-10" />
          </div>
          <Skeleton className="h-11 rounded-full" />
          <div className="rounded-lg border border-line bg-surface-1">
            <SkeletonRow />
            <SkeletonRow />
          </div>
        </SkeletonGroup>
      </Screen>
    )
  }

  return (
    <TargetsForm
      today={today}
      history={history}
      expenditure={expenditure}
      suggestedWeekdays={suggestTrainingWeekdays(recentWorkouts, profile.trainingDaysPerWeek)}
    />
  )
}

type PadId = 'manual' | 'weight' | 'water' | 'fibre'

const SOURCE_LABELS: Record<ExpenditureSource, string> = { adaptive: 'Measured', formula: 'Formula', manual: 'Manual' }
const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const

function TargetsForm({ today, history, expenditure, suggestedWeekdays }: { today: Day; history: FuelTargets[]; expenditure: Expenditure; suggestedWeekdays: number[] }) {
  const { units, weekStartsOn } = useSettings()
  const current = targetsOn(history, today)
  const context: DraftContext = useMemo(
    () => ({ ...(expenditure.weightKg !== undefined ? { weightKg: expenditure.weightKg } : {}), options: expenditure.options, recommended: expenditure.recommended, suggestedWeekdays }),
    [expenditure, suggestedWeekdays],
  )
  const [draft, setDraft] = useState<TargetsDraft>(() => initialDraft(current, context))
  // Until something is changed, a difference from the targets in force is the screen's own suggestion.
  const [touched, setTouched] = useState(false)
  const patch = (changes: Partial<TargetsDraft>) => {
    setTouched(true)
    setDraft((value) => ({ ...value, ...changes }))
  }
  const result = resolveDraft(draft, context)
  const unchanged = result.input !== undefined && matchesStored(result.input, current)

  const [pad, setPad] = useState<PadId | null>(null)
  const shownPad = useKeep(pad ?? undefined) ?? 'manual'
  const [explain, setExplain] = useState(false)
  const [busy, setBusy] = useState(false)

  const energy = (kcal: number) => formatEnergy(kcal, units.energy)
  const eUnit = energyLabel(units.energy)
  const { targets, tdeeKcal, weightKg, rateKgPerWeek } = result
  const delta = rateToKcalPerDay(rateKgPerWeek)
  const adaptive = expenditure.options.adaptive

  const save = async () => {
    if (!result.input || busy) return
    setBusy(true)
    try {
      await nutritionRepo.setTargets(result.input)
      setTouched(false)
      toast.success('Targets saved', { description: `${energy(result.input.kcal)} a day, in force from today.` })
    } catch (error) {
      reportFailure(error)
    } finally {
      setBusy(false)
    }
  }

  const removeRow = async (row: NutritionTargets) => {
    try {
      await nutritionRepo.removeTargets(row.id)
      toast.undo('Targets removed', () => void nutritionRepo.setTargets(row).catch(reportFailure), {
        description: `From ${formatDate(row.effectiveFrom, 'auto', today)} · ${energy(row.kcal)}`,
      })
    } catch (error) {
      reportFailure(error)
    }
  }

  // --- the goal's rate, in the owner's weight unit ---
  const rateLimits = draft.goal === 'maintain' ? RATE_LIMITS.cut : RATE_LIMITS[draft.goal]
  const rateShown = rateToDisplay(draft.rateKg, units.weight)
  const bodyShare = weightKg ? rateShareOfBodyWeight(rateKgPerWeek, weightKg) : 0
  const tooFast = draft.goal === 'cut' ? bodyShare > 0.01 : draft.goal === 'gain' ? bodyShare > 0.005 : false

  // --- protein, in the owner's weight unit ---
  const proteinRange = proteinRateRange(units.weight)
  const proteinShown = round(proteinRateValue(draft.proteinGPerKg, units.weight), units.weight === 'lb' ? 2 : 1)

  // --- the number pad, one field at a time ---
  const padProps = (() => {
    switch (shownPad) {
      case 'weight':
        return {
          label: 'Body weight',
          unit: unitLabel(units.weight),
          value: weightKg !== undefined ? round(toDisplayWeight(weightKg, units.weight), 1) : null,
          onChange: (value: number | null) => patch({ weightKg: value != null && value > 0 ? fromDisplayWeight(value, units.weight) : null }),
          step: 0.5,
          decimals: 1,
          max: 700,
          hint: expenditure.weightKg !== undefined ? `Latest weigh-in ${formatWeight(expenditure.weightKg, units.weight, { maxDecimals: 1 })}. Clear to use it.` : 'Used for protein and water. Not saved as a weigh-in.',
        }
      case 'water':
        return {
          label: 'Water goal',
          unit: unitLabel(units.volume),
          value: result.waterMl !== undefined ? waterValue(result.waterMl, units.volume) : null,
          onChange: (value: number | null) => patch({ waterMl: value != null && value > 0 ? waterToMl(value, units.volume) : null }),
          step: units.volume === 'ml' ? 250 : 8,
          decimals: units.volume === 'ml' ? 0 : 1,
          max: units.volume === 'ml' ? 10000 : 340,
          hint: targets ? `The plan gives ${formatVolume(targets.waterMl, units.volume)}. Clear to follow it.` : undefined,
        }
      case 'fibre':
        return {
          label: 'Fibre goal',
          unit: 'g',
          value: result.fiberG ?? null,
          onChange: (value: number | null) => patch({ fiberG: value != null && value > 0 ? Math.round(value) : null }),
          step: 1,
          decimals: 0,
          max: 150,
          hint: targets ? `The plan gives ${formatGrams(targets.fiberG)}. Clear to follow it.` : undefined,
        }
      default:
        return {
          label: 'Maintenance energy',
          unit: eUnit,
          value: draft.manualKcal != null ? energyValue(draft.manualKcal, units.energy) : null,
          onChange: (value: number | null) => patch({ manualKcal: value != null && value > 0 ? energyToKcal(value, units.energy) : null }),
          step: units.energy === 'kJ' ? 200 : 50,
          decimals: 0,
          max: 50000,
          hint: 'What you eat in a day when your weight holds steady.',
        }
    }
  })()

  return (
    <Screen
      title="Targets"
      eyebrow="Fuel"
      back="/fuel"
      footer={
        <Button variant="primary" size="lg" block loading={busy} disabled={!result.input || unchanged} onClick={() => void save()}>
          {unchanged ? 'These targets are in force' : 'Save targets'}
        </Button>
      }
    >
      <div className="flex flex-col gap-7 pb-2">
        {/* ── What the plan comes to ─────────────────────────────────────── */}
        <div>
          <Card variant="hero" glow="amber" padding="lg" data-fuel="targets-hero">
            <div className="flex min-h-6 items-center justify-between gap-3">
              <span className="eyebrow">Daily target</span>
              {targets ? (
                unchanged ? (
                  <StatusPill tone="mint">In force</StatusPill>
                ) : (
                  <StatusPill tone="amber">{!current ? 'New' : touched ? 'Not saved' : 'Suggested'}</StatusPill>
                )
              ) : null}
            </div>
            {targets && tdeeKcal !== undefined ? (
              <>
                <div className="mt-3 flex items-baseline gap-2">
                  <Num value={energyValue(targets.kcal, units.energy)} className="display text-5xl leading-none text-fg" />
                  <span className="unit">{eUnit} / day</span>
                </div>
                <p className="mt-2 text-sm text-fg-2">
                  {Math.abs(delta) < 1
                    ? `At maintenance, ${energy(tdeeKcal)}.`
                    : `${energy(tdeeKcal)} maintenance ${delta < 0 ? 'minus' : 'plus'} ${energy(Math.abs(delta))} for ${formatWeight(Math.abs(rateKgPerWeek), units.weight, { maxDecimals: 2 })} a week.`}
                </p>
                <MacroSplitBar set={targets} />
              </>
            ) : (
              <div className="mt-3">
                <p className="text-base text-pretty text-fg">
                  {result.missing.includes('weight') && result.missing.includes('expenditure')
                    ? 'Targets need your body weight and how much you burn in a day.'
                    : result.missing.includes('weight')
                      ? 'Targets need your body weight, for protein and water.'
                      : 'Targets need to know how much you burn in a day.'}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {result.missing.includes('weight') ? (
                    <Button size="sm" onClick={() => setPad('weight')}>
                      Enter body weight
                    </Button>
                  ) : null}
                  {result.missing.includes('expenditure') ? (
                    <Button
                      size="sm"
                      onClick={() => {
                        patch({ source: 'manual' })
                        setPad('manual')
                      }}
                    >
                      Enter maintenance
                    </Button>
                  ) : null}
                </div>
              </div>
            )}
          </Card>
          {current && targets && !unchanged ? (
            <p className="mt-2.5 px-1 text-xs text-pretty text-fg-2" data-fuel="targets-in-force">
              In force since {formatDate(current.effectiveFrom, 'auto', today)}: {energy(current.kcal)} · {macroLine(current)}
            </p>
          ) : null}
        </div>

        {/* ── Goal ───────────────────────────────────────────────────────── */}
        <section data-fuel="targets-goal">
          <SectionHeader eyebrow="Goal" />
          <SegmentedControl
            label="Goal"
            value={draft.goal}
            onChange={(goal) => {
              setTouched(true)
              setDraft((value) => withGoal(value, goal))
            }}
            options={GOAL_KINDS.map((kind) => ({ value: kind, label: GOAL_KIND_LABELS[kind].name }))}
          />
          {draft.goal === 'maintain' ? (
            <p className="mt-3 px-1 text-sm text-fg-2">{GOAL_KIND_LABELS.maintain.summary}: eat what you burn.</p>
          ) : (
            <Card padding="md" className="mt-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="eyebrow">{draft.goal === 'cut' ? 'Lose' : 'Gain'}</span>
                <span className="flex items-baseline gap-1.5">
                  <Num value={rateShown} decimals={units.weight === 'lb' ? 1 : 2} className="display text-2xl leading-none text-fg" />
                  <span className="unit">{unitLabel(units.weight)} / week</span>
                </span>
              </div>
              <Slider
                className="mt-1"
                label="Weekly rate"
                value={rateShown}
                min={rateToDisplay(rateLimits.min, units.weight)}
                max={rateToDisplay(rateLimits.max, units.weight)}
                step={rateStep(units.weight)}
                ticks
                tone="amber"
                formatValue={(value) => `${formatNumber(value, { maxDecimals: 2 })} ${unitLabel(units.weight)} a week`}
                onChange={(value) => patch({ rateKg: rateFromDisplay(value, units.weight) })}
              />
              <p className="mt-3 text-sm text-pretty text-fg-2">
                About {energy(Math.abs(delta))} a day {draft.goal === 'cut' ? 'under' : 'over'} maintenance
                {weightKg ? `, ${formatPercent(bodyShare * 100, { maxDecimals: 1 })} of body weight a week` : ''}.
                {tooFast ? (draft.goal === 'cut' ? ' Faster than 1% a week tends to cost muscle.' : ' Faster than 0.5% a week is mostly fat.') : ''}
              </p>
            </Card>
          )}
        </section>

        {/* ── Expenditure ────────────────────────────────────────────────── */}
        <section data-fuel="targets-expenditure">
          <SectionHeader eyebrow="Expenditure" />
          <Card padding="md">
            <div className="flex min-h-6 items-center justify-between gap-3">
              <span className="eyebrow">Maintenance</span>
              {draft.source === 'adaptive' && adaptive ? <StatusPill tone={CONFIDENCE_TONES[adaptive.confidence]}>{CONFIDENCE_LABELS[adaptive.confidence]}</StatusPill> : null}
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              {tdeeKcal !== undefined ? (
                <Num value={energyValue(tdeeKcal, units.energy)} className="display text-3xl leading-none text-fg" />
              ) : (
                <span className="display text-3xl leading-none text-fg-3">–</span>
              )}
              <span className="unit">{eUnit} / day</span>
            </div>

            <SegmentedControl
              className="mt-4"
              label="Estimate to use"
              size="sm"
              block
              value={draft.source}
              onChange={(source) => patch({ source })}
              options={[
                { value: 'adaptive', label: SOURCE_LABELS.adaptive, disabled: !adaptive },
                { value: 'formula', label: SOURCE_LABELS.formula, disabled: expenditure.formulaKcal === undefined },
                { value: 'manual', label: SOURCE_LABELS.manual },
              ]}
            />

            <div className="mt-4" data-fuel-source={draft.source}>
              {draft.source === 'adaptive' && adaptive ? (
                <>
                  <p className="text-sm text-pretty text-fg-2">
                    Worked out from your own log: {energy(adaptive.averageIntakeKcal)} eaten a day over {formatCount(adaptive.intakeDays, 'logged day')}, against a weight
                    trend of {formatWeight(adaptive.weightChangeKgPerWeek, units.weight, { sign: true, maxDecimals: 2 })} a week.
                  </p>
                  <button
                    type="button"
                    className="hit mt-3 flex items-center gap-0.5 text-sm font-medium text-fg"
                    onClick={() => {
                      haptics.tap()
                      setExplain(true)
                    }}
                  >
                    How this is worked out
                    <ChevronRight aria-hidden className="size-4 text-fg-3" />
                  </button>
                </>
              ) : null}

              {draft.source === 'formula' && expenditure.resting && expenditure.formulaKcal !== undefined ? (
                <div className="flex flex-col gap-3">
                  <dl className="flex flex-col gap-2 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-fg-2">Resting energy</dt>
                      <dd className="font-medium text-fg tabular-nums">{energy(expenditure.resting.kcal)}</dd>
                    </div>
                    <p className="-mt-1 text-xs text-pretty text-fg-2">
                      {RESTING_METHOD_LABELS[expenditure.resting.method]}
                      {expenditure.resting.scan ? `: ${SCAN_SOURCE_LABELS[expenditure.resting.scan.source]} scan of ${formatDate(expenditure.resting.scan.day, 'auto', today)}` : ''}
                      {expenditure.resting.leanKg !== undefined ? `, ${formatWeight(expenditure.resting.leanKg, units.weight, { maxDecimals: 1 })} lean` : ''}.
                    </p>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-fg-2">Activity factor</dt>
                      <dd className="font-medium text-fg tabular-nums">× {formatNumber(ACTIVITY_FACTORS[expenditure.activity], { maxDecimals: 3 })}</dd>
                    </div>
                  </dl>
                  <Select<ActivityLevel>
                    label="Activity"
                    value={expenditure.activity}
                    onChange={(activityLevel) => void settingsRepo.update({ profile: { activityLevel } }).catch(reportFailure)}
                    options={ACTIVITY_LEVELS.map((level) => ({ value: level, label: ACTIVITY_LEVEL_LABELS[level].name, description: ACTIVITY_LEVEL_LABELS[level].summary }))}
                  />
                </div>
              ) : null}

              {draft.source === 'manual' ? (
                <PadField
                  label="Maintenance energy"
                  value={draft.manualKcal != null ? energyValue(draft.manualKcal, units.energy) : null}
                  unit={eUnit}
                  decimals={0}
                  placeholder="Type a figure"
                  onPress={() => setPad('manual')}
                />
              ) : null}
            </div>

            {!adaptive || expenditure.formulaKcal === undefined ? (
              <ul className="mt-4 flex flex-col gap-1.5 border-t border-line pt-3 text-xs text-pretty text-fg-2">
                {!adaptive ? (
                  <li>
                    Measured needs {ADAPTIVE_NEEDS.intakeDays} logged days and {ADAPTIVE_NEEDS.weighIns} weigh-ins over {ADAPTIVE_NEEDS.spanDays} days. So far:{' '}
                    {formatCount(expenditure.measured.progress.intakeDays, 'day')}, {formatCount(expenditure.measured.progress.weighIns, 'weigh-in')}.
                  </li>
                ) : null}
                {expenditure.formulaKcal === undefined ? (
                  <li>
                    Formula needs {expenditure.missing.length > 0 ? listWords(expenditure.missing) : 'a body scan or a complete profile'}.{' '}
                    <Link to="/settings" className="font-medium text-fg underline decoration-line-strong underline-offset-2">
                      Open settings
                    </Link>
                  </li>
                ) : null}
              </ul>
            ) : null}
          </Card>

          <List className="mt-3">
            <ListRow
              title="Body weight"
              subtitle={draft.weightKg != null ? 'Set for this plan' : expenditure.weightKg !== undefined ? 'Latest known' : 'Needed for protein and water'}
              trailing={<span className="text-base font-medium text-fg tabular-nums">{weightKg !== undefined ? formatWeight(weightKg, units.weight, { maxDecimals: 1 }) : 'Enter'}</span>}
              chevron
              onClick={() => setPad('weight')}
            />
          </List>
        </section>

        {/* ── Macro split ────────────────────────────────────────────────── */}
        <section data-fuel="targets-macros">
          <SectionHeader eyebrow="Macro split" />
          <Card padding="none">
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <div className="text-base font-medium text-fg">Protein</div>
                <div className="mt-0.5 text-sm text-fg-2">{targets ? `${formatGrams(targets.proteinG)} · ${shareText(targets.proteinG * KCAL_PER_G_PROTEIN, targets.kcal)}` : 'Per unit of body weight'}</div>
              </div>
              <Stepper
                label="Protein per unit of body weight"
                value={proteinShown}
                onChange={(value) => patch({ proteinGPerKg: round(proteinRateFromDisplay(value, units.weight), 2) })}
                min={proteinRange.min}
                max={proteinRange.max}
                step={proteinRange.step}
                unit={proteinRateLabel(units.weight)}
                format={(value) => formatNumber(value, { decimals: units.weight === 'lb' ? 2 : 1 })}
              />
            </div>
            <div className="border-t border-line p-4">
              <div className="flex items-baseline justify-between gap-3">
                <div className="text-base font-medium text-fg">Fat</div>
                <div className="text-sm text-fg-2">
                  <span className="font-medium text-fg">{formatPercent(draft.fatShare * 100)}</span> of energy{targets ? ` · ${formatGrams(targets.fatG)}` : ''}
                </div>
              </div>
              <Slider
                label="Fat as a share of energy"
                value={Math.round(draft.fatShare * 100)}
                min={FAT_SHARE_LIMITS.min * 100}
                max={FAT_SHARE_LIMITS.max * 100}
                step={1}
                ticks={6}
                tone="amber"
                formatValue={(value) => `${value}% of energy`}
                onChange={(value) => patch({ fatShare: value / 100 })}
              />
            </div>
            <div className="flex items-baseline justify-between gap-3 border-t border-line p-4">
              <div>
                <div className="text-base font-medium text-fg">Carbohydrate</div>
                <div className="mt-0.5 text-sm text-fg-2">What is left after protein and fat</div>
              </div>
              <div className="shrink-0 text-right text-sm text-fg-2">
                {targets ? (
                  <>
                    <span className="font-medium text-fg">{formatGrams(targets.carbsG)}</span> · {shareText(targets.carbsG * KCAL_PER_G_CARBS, targets.kcal)}
                  </>
                ) : (
                  '–'
                )}
              </div>
            </div>
          </Card>
          {targets && targets.carbsG === 0 ? <p className="mt-2 px-1 text-xs text-fg-2">Protein and fat already use all of the energy. Lower one of them, or slow the rate.</p> : null}
        </section>

        {/* ── Training and rest days ─────────────────────────────────────── */}
        <section data-fuel="targets-split">
          <SectionHeader eyebrow="Training and rest days" />
          <List>
            <SwitchRow
              title="Different targets by day"
              subtitle="More carbohydrate on training days, less on rest days. The week adds up the same."
              checked={draft.splitOn}
              onChange={(splitOn) => patch({ splitOn })}
            />
          </List>
          {draft.splitOn ? (
            <Card padding="md" className="mt-3 flex flex-col gap-5">
              <Field label="Training days" hint={`${draft.trainingWeekdays.length} a week`}>
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: 7 }, (_, i) => (i + weekStartsOn) % 7).map((weekdayIndex) => (
                    <Chip
                      key={weekdayIndex}
                      selected={draft.trainingWeekdays.includes(weekdayIndex)}
                      className="justify-center px-0"
                      onClick={() =>
                        patch({
                          trainingWeekdays: draft.trainingWeekdays.includes(weekdayIndex)
                            ? draft.trainingWeekdays.filter((d) => d !== weekdayIndex)
                            : [...draft.trainingWeekdays, weekdayIndex],
                        })
                      }
                    >
                      <span aria-hidden>{WEEKDAY_LETTERS[weekdayIndex]}</span>
                      <span className="sr-only">{WEEKDAY_NAMES[weekdayIndex]}</span>
                    </Chip>
                  ))}
                </div>
                <p className="mt-2.5 text-xs text-fg-2">Any other day with a logged workout counts as a training day too.</p>
              </Field>

              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="eyebrow">Difference</span>
                  <span className="flex items-baseline gap-1.5">
                    <Num value={energyValue(draft.splitDifferenceKcal, units.energy)} className="display text-2xl leading-none text-fg" />
                    <span className="unit">{eUnit}</span>
                  </span>
                </div>
                <Slider
                  className="mt-1"
                  label="How much more a training day gets than a rest day"
                  value={draft.splitDifferenceKcal}
                  min={SPLIT_DIFFERENCE_LIMITS.min}
                  max={SPLIT_DIFFERENCE_LIMITS.max}
                  step={SPLIT_DIFFERENCE_LIMITS.step}
                  ticks
                  tone="amber"
                  formatValue={(value) => energy(value)}
                  onChange={(value) => patch({ splitDifferenceKcal: value })}
                />
              </div>

              {result.dayTypes ? (
                <div className="grid grid-cols-2 gap-3">
                  <DayTypeTile label="Training day" set={result.dayTypes.training} energyUnit={units.energy} />
                  <DayTypeTile label="Rest day" set={result.dayTypes.rest} energyUnit={units.energy} />
                </div>
              ) : (
                <p className="text-sm text-fg-2">Pick between one and six training days to split the week.</p>
              )}
            </Card>
          ) : null}
        </section>

        {/* ── Water and fibre ────────────────────────────────────────────── */}
        <section data-fuel="targets-extras">
          <SectionHeader eyebrow="Water and fibre" />
          <List>
            <ListRow
              title="Water"
              subtitle={draft.waterMl != null ? 'Set by you' : '35 ml per kg of body weight'}
              trailing={<span className="text-base font-medium text-fg tabular-nums">{formatVolume(result.waterMl, units.volume)}</span>}
              chevron
              onClick={() => setPad('water')}
            />
            <ListRow
              title="Fibre"
              subtitle={draft.fiberG != null ? 'Set by you' : '14 g per 1,000 kcal'}
              trailing={<span className="text-base font-medium text-fg tabular-nums">{formatGrams(result.fiberG)}</span>}
              chevron
              onClick={() => setPad('fibre')}
            />
          </List>
        </section>

        {/* ── History ────────────────────────────────────────────────────── */}
        <section data-fuel="targets-history">
          <SectionHeader eyebrow="History" />
          {history.length === 0 ? (
            <Card padding="md">
              <p className="text-sm text-pretty text-fg-2">No targets saved yet. Each time you save, the new targets apply from that day on and earlier days keep the ones they had.</p>
            </Card>
          ) : (
            <List>
              {history.map((row) => (
                <SwipeRow key={row.id} onDelete={() => void removeRow(row)} actionLabel="Remove">
                  <ListRow
                    size="lg"
                    eyebrow={`From ${formatDate(row.effectiveFrom, 'medium')}`}
                    title={
                      <>
                        {energy(row.kcal)}
                        {row.goal ? <span className="ml-2 text-sm font-normal text-fg-2">{NUTRITION_GOAL_LABELS[row.goal].name}</span> : null}
                      </>
                    }
                    subtitle={`${macroLine(row)}${row.plan?.split ? ' · training and rest days differ' : ''}`}
                    trailing={row.id === current?.id ? <StatusPill tone="mint">In force</StatusPill> : undefined}
                  />
                </SwipeRow>
              ))}
            </List>
          )}
        </section>
      </div>

      <NumberPad open={pad !== null} onOpenChange={(open) => !open && setPad(null)} {...padProps} />
      <ExpenditureSheet open={explain} onOpenChange={setExplain} expenditure={expenditure} hideTargetsLink />
    </Screen>
  )
}

/** `height, birth year and sex`. */
function listWords(words: readonly string[]): string {
  if (words.length <= 1) return words.join('')
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

/** `24% of energy`. */
function shareText(kcal: number, total: number): string {
  return total > 0 ? `${formatPercent((kcal / total) * 100)} of energy` : '–'
}

/**
 * The split as one bar in three parts, each as wide as its share of energy,
 * with its name and amount directly underneath.
 */
function MacroSplitBar({ set }: { set: MacroSet }) {
  const parts = [
    { id: 'protein', label: 'Protein', grams: set.proteinG, kcal: set.proteinG * KCAL_PER_G_PROTEIN },
    { id: 'carbs', label: 'Carbs', grams: set.carbsG, kcal: set.carbsG * KCAL_PER_G_CARBS },
    { id: 'fat', label: 'Fat', grams: set.fatG, kcal: set.fatG * KCAL_PER_G_FAT },
  ]
  const total = parts.reduce((sum, part) => sum + part.kcal, 0) || 1
  return (
    <dl className="mt-5 flex gap-1" aria-label="Macro split by energy">
      {parts.map((part) => (
        <div key={part.id} className="min-w-[4.25rem]" style={{ flexGrow: Math.max(0.05, part.kcal / total), flexBasis: 0 }} data-split={part.id}>
          <div aria-hidden className="h-1.5 rounded-full bg-amber" />
          <dt className="tick mt-2 truncate">{part.label}</dt>
          <dd className="mt-0.5 truncate text-sm text-fg">
            <span className="font-medium">{formatGrams(part.grams)}</span> <span className="text-fg-2">{formatPercent((part.kcal / total) * 100)}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

function DayTypeTile({ label, set, energyUnit }: { label: string; set: MacroSet; energyUnit: 'kcal' | 'kJ' }) {
  return (
    <div className="hl rounded-md border border-line bg-surface-2 px-3 py-2.5" data-day-type={label}>
      <div className="tick truncate">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <Num value={energyValue(set.kcal, energyUnit)} className="display text-2xl leading-none text-fg" />
        <span className="unit">{energyLabel(energyUnit)}</span>
      </div>
      <div className="mt-1 text-xs text-fg-2">{macroLine(set)}</div>
    </div>
  )
}
