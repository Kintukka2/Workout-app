import { useState } from 'react'
import { useLatestScan, useLatestWeight, useNutritionTargets, useSettings } from '@/data/hooks'
import { nutritionRepo } from '@/data/repos'
import {
  ACTIVITY_LEVEL_LABELS,
  ACTIVITY_LEVELS,
  NUTRITION_GOAL_LABELS,
  type ActivityLevel,
  type NutritionGoal,
  type Sex,
} from '@/data/types'
import { scanCore } from '@/domain/bodycomp'
import { ageFromBirthYear } from '@/domain/dates'
import {
  estimateBmr,
  GOAL_ENERGY_ADJUSTMENT,
  GOAL_PROTEIN_G_PER_KG,
  KCAL_PER_G_CARBS,
  KCAL_PER_G_FAT,
  KCAL_PER_G_PROTEIN,
  macroTargets,
  tdeeFromBmr,
} from '@/domain/nutrition'
import { toDisplayEnergy } from '@/domain/units'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Donut } from '@/ui/charts'
import { Chip, ChipRow } from '@/ui/Chip'
import { confirm } from '@/ui/confirm'
import { formatEnergy, formatNumber, formatVolume, formatWeight, unitLabel } from '@/ui/format'
import { Select } from '@/ui/Select'
import { SwitchRow } from '@/ui/Switch'
import { toast } from '@/ui/toast'
import { toneVar } from '@/ui/tone'
import { FieldGrid } from '../components/Fields'
import { Block, Note, ResultHero, ToolFrame } from '../components/ToolFrame'
import { shownLength, shownWeight, typedLength, typedWeight, useToolPref } from '../components/toolState'

/** Goals in order of energy, from the largest deficit to the largest surplus. */
const GOALS: readonly NutritionGoal[] = ['cut', 'recomp', 'maintain', 'lean_bulk', 'bulk']

const ACTIVITY_OPTIONS = ACTIVITY_LEVELS.map((level) => ({
  value: level,
  label: ACTIVITY_LEVEL_LABELS[level].name,
  description: ACTIVITY_LEVEL_LABELS[level].summary,
}))

