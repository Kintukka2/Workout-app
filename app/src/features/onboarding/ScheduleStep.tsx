import { Minus, Plus } from 'lucide-react'
import type { EquipmentPrefs, WeightUnit } from '@/data/types'
import { Chip } from '@/ui/Chip'
import { cn } from '@/ui/cn'
import { formatWeight } from '@/ui/format'
import { IconButton } from '@/ui/IconButton'
import { Num } from '@/ui/Num'
import { clampDays, DAYS_RANGE, platesWithout, smallestJumpKg, type Draft } from './onboarding'
import { Field } from './parts'

export interface ScheduleStepProps {
  draft: Draft
  update: (patch: Partial<Draft>) => void
  /** The bars and plates in settings, already in the owner's unit. */
  equipment: EquipmentPrefs
  /** The usual set for the unit, to restore a plate size that is switched back on. */
  defaults: EquipmentPrefs
  unit: WeightUnit
}

const sameWeight = (a: number, b: number): boolean => Math.abs(a - b) < 0.005

/** How many days a week, which bar, and which plates. */
export function ScheduleStep({ draft, update, equipment, defaults, unit }: ScheduleStepProps) {
  const days = draft.daysPerWeek
  const setDays = (next: number): void => update({ daysPerWeek: clampDays(next) })

  const missing = (weightKg: number): boolean => draft.missingPlatesKg.some((kg) => sameWeight(kg, weightKg))
  const togglePlate = (weightKg: number): void =>
    update({
      missingPlatesKg: missing(weightKg) ? draft.missingPlatesKg.filter((kg) => !sameWeight(kg, weightKg)) : [...draft.missingPlatesKg, weightKg],
    })
  const jump = smallestJumpKg(platesWithout(equipment.plates, defaults.plates, draft.missingPlatesKg))
  const plain = (kg: number): string => formatWeight(kg, unit, { unit: false })

  return (
    <>
      <Field label="Training days">
        <div className="hl rounded-lg border border-line bg-surface-1 px-4 pt-5 pb-4">
          <div className="flex items-center justify-between gap-4">
            <IconButton variant="soft" size="lg" label="One day fewer" haptic="select" disabled={days <= DAYS_RANGE.min} onClick={() => setDays(days - 1)}>
              <Minus />
            </IconButton>
            <output aria-live="polite" aria-label={`${days} ${days === 1 ? 'day' : 'days'} a week`} className="flex flex-col items-center">
              <Num value={days} className="dot text-6xl leading-none text-fg" />
              <span className="eyebrow mt-2">{days === 1 ? 'day a week' : 'days a week'}</span>
            </output>
            <IconButton variant="soft" size="lg" label="One day more" haptic="select" disabled={days >= DAYS_RANGE.max} onClick={() => setDays(days + 1)}>
              <Plus />
            </IconButton>
          </div>
          <div aria-hidden className="mt-5 flex gap-1.5">
            {Array.from({ length: DAYS_RANGE.max }, (_, i) => (
              <span
                key={i}
                className={cn('h-1.5 min-w-0 flex-1 rounded-full transition-colors duration-(--dur-base) ease-out', i < days ? 'bg-fg' : 'bg-surface-4')}
              />
            ))}
          </div>
        </div>
        <p className="mt-3 text-pretty text-sm text-fg-2">
          This is the weekly goal that streaks and consistency are counted against. Pick what you can keep up, not your best
          week.
        </p>
      </Field>

      <Field label="Bar">
        <div role="group" aria-label="Bar" className="flex flex-wrap gap-2">
          {equipment.bars.map((bar) => (
            <Chip key={bar.id} selected={draft.barId === bar.id} onClick={() => update({ barId: bar.id })}>
              {bar.name}
              <span className={cn('font-mono text-label', draft.barId === bar.id ? 'text-ink/70' : 'text-fg-3')}>
                {formatWeight(bar.weightKg, unit, { maxDecimals: 0 })}
              </span>
            </Chip>
          ))}
        </div>
      </Field>

      <Field label="Plates you have" unit={unit}>
        <div role="group" aria-label="Plates you have" className="flex flex-wrap gap-2">
          {equipment.plates.map((plate) => (
            <Chip key={plate.weightKg} selected={!missing(plate.weightKg)} onClick={() => togglePlate(plate.weightKg)} className="min-w-13 justify-center font-mono">
              {plain(plate.weightKg)}
            </Chip>
          ))}
        </div>
        <p className="mt-3 text-pretty text-sm text-fg-2">
          {jump !== undefined
            ? `Smallest jump on the bar: ${formatWeight(jump, unit)}. Suggested weights never ask for a plate you do not have.`
            : 'With no plates, bar-loaded lifts stay at the weight of the bar.'}
        </p>
      </Field>
    </>
  )
}
