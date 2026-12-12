import { useState } from 'react'
import { useSettings } from '@/data/hooks'
import { recordsRepo, settingsRepo } from '@/data/repos'
import {
  EQUIPMENT,
  PROGRESSION_KINDS,
  PROGRESSION_LABELS,
  type E1rmFormulaId,
  type EquipmentId,
  type ProgressionKind,
  type ProgressionRule,
  type SettingsPatch,
  type WeightUnit,
} from '@/data/types'
import { defaultIncrementKg } from '@/domain/progression'
import { fromDisplayWeight, round, toDisplayWeight } from '@/domain/units'
import { formatCount, formatTimer, formatWeight } from '@/ui/format'
import { ListRow } from '@/ui/ListRow'
import { Screen } from '@/ui/Screen'
import { SwitchRow } from '@/ui/Switch'
import { toast } from '@/ui/toast'
import { DurationSheet } from '../components/DurationSheet'
import { Group, Groups } from '../components/Group'
import type { Option } from '../components/OptionSheet'
import { ChoiceRow } from '../components/rows'
import { showRpeOf } from '../preferences'

function update(patch: SettingsPatch): void {
  settingsRepo.update(patch).catch(() => toast.error('Could not save the setting'))
}

const STEP_OPTIONS: Option<string>[] = [5, 10, 15, 30].map((seconds) => ({ value: String(seconds), label: `${seconds} seconds` }))

const PROGRESSION_OPTIONS: Option<ProgressionKind>[] = PROGRESSION_KINDS.map((kind) => ({
  value: kind,
  label: PROGRESSION_LABELS[kind].name,
  description: PROGRESSION_LABELS[kind].summary,
}))

const FORMULA_OPTIONS: Option<E1rmFormulaId>[] = [
  { value: 'epley', label: 'Epley', description: 'Weight × (1 + reps ÷ 30). The common default.' },
  { value: 'brzycki', label: 'Brzycki', description: 'Weight × 36 ÷ (37 − reps). A little lower at higher reps.' },
]

/** The rule for a kind, keeping the current rule's own options when the kind does not change. */
function ruleFor(kind: ProgressionKind, current: ProgressionRule): ProgressionRule {
  if (current.kind === kind) return current
  return kind === 'rpe' ? { kind, targetRpe: 8 } : { kind }
}

/** Equipment whose smallest step is worth setting, in the order people own it. */
const INCREMENT_EQUIPMENT: readonly EquipmentId[] = ['barbell', 'dumbbell', 'machine', 'cable', 'kettlebell', 'ez_bar', 'trap_bar', 'smith']

const INCREMENT_STEPS: Record<WeightUnit, readonly number[]> = {
  kg: [0.25, 0.5, 1, 1.25, 2, 2.5, 4, 5, 10],
  lb: [0.5, 1, 2.5, 5, 10, 20],
}