/** `/tools/energy`: resting energy, maintenance and a macro split for a goal. */
export function Component() {
  const settings = useSettings()
  const { profile, units } = settings
  const loggedWeight = useLatestWeight()
  const scan = useLatestScan()
  const currentTargets = useNutritionTargets()
  const [saving, setSaving] = useState(false)

  const [sexChoice, setSex] = useToolPref<Sex | null>('energy', 'sex', null)
  const [typedAge, setAge] = useToolPref<number | null>('energy', 'age', null)
  const [typedHeight, setHeight] = useToolPref<number | null>('energy', 'heightCm', null)
  const [typedWeightKg, setWeightKg] = useToolPref<number | null>('energy', 'weightKg', null)
  const [activityChoice, setActivity] = useToolPref<ActivityLevel | null>('energy', 'activity', null)
  const [goal, setGoal] = useToolPref<NutritionGoal>('energy', 'goal', 'maintain')
  const [useLean, setUseLean] = useToolPref<boolean>('energy', 'useLean', true)

  const sex = sexChoice ?? profile.sex ?? null
  const age = typedAge ?? (profile.birthYear ? ageFromBirthYear(profile.birthYear) : null)
  const heightCm = typedHeight ?? profile.heightCm ?? null
  const weightKg = typedWeightKg ?? loggedWeight ?? null
  const activity = activityChoice ?? profile.activityLevel ?? 'moderate'
  const scanLeanKg = scan ? scanCore(scan).leanKg : undefined
  const leanKg = useLean && scanLeanKg !== undefined && scanLeanKg > 0 ? scanLeanKg : undefined

  const bmr = estimateBmr({
    ...(sex ? { sex } : {}),
    ...(weightKg !== null ? { weightKg } : {}),
    ...(heightCm !== null ? { heightCm } : {}),
    ...(age !== null ? { ageYears: age } : {}),
    ...(leanKg !== undefined ? { leanMassKg: leanKg } : {}),
  })
  const tdee = bmr ? tdeeFromBmr(bmr.kcal, activity) : undefined
  const targets = tdee !== undefined && weightKg !== null && weightKg > 0 ? macroTargets({ tdeeKcal: tdee, weightKg, goal }) : undefined
  const macros = targets
    ? [
        { key: 'protein', label: 'Protein', grams: targets.proteinG, kcal: targets.proteinG * KCAL_PER_G_PROTEIN, tone: 'accent' as const },
        { key: 'carbs', label: 'Carbs', grams: targets.carbsG, kcal: targets.carbsG * KCAL_PER_G_CARBS, tone: 'amber' as const },
        { key: 'fat', label: 'Fat', grams: targets.fatG, kcal: targets.fatG * KCAL_PER_G_FAT, tone: 'violet' as const },
      ]
    : []
  const macroKcal = macros.reduce((sum, macro) => sum + macro.kcal, 0) || 1
  const adjustment = GOAL_ENERGY_ADJUSTMENT[goal]
  const energyUnit = units.energy

  const apply = async () => {
    if (!targets || tdee === undefined) return
    const ok = await confirm({
      title: 'Use these as your daily targets?',
      description: currentTargets
        ? `From today, Fuel counts against ${formatEnergy(targets.kcal, energyUnit)} instead of ${formatEnergy(currentTargets.kcal, energyUnit)}. Earlier days keep their targets.`
        : `From today, Fuel counts against ${formatEnergy(targets.kcal, energyUnit)} and these macros.`,
      confirmLabel: 'Use them',
    })
    if (!ok) return
    setSaving(true)
    try {
      await nutritionRepo.setTargets({
        kcal: targets.kcal,
        proteinG: targets.proteinG,
        carbsG: targets.carbsG,
        fatG: targets.fatG,
        fiberG: targets.fiberG,
        waterMl: targets.waterMl,
        goal,
        tdeeKcal: Math.round(tdee),
      })
      toast.success('Daily targets set', { description: 'Fuel uses them from today.' })
    } catch {
      toast.error('The targets could not be saved')
    } finally {
      setSaving(false)
    }
  }

  const same =
    targets !== undefined &&
    currentTargets != null &&
    currentTargets.kcal === targets.kcal &&
    currentTargets.proteinG === targets.proteinG &&
    currentTargets.carbsG === targets.carbsG &&
    currentTargets.fatG === targets.fatG

  return (
    <ToolFrame
      title="Energy and macros"
      footer={
        targets ? (
          <Button variant="primary" block disabled={same} loading={saving} onClick={() => void apply()} data-testid="energy-apply">
            {same ? 'These are your daily targets' : 'Use as daily targets'}
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 px-1">
          <span className="eyebrow">Sex</span>
          <div role="group" aria-label="Sex" className="flex gap-2">
            <Chip selected={sex === 'male'} onClick={() => setSex('male')}>
              Male
            </Chip>
            <Chip selected={sex === 'female'} onClick={() => setSex('female')}>
              Female
            </Chip>
          </div>
        </div>
        <FieldGrid
          columns={3}
          fields={[
            { id: 'age', label: 'Age', unit: 'y', value: age, onChange: setAge, min: 10, max: 100, hint: 'In whole years' },
            {
              id: 'height',
              label: 'Height',
              unit: unitLabel(units.length),
              value: shownLength(heightCm, units.length),
              onChange: (value) => setHeight(typedLength(value, units.length)),
              decimals: 1,
              max: units.length === 'cm' ? 260 : 100,
            },
            {
              id: 'weight',
              label: 'Weight',
              unit: units.weight,
              value: shownWeight(weightKg, units.weight),
              onChange: (value) => setWeightKg(typedWeight(value, units.weight)),
              step: units.weight === 'kg' ? 0.5 : 1,
              decimals: 1,
              max: 700,
              hint: loggedWeight != null && typedWeightKg === null ? 'Your latest weigh-in' : undefined,
            },
          ]}
        />
        <Select
          label="Activity"
          title="Activity level"
          value={activity}
          onChange={setActivity}
          options={ACTIVITY_OPTIONS}
          hint={ACTIVITY_LEVEL_LABELS[activity].summary}
        />
        {scanLeanKg !== undefined && scanLeanKg > 0 ? (
          <Card padding="none">
            <SwitchRow
              title="Use lean mass from your scan"
              subtitle={`${formatWeight(scanLeanKg, units.weight, { decimals: 1 })} lean. Usually closer than a formula from weight and height.`}
              checked={useLean}
              onChange={setUseLean}
            />
          </Card>
        ) : null}
      </div>

      <Block title="Goal">
        <ChipRow aria-label="Goal">
          {GOALS.map((id) => (
            <Chip key={id} selected={goal === id} onClick={() => setGoal(id)}>
              {NUTRITION_GOAL_LABELS[id].name}
            </Chip>
          ))}
        </ChipRow>
        <Note className="mt-2">{NUTRITION_GOAL_LABELS[goal].summary}.</Note>
      </Block>

      <ResultHero
        label={`Daily target · ${NUTRITION_GOAL_LABELS[goal].name}`}
        glow="amber"
        value={targets ? toDisplayEnergy(targets.kcal, energyUnit) : null}
        unit={unitLabel(energyUnit)}
        format={{ maxDecimals: 0 }}
        testId="energy-result"
        caption={
          targets && tdee !== undefined
            ? adjustment === 0
              ? 'Your estimated maintenance, unchanged.'
              : `Maintenance ${adjustment < 0 ? 'less' : 'plus'} ${formatNumber(Math.abs(adjustment) * 100)}%.`
            : !sex
              ? 'Choose a sex, then check age, height and weight.'
              : 'Enter age, height and weight.'
        }
      >
        {bmr && tdee !== undefined ? (
          <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4">
            <div className="min-w-0">
              <dt className="tick truncate">Resting</dt>
              <dd className="display mt-1 truncate text-2xl leading-7">{formatEnergy(bmr.kcal, energyUnit, { unit: false })}</dd>
            </div>
            <div className="min-w-0">
              <dt className="tick truncate">Maintenance</dt>
              <dd className="display mt-1 truncate text-2xl leading-7" data-testid="energy-tdee">
                {formatEnergy(tdee, energyUnit, { unit: false })}
              </dd>
            </div>
          </dl>
        ) : null}
      </ResultHero>

      {targets ? (
        <Block title="Macros">
          <Card padding="lg">
            <div className="flex items-center gap-5">
              {/* The ring splits the energy, not the grams: a gram of fat carries more than twice a gram of the others. */}
              <Donut
                label="Share of the day's energy from each macro"
                size={132}
                thickness={14}
                legend={false}
                className="shrink-0"
                formatValue={(kcal) => formatEnergy(kcal, energyUnit)}
                segments={macros.map((macro) => ({ key: macro.key, label: macro.label, value: macro.kcal, tone: macro.tone }))}
              >
                {(active) => (
                  <div className="text-center">
                    <div className="display text-2xl leading-none">
                      {active ? `${formatNumber((active.value / macroKcal) * 100)}%` : formatEnergy(targets.kcal, energyUnit, { unit: false })}
                    </div>
                    <div className="unit mt-1">{active ? 'of energy' : unitLabel(energyUnit)}</div>
                  </div>
                )}
              </Donut>
              <ul className="flex min-w-0 flex-1 flex-col gap-3" data-testid="energy-macros">
                {macros.map((macro) => (
                  <li key={macro.key} className="flex items-start gap-2">
                    <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-[2px]" style={{ background: toneVar[macro.tone] }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-fg-2">{macro.label}</span>
                      <span className="flex items-baseline gap-1.5">
                        <span className="text-sm font-semibold text-fg">{macro.grams} g</span>
                        <span className="tick">{formatNumber((macro.kcal / macroKcal) * 100)}% of energy</span>
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4">
              <div className="min-w-0">
                <dt className="tick truncate">Protein per kg</dt>
                <dd className="mt-1 text-base font-medium text-fg">{formatNumber(GOAL_PROTEIN_G_PER_KG[goal], { maxDecimals: 1 })} g</dd>
              </div>
              <div className="min-w-0">
                <dt className="tick truncate">Fibre</dt>
                <dd className="mt-1 text-base font-medium text-fg">{targets.fiberG} g</dd>
              </div>
              <div className="min-w-0">
                <dt className="tick truncate">Water</dt>
                <dd className="mt-1 text-base font-medium text-fg">{formatVolume(targets.waterMl, units.volume)}</dd>
              </div>
            </dl>
          </Card>
        </Block>
      ) : null}

      <Note>
        {bmr?.method === 'katch_mcardle'
          ? 'Resting energy by the Katch-McArdle formula, from the lean mass of your latest scan. '
          : 'Resting energy by the Mifflin-St Jeor formula. '}
        Maintenance multiplies it by an activity factor, which is the weakest part of the estimate: treat the result as a starting point and adjust by what
        the scale does over two weeks.
      </Note>
    </ToolFrame>
  )
}
