import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSettings } from '@/data/hooks'
import { foodsRepo } from '@/data/repos'
import type { Food, Macros } from '@/data/types'
import { macrosToKcal } from '@/domain/nutrition'
import { round } from '@/domain/units'
import { Button } from '@/ui/Button'
import { confirm } from '@/ui/confirm'
import { formatEnergy } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { NumberPad } from '@/ui/NumberPad'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Sheet } from '@/ui/Sheet'
import { TextField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { Field, NumberTile, PadField } from '../components/parts'
import { cleanBarcode, isBarcodeLength } from '../lib/barcode'
import { reportFailure } from '../lib/entries'
import { useKeep, useSheetTarget } from '../lib/hooks'
import { energyLabel, energyToKcal, energyValue } from '../lib/units'

/** What the form is open for: a food to change, or a new one, optionally with a name or barcode already known. */
export interface FoodFormTarget {
  food?: Food
  name?: string
  barcode?: string
}

export interface FoodFormSheetProps {
  /** `null` closes the sheet. */
  target: FoodFormTarget | null
  onClose: () => void
  /** Called with the food after it was created or changed. */
  onSaved?: (food: Food, created: boolean) => void
}

type FieldId = 'energy' | 'protein' | 'carbs' | 'fat' | 'fibre' | 'serving'
const MACRO_FIELDS: readonly FieldId[] = ['energy', 'protein', 'carbs', 'fat']
const ORDER: readonly FieldId[] = ['energy', 'protein', 'carbs', 'fat', 'fibre']
const LABELS: Record<FieldId, string> = { energy: 'Energy', protein: 'Protein', carbs: 'Carbs', fat: 'Fat', fibre: 'Fibre', serving: 'Serving weight' }

/** Create a food from a label, or correct one. Values are per 100 g, or per 100 ml for a drink. */
export function FoodFormSheet({ target, ...rest }: FoodFormSheetProps) {
  const sheet = useSheetTarget(target)
  if (!sheet) return null
  return <FoodFormBody key={sheet.seq} open={sheet.open} target={sheet.target} {...rest} />
}

function FoodFormBody({ open, target, onClose, onSaved }: Omit<FoodFormSheetProps, 'target'> & { open: boolean; target: FoodFormTarget }) {
  const { units } = useSettings()
  const { food } = target
  const firstServing = food?.servings[0]

  const [name, setName] = useState(food?.name ?? target.name ?? '')
  const [brand, setBrand] = useState(food?.brand ?? '')
  const [liquid, setLiquid] = useState(food?.liquid ?? false)
  const [values, setValues] = useState<Record<FieldId, number | null>>(() => ({
    energy: food ? energyValue(food.per100.kcal, units.energy) : null,
    protein: food ? round(food.per100.proteinG, 1) : null,
    carbs: food ? round(food.per100.carbsG, 1) : null,
    fat: food ? round(food.per100.fatG, 1) : null,
    fibre: food?.per100.fiberG !== undefined ? round(food.per100.fiberG, 1) : null,
    serving: firstServing ? firstServing.grams : null,
  }))
  const [servingLabel, setServingLabel] = useState(firstServing?.label ?? '')
  const [barcode, setBarcode] = useState(food?.barcode ?? target.barcode ?? '')
  const [field, setField] = useState<FieldId | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const padField = useKeep(field ?? undefined) ?? 'energy'

  const unit = liquid ? 'ml' : 'g'
  const grams = { proteinG: values.protein ?? 0, carbsG: values.carbs ?? 0, fatG: values.fat ?? 0 }
  const fromMacros = macrosToKcal(grams)
  const typedKcal = values.energy == null ? null : energyToKcal(values.energy, units.energy)
  const kcal = typedKcal ?? fromMacros
  const macroSum = grams.proteinG + grams.carbsG + grams.fatG
  const code = cleanBarcode(barcode)

  const nameError = name.trim() === '' ? 'Give the food a name.' : undefined
  const valuesError =
    values.energy == null && macroSum === 0
      ? 'Enter the energy, the macros, or both.'
      : macroSum > 100.5
        ? `100 ${unit} cannot hold ${Math.round(macroSum)} g of protein, carbs and fat.`
        : kcal > 950
          ? 'That is more energy than pure fat. Check the label is per 100, not per pack.'
          : undefined
  const barcodeError = barcode.trim() !== '' && !isBarcodeLength(code) ? 'A barcode has 8, 12, 13 or 14 digits.' : undefined
  const valid = !nameError && !valuesError && !barcodeError

  const save = async () => {
    setSubmitted(true)
    if (!valid || busy) {
      if (!valid) haptics.error()
      return
    }
    setBusy(true)
    try {
      const per100: Macros = { kcal: Math.round(kcal), ...grams }
      if (values.fibre != null) per100.fiberG = values.fibre
      // Nutrients the form does not edit (sugar, salt) are kept on an existing food.
      if (food?.per100.sugarG !== undefined) per100.sugarG = food.per100.sugarG
      if (food?.per100.saturatedFatG !== undefined) per100.saturatedFatG = food.per100.saturatedFatG
      if (food?.per100.saltG !== undefined) per100.saltG = food.per100.saltG
      const serving = values.serving != null && values.serving > 0 ? [{ label: servingLabel.trim() || '1 serving', grams: values.serving }] : []
      const fields = {
        name: name.trim(),
        brand: brand.trim() || undefined,
        liquid: liquid || undefined,
        per100,
        // Further servings of an existing food are kept after the first.
        servings: [...serving, ...(food?.servings.slice(1) ?? [])],
        barcode: code || undefined,
      }
      const saved = food ? await foodsRepo.update(food.id, fields) : await foodsRepo.create(fields)
      haptics.success()
      if (food) toast.success('Food saved', { description: saved.name })
      onClose()
      onSaved?.(saved, !food)
    } catch (error) {
      reportFailure(error)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!food) return
    const ok = await confirm({
      title: `Delete ${food.name}?`,
      description: 'It leaves your foods. Meals already logged with it keep their values.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await foodsRepo.remove(food.id)
      toast(`${food.name} deleted`)
      onClose()
    } catch (error) {
      reportFailure(error)
    }
  }

  const next = field && field !== 'serving' ? ORDER[ORDER.indexOf(field) + 1] : undefined

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(value) => !value && onClose()}
        title={food ? 'Edit food' : 'New food'}
        description="From the nutrition label on the packet."
        size="full"
        footer={
          <div className="flex items-center gap-3">
            {food ? (
              <IconButton label="Delete food" variant="danger" size="lg" onClick={() => void remove()}>
                <Trash2 />
              </IconButton>
            ) : null}
            <Button variant="primary" size="lg" className="min-w-0 flex-1" haptic={false} loading={busy} onClick={() => void save()}>
              {food ? 'Save food' : 'Save and add'}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5 pt-1 pb-2">
          <TextField
            label="Name"
            value={name}
            onChange={setName}
            placeholder="Protein bar, peanut"
            maxLength={80}
            autoComplete="off"
            enterKeyHint="next"
            error={submitted ? nameError : undefined}
          />
          <TextField label="Brand" value={brand} onChange={setBrand} placeholder="Optional" maxLength={40} autoComplete="off" enterKeyHint="done" />

          <Field label="Values per">
            <SegmentedControl
              label="Values per"
              size="sm"
              block
              value={liquid ? 'ml' : 'g'}
              onChange={(value) => setLiquid(value === 'ml')}
              options={[
                { value: 'g', label: '100 g' },
                { value: 'ml', label: '100 ml' },
              ]}
            />
          </Field>

          <Field
            label="Energy and macros"
            hint={typedKcal == null && fromMacros > 0 ? `${formatEnergy(fromMacros, units.energy)} from the macros` : undefined}
          >
            <div className="grid grid-cols-4 gap-2">
              {MACRO_FIELDS.map((id) => (
                <NumberTile
                  key={id}
                  label={LABELS[id]}
                  value={values[id]}
                  unit={id === 'energy' ? energyLabel(units.energy) : 'g'}
                  decimals={id === 'energy' ? 0 : 1}
                  active={field === id}
                  onPress={() => setField(id)}
                />
              ))}
            </div>
            {submitted && valuesError ? (
              <p role="alert" className="mt-2 text-xs text-coral">
                {valuesError}
              </p>
            ) : null}
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <PadField label="Fibre" value={values.fibre} unit="g" placeholder="Optional" onPress={() => setField('fibre')} />
            <PadField label="One serving weighs" value={values.serving} unit={unit} placeholder="Optional" onPress={() => setField('serving')} />
          </div>

          {values.serving != null && values.serving > 0 ? (
            <TextField label="Serving name" value={servingLabel} onChange={setServingLabel} placeholder="1 bar" maxLength={28} autoComplete="off" enterKeyHint="done" />
          ) : null}

          <TextField
            label="Barcode"
            value={barcode}
            onChange={setBarcode}
            inputMode="numeric"
            placeholder="Optional"
            maxLength={20}
            autoComplete="off"
            enterKeyHint="done"
            hint="With a barcode, scanning the packet finds this food."
            error={submitted ? barcodeError : undefined}
          />
        </div>
      </Sheet>

      <NumberPad
        open={open && field !== null}
        onOpenChange={(value) => !value && setField(null)}
        label={LABELS[padField]}
        unit={padField === 'energy' ? energyLabel(units.energy) : padField === 'serving' ? unit : 'g'}
        value={values[padField]}
        onChange={(value) => setValues((current) => ({ ...current, [padField]: value }))}
        step={padField === 'energy' ? (units.energy === 'kJ' ? 100 : 10) : padField === 'serving' ? 5 : 1}
        decimals={padField === 'energy' ? 0 : 1}
        max={padField === 'energy' ? 4000 : padField === 'serving' ? 2000 : 100}
        hint={padField === 'serving' ? 'What one slice, pot or bar weighs.' : `Per 100 ${unit}`}
        onNext={next ? () => setField(next) : undefined}
        nextLabel={next ? LABELS[next] : undefined}
      />
    </>
  )
}