/** `/settings/training`: rest timer, logging, progression, weight steps and the way to the plate inventory. */
export function Component() {
  const settings = useSettings()
  const { restTimer, equipment, units } = settings
  const [durationField, setDurationField] = useState<'work' | 'warmup' | null>(null)

  const changeFormula = (e1rmFormula: E1rmFormulaId) => {
    if (e1rmFormula === settings.e1rmFormula) return
    // Stored records were computed with the old formula: rebuild them once the setting is saved.
    const work = settingsRepo.update({ e1rmFormula }).then(() => recordsRepo.rebuild())
    toast.promise(work, {
      loading: 'Recalculating records',
      success: 'Records recalculated',
      error: 'Could not recalculate the records',
    })
  }

  return (
    <Screen title="Training" eyebrow="Settings" back="/settings">
      <Groups>
        <Group eyebrow="Rest timer" footnote="A set or an exercise with its own rest keeps it. Drop sets follow on without a rest.">
          <SwitchRow
            title="Start automatically"
            subtitle="When a set is marked done"
            checked={restTimer.autoStart}
            onChange={(autoStart) => update({ restTimer: { autoStart } })}
          />
          <ListRow
            title="Working sets"
            chevron
            onClick={() => setDurationField('work')}
            trailing={<span>{formatTimer(restTimer.defaultSec)}</span>}
          />
          <ListRow
            title="Warm-up sets"
            chevron
            onClick={() => setDurationField('warmup')}
            trailing={<span>{restTimer.warmupSec > 0 ? formatTimer(restTimer.warmupSec) : 'Off'}</span>}
          />
          <ChoiceRow
            title="Adjust by"
            subtitle="The plus and minus buttons"
            value={String(restTimer.stepSec)}
            valueLabel={`${restTimer.stepSec} s`}
            onChange={(seconds) => update({ restTimer: { stepSec: Number(seconds) } })}
            options={STEP_OPTIONS}
            sheetTitle="Adjust rest by"
          />
          <SwitchRow title="Vibrate at zero" checked={restTimer.vibrate} onChange={(vibrate) => update({ restTimer: { vibrate } })} />
          <SwitchRow title="Sound at zero" checked={restTimer.sound} onChange={(value) => update({ restTimer: { sound: value } })} />
        </Group>

        <Group eyebrow="Logging">
          <SwitchRow
            title="RPE"
            subtitle="Rate the effort of each set, 6 to 10"
            checked={showRpeOf(settings)}
            onChange={(showRpe) => update({ showRpe })}
          />
          <SwitchRow
            title="Keep the screen awake"
            subtitle="While a session is running"
            checked={settings.keepAwake}
            onChange={(keepAwake) => update({ keepAwake })}
          />
        </Group>

        <Group eyebrow="Progression" footnote="A routine exercise can set its own rule. Changing the formula recalculates the estimated 1RM records.">
          <ChoiceRow
            title="Default rule"
            value={settings.defaultProgression.kind}
            onChange={(kind) => update({ defaultProgression: ruleFor(kind, settings.defaultProgression) })}
            options={PROGRESSION_OPTIONS}
            sheetTitle="Default progression"
            sheetDescription="How next session's targets follow from the last."
          />
          <ChoiceRow
            title="Estimated 1RM"
            value={settings.e1rmFormula}
            onChange={changeFormula}
            options={FORMULA_OPTIONS}
            sheetTitle="1RM formula"
          />
        </Group>

        <Group
          eyebrow="Weight steps"
          footnote="The smallest jump each kind of equipment allows. Suggested weights are rounded to it."
        >
          {INCREMENT_EQUIPMENT.map((id) => (
            <IncrementRow key={id} equipment={id} overrides={equipment.incrementsKg} unit={units.weight} />
          ))}
        </Group>

        <Group eyebrow="Equipment">
          <ListRow
            to="/settings/equipment"
            title="Bars and plates"
            subtitle={`${formatCount(equipment.bars.length, 'bar')} · ${formatCount(equipment.plates.length, 'plate size')}`}
          />
        </Group>
      </Groups>

      <DurationSheet
        open={durationField === 'work'}
        onOpenChange={(open) => !open && setDurationField(null)}
        title="Rest after working sets"
        value={restTimer.defaultSec}
        onCommit={(defaultSec) => update({ restTimer: { defaultSec } })}
        step={restTimer.stepSec}
        min={15}
        max={600}
      />
      <DurationSheet
        open={durationField === 'warmup'}
        onOpenChange={(open) => !open && setDurationField(null)}
        title="Rest after warm-up sets"
        description="Off starts no timer after a warm-up."
        value={restTimer.warmupSec}
        onCommit={(warmupSec) => update({ restTimer: { warmupSec } })}
        step={restTimer.stepSec}
        min={0}
        max={300}
        presets={[30, 45, 60, 90, 120]}
        zeroLabel="Off"
      />
    </Screen>
  )
}

function IncrementRow({
  equipment,
  overrides,
  unit,
}: {
  equipment: EquipmentId
  overrides: Partial<Record<EquipmentId, number>>
  unit: WeightUnit
}) {
  const fallbackKg = defaultIncrementKg(equipment, unit)
  const overrideKg = overrides[equipment]
  const currentKg = overrideKg !== undefined && overrideKg > 0 ? overrideKg : fallbackKg
  const steps = INCREMENT_STEPS[unit]
  // An override made in the other unit (2.5 kg seen in pounds) has no option of its own: list it.
  const currentStep = round(toDisplayWeight(currentKg, unit), 2)
  const values = overrideKg !== undefined && !steps.includes(currentStep) ? [...steps, currentStep].sort((a, b) => a - b) : steps

  const options: Option<string>[] = [
    { value: 'default', label: 'Standard', detail: formatWeight(fallbackKg, unit) },
    ...values.map((step) => ({ value: String(step), label: `${step} ${unit}` })),
  ]
  const value = overrideKg === undefined || !(overrideKg > 0) ? 'default' : String(currentStep)

  const change = (next: string) => {
    const incrementsKg = { ...overrides }
    if (next === 'default') delete incrementsKg[equipment]
    else incrementsKg[equipment] = round(fromDisplayWeight(Number(next), unit), 4)
    update({ equipment: { incrementsKg } })
  }

  return (
    <ChoiceRow
      title={EQUIPMENT[equipment].name}
      value={value}
      valueLabel={formatWeight(currentKg, unit)}
      onChange={change}
      options={options}
      sheetTitle={`${EQUIPMENT[equipment].name} step`}
      sheetDescription="The smallest weight you can add."
    />
  )
}
