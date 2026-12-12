import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSettings } from '@/data/hooks'
import { nutritionRepo } from '@/data/repos'
import type { Day, Macros, MealEntry, MealSlot } from '@/data/types'
import { macrosToKcal } from '@/domain/nutrition'
import { round } from '@/domain/units'
import { Button } from '@/ui/Button'
import { formatEnergy } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { NumberPad } from '@/ui/NumberPad'
import { Sheet } from '@/ui/Sheet'
import { TextField } from '@/ui/TextField'
import { Field, MealPicker, NumberTile } from '../components/parts'
import { announceAdded, removeEntryWithUndo, reportFailure, timeOnDay } from '../lib/entries'
import { useKeep, useSheetTarget } from '../lib/hooks'
import { SLOT_WORDS } from '../lib/meals'
import { energyLabel, energyToKcal, energyValue } from '../lib/units'

/** What the sheet is open for: a new quick add, or changing one. */
export interface QuickAddTarget {
  entry?: MealEntry
}

export interface QuickAddSheetProps {
  /** `null` closes the sheet. */
  target: QuickAddTarget | null
  onClose: () => void
  meal: MealSlot
  day: Day
  onLogged?: (entry: MealEntry) => void
}

type FieldId = 'energy' | 'protein' | 'carbs' | 'fat'
const FIELDS: readonly FieldId[] = ['energy', 'protein', 'carbs', 'fat']
const FIELD_LABELS: Record<FieldId, string> = { energy: 'Energy', protein: 'Protein', carbs: 'Carbs', fat: 'Fat' }

/** Energy and macros straight into the diary, without a food: a restaurant meal, a label read off a packet. */
export function QuickAddSheet({ target, ...rest }: QuickAddSheetProps) {
  const sheet = useSheetTarget(target)
  if (!sheet) return null
  return <QuickAddBody key={sheet.seq} open={sheet.open} entry={sheet.target.entry} {...rest} />
}

function QuickAddBody({ open, entry, onClose, meal, day, onLogged }: Omit<QuickAddSheetProps, 'target'> & { open: boolean; entry?: MealEntry }) {
  const { units } = useSettings()
  const [name, setName] = useState(entry && entry.name !== 'Quick add' ? entry.name : '')
  const [values, setValues] = useState<Record<FieldId, number | null>>(() =>
    entry
      ? {
          energy: energyValue(entry.macros.kcal, units.energy),
          protein: round(entry.macros.proteinG, 1),
          carbs: round(entry.macros.carbsG, 1),
          fat: round(entry.macros.fatG, 1),
        }
      : { energy: null, protein: null, carbs: null, fat: null },
  )
  const [slot, setSlot] = useState<MealSlot>(entry?.meal ?? meal)
  const [field, setField] = useState<FieldId | null>(null)
  const [busy, setBusy] = useState(false)

  const grams = { proteinG: values.protein ?? 0, carbsG: values.carbs ?? 0, fatG: values.fat ?? 0 }
  const fromMacros = macrosToKcal(grams)
  const typedKcal = values.energy == null ? null : energyToKcal(values.energy, units.energy)
  const kcal = typedKcal ?? fromMacros
  const valid = kcal > 0
  // Say so when the typed energy and the macros disagree by more than a sixth.
  const mismatch = typedKcal != null && fromMacros > 0 && Math.abs(typedKcal - fromMacros) / Math.max(typedKcal, fromMacros) > 1 / 6

  const submit = async () => {
    if (busy || !valid) return
    setBusy(true)
    try {
      const macros: Macros = { kcal, ...grams }
      if (entry) {
        await nutritionRepo.updateEntry(entry.id, { name: name.trim() || 'Quick add', macros, meal: slot })
        haptics.success()
      } else {
        const input: Parameters<typeof nutritionRepo.quickAdd>[0] = { name, macros, meal: slot, day }
        const ts = timeOnDay(day)
        if (ts !== undefined) input.ts = ts
        const logged = await nutritionRepo.quickAdd(input)
        haptics.success()
        announceAdded([logged], slot, units.energy)
        onLogged?.(logged)
      }
      setField(null)
      onClose()
    } catch (error) {
      reportFailure(error)
    } finally {
      setBusy(false)
    }
  }

  // The pad keeps showing its field while it slides away.
  const padField = useKeep(field ?? undefined) ?? 'energy'
  const next = field ? FIELDS[FIELDS.indexOf(field) + 1] : undefined

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(value) => !value && onClose()}
        title={entry ? 'Edit quick add' : 'Quick add'}
        description="Energy and macros without a food."
        footer={
          <div className="flex items-center gap-3">
            {entry ? (
              <IconButton
                label="Remove from the diary"
                variant="danger"
                size="lg"
                onClick={() => {
                  onClose()
                  void removeEntryWithUndo(entry)
                }}
              >
                <Trash2 />
              </IconButton>
            ) : null}
            <Button variant="primary" size="lg" className="min-w-0 flex-1" haptic={false} loading={busy} disabled={!valid} onClick={() => void submit()}>
              {entry ? 'Save' : `Add to ${SLOT_WORDS[slot]}`}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5 pt-1">
          <TextField label="Name" value={name} onChange={setName} placeholder="Quick add" maxLength={60} autoComplete="off" enterKeyHint="done" />

          <Field
            label="What it contains"
            hint={
              typedKcal == null && fromMacros > 0
                ? `${formatEnergy(fromMacros, units.energy)} from the macros`
                : mismatch
                  ? `Macros add up to ${formatEnergy(fromMacros, units.energy)}`
                  : undefined
            }
          >
            <div className="grid grid-cols-4 gap-2">
              {FIELDS.map((id) => (
                <NumberTile
                  key={id}
                  label={FIELD_LABELS[id]}
                  value={values[id]}
                  unit={id === 'energy' ? energyLabel(units.energy) : 'g'}
                  decimals={id === 'energy' ? 0 : 1}
                  active={field === id}
                  onPress={() => setField(id)}
                />
              ))}
            </div>
          </Field>

          <Field label="Meal">
            <MealPicker value={slot} onChange={setSlot} />
          </Field>
        </div>
      </Sheet>

      <NumberPad
        open={open && field !== null}
        onOpenChange={(value) => !value && setField(null)}
        label={FIELD_LABELS[padField]}
        unit={padField === 'energy' ? energyLabel(units.energy) : 'g'}
        value={values[padField]}
        onChange={(value) => setValues((current) => ({ ...current, [padField]: value }))}
        step={padField === 'energy' ? (units.energy === 'kJ' ? 200 : 50) : 5}
        decimals={padField === 'energy' ? 0 : 1}
        max={padField === 'energy' ? 30000 : 1000}
        hint={valid ? `${formatEnergy(kcal, units.energy)} in total` : 'Type the energy, the macros, or both.'}
        onNext={next ? () => setField(next) : undefined}
        nextLabel={next ? FIELD_LABELS[next] : undefined}
      />
    </>
  )
}
