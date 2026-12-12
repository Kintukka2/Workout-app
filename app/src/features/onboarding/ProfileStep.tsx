import { useState } from 'react'
import type { Sex } from '@/data/types'
import { Chip } from '@/ui/Chip'
import { formatHeight, formatWeight } from '@/ui/format'
import { List, ListRow } from '@/ui/ListRow'
import { NumberPad } from '@/ui/NumberPad'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { toast } from '@/ui/toast'
import { useToday } from '@/ui/useToday'
import {
  BIRTH_YEAR_MIN,
  feetInchesText,
  heightFromInput,
  heightToInput,
  normalizeBirthYear,
  unitsFor,
  weightFromInput,
  weightToInput,
  type Draft,
  type UnitSystem,
} from './onboarding'
import { Field } from './parts'

type FieldId = 'born' | 'height' | 'weight'
const ORDER: readonly FieldId[] = ['born', 'height', 'weight']

export interface ProfileStepProps {
  draft: Draft
  update: (patch: Partial<Draft>) => void
}

/** Units, sex, birth year, height and weight. Every answer is optional. */
export function ProfileStep({ draft, update }: ProfileStepProps) {
  // The field stays set after the keypad closes, so the pad keeps its content while it slides away.
  const [field, setField] = useState<FieldId>('born')
  const [padOpen, setPadOpen] = useState(false)
  const [typed, setTyped] = useState<number | null>(null)
  const units = unitsFor(draft.units)
  const thisYear = Number(useToday().slice(0, 4))

  const valueOf = (id: FieldId): number | null =>
    id === 'born' ? (draft.birthYear ?? null) : id === 'height' ? heightToInput(draft.heightCm, draft.units) : weightToInput(draft.weightKg, draft.units)

  const open = (id: FieldId): void => {
    setTyped(valueOf(id))
    setField(id)
    setPadOpen(true)
  }

  /** Keep what was typed if it makes sense; say so if it does not. */
  const commit = (id: FieldId): void => {
    if (typed == null) {
      // Cleared on purpose: the answer is withdrawn.
      update(id === 'born' ? { birthYear: undefined } : id === 'height' ? { heightCm: undefined } : { weightKg: undefined })
      return
    }
    if (id === 'born') {
      const year = normalizeBirthYear(typed, thisYear)
      if (year === undefined) toast(`Birth year should be between ${BIRTH_YEAR_MIN} and ${thisYear - 10}`)
      else update({ birthYear: year })
    } else if (id === 'height') {
      const cm = heightFromInput(typed, draft.units)
      if (cm === undefined) toast('That height does not look right')
      else update({ heightCm: cm })
    } else {
      const kg = weightFromInput(typed, draft.units)
      if (kg === undefined) toast('That weight does not look right')
      else update({ weightKg: kg })
    }
  }

  const close = (): void => {
    if (!padOpen) return
    commit(field)
    setPadOpen(false)
  }

  const next = (): void => {
    commit(field)
    const following = ORDER[ORDER.indexOf(field) + 1]
    if (following) open(following)
    else setPadOpen(false)
  }

  const setSex = (sex: Sex): void => update({ sex: draft.sex === sex ? undefined : sex })

  const pad =
    field === 'born'
      ? { label: 'Birth year', unit: undefined, decimals: 0, step: 1, max: thisYear, hint: 'Two digits work too: 95 is 1995.' }
      : field === 'height'
        ? {
            label: 'Height',
            unit: units.length,
            decimals: 0,
            step: 1,
            max: draft.units === 'imperial' ? 99 : 250,
            hint: draft.units === 'imperial' ? feetInchesText(typed) : 'Standing height, without shoes.',
          }
        : {
            label: 'Body weight',
            unit: units.weight,
            decimals: 1,
            step: draft.units === 'imperial' ? 1 : 0.5,
            max: draft.units === 'imperial' ? 770 : 350,
            hint: 'Logged as today’s weigh-in.',
          }

  const placeholder = <span className="text-base text-fg-3">Add</span>
  const value = (text: string) => <span className="display text-xl leading-none text-fg">{text}</span>

  return (
    <>
      <p className="text-pretty text-base text-fg-2">
        These feed the energy estimates, strength standards and body-composition maths. Each one is optional, and all of it
        stays on this phone.
      </p>

      <Field label="Units">
        <SegmentedControl<UnitSystem>
          label="Units"
          value={draft.units}
          onChange={(system) => update({ units: system })}
          options={[
            { value: 'metric', label: 'Metric · kg, cm' },
            { value: 'imperial', label: 'Imperial · lb, in' },
          ]}
        />
      </Field>

      <Field label="Profile">
        <List>
          <ListRow
            title="Sex"
            trailing={
              <span role="group" aria-label="Sex" className="flex gap-2">
                <Chip selected={draft.sex === 'male'} onClick={() => setSex('male')}>
                  Male
                </Chip>
                <Chip selected={draft.sex === 'female'} onClick={() => setSex('female')}>
                  Female
                </Chip>
              </span>
            }
          />
          <ListRow title="Born" onClick={() => open('born')} trailing={draft.birthYear ? value(String(draft.birthYear)) : placeholder} chevron />
          <ListRow
            title="Height"
            onClick={() => open('height')}
            trailing={draft.heightCm ? value(formatHeight(draft.heightCm, units.length)) : placeholder}
            chevron
          />
          <ListRow
            title="Weight"
            onClick={() => open('weight')}
            trailing={draft.weightKg ? value(formatWeight(draft.weightKg, units.weight, { maxDecimals: 1 })) : placeholder}
            chevron
          />
        </List>
      </Field>

      <NumberPad
        open={padOpen}
        onOpenChange={(isOpen) => {
          if (!isOpen) close()
        }}
        value={typed}
        onChange={setTyped}
        label={pad.label}
        unit={pad.unit}
        decimals={pad.decimals}
        step={pad.step}
        max={pad.max}
        hint={pad.hint}
        onNext={field !== 'weight' ? next : undefined}
      />
    </>
  )
}
