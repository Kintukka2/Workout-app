import { Pencil, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSettings } from '@/data/hooks'
import { nutritionRepo } from '@/data/repos'
import type { Day, Food, MealEntry, MealSlot } from '@/data/types'
import { scaleMacros } from '@/domain/nutrition'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { formatEnergy, formatNumber } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { NumberPad } from '@/ui/NumberPad'
import { Sheet } from '@/ui/Sheet'
import { Stepper } from '@/ui/Stepper'
import { Field, MacroReadout, MealPicker } from '../components/parts'
import { announceAdded, logPortion, removeEntryWithUndo, reportFailure } from '../lib/entries'
import { useLastPortions, useSheetTarget } from '../lib/hooks'
import { macroLine, SLOT_WORDS } from '../lib/meals'
import type { OffProduct } from '../lib/off'
import {
  BY_WEIGHT,
  convertPortion,
  formatMass,
  formatQuantity,
  massUnit,
  MAX_GRAMS,
  MAX_SERVINGS,
  portionGrams,
  portionLabel,
  portionMacros,
  portionOfEntry,
  quantityStep,
  quickQuantities,
  servingBase,
  startingPortion,
  type Portion,
} from '../lib/portions'

/** What the portion sheet is open for. */
export interface PortionTarget {
  food: Food
  /** The online product behind `food`, when it has not been saved on the device yet. */
  product?: OffProduct
  /** Change this entry instead of adding one. */
  entry?: MealEntry
}

export interface PortionSheetProps {
  /** `null` closes the sheet. */
  target: PortionTarget | null
  onClose: () => void
  /** Meal and day a new entry goes to. The meal can be changed in the sheet. */
  meal: MealSlot
  day: Day
  onLogged?: (entry: MealEntry) => void
  /** Offers "Edit food" for foods saved on the device. */
  onEditFood?: (food: Food) => void
}

/**
 * How much of a food: in grams or in the food's own servings, with the
 * macros updating as the amount changes. Adds an entry, or changes one.
 */
export function PortionSheet({ target, ...rest }: PortionSheetProps) {
  const sheet = useSheetTarget(target)
  if (!sheet) return null
  return <PortionSheetBody key={sheet.seq} open={sheet.open} target={sheet.target} {...rest} />
}

function PortionSheetBody({ open, target, onClose, meal, day, onLogged, onEditFood }: Omit<PortionSheetProps, 'target'> & { open: boolean; target: PortionTarget }) {
  const { units } = useSettings()
  const [lastPortions, remember] = useLastPortions()
  const { food, product, entry } = target

  // An entry is changed from its own snapshot: what was eaten then, not what the food says now.
  const basis = useMemo<Food>(
    () => (entry && entry.amountG > 0 ? { ...food, per100: scaleMacros(entry.macros, 100 / entry.amountG) } : food),
    [food, entry],
  )
  const [portion, setPortion] = useState<Portion>(() => (entry ? portionOfEntry(food, entry) : startingPortion(food, lastPortions)))
  const [slot, setSlot] = useState<MealSlot>(entry?.meal ?? meal)
  const [padOpen, setPadOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const unit = massUnit(food)
  const byWeight = portion.serving === BY_WEIGHT
  const serving = byWeight ? undefined : food.servings[portion.serving]
  const grams = portionGrams(basis, portion)
  const macros = portionMacros(basis, portion)
  const per100 = basis.per100
  const step = quantityStep(basis, portion.serving)

  const submit = async () => {
    if (busy || !(grams > 0)) return
    setBusy(true)
    try {
      if (entry) {
        await nutritionRepo.updateEntry(entry.id, { amountG: grams, servingLabel: portionLabel(basis, portion), meal: slot })
        haptics.success()
      } else {
        const logged = await logPortion(product ? { food, product, portion, meal: slot, day } : { food, portion, meal: slot, day })
        if (logged.foodId) remember(logged.foodId, portion)
        haptics.success()
        announceAdded([logged], slot, units.energy)
        onLogged?.(logged)
      }
      setPadOpen(false)
      onClose()
    } catch (error) {
      reportFailure(error)
    } finally {
      setBusy(false)
    }
  }

  const remove = () => {
    if (!entry) return
    onClose()
    void removeEntryWithUndo(entry)
  }

  const action = entry ? 'Save' : `Add to ${SLOT_WORDS[slot]}`

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => !next && onClose()}
        title={food.name}
        description={`${food.brand ? `${food.brand} · ` : ''}Per 100 ${unit}: ${formatEnergy(per100.kcal, units.energy)} · ${macroLine(per100)}`}
        footer={
          <div className="flex items-center gap-3">
            {entry ? (
              <IconButton label="Remove from the diary" variant="danger" size="lg" onClick={remove}>
                <Trash2 />
              </IconButton>
            ) : null}
            <Button variant="primary" size="lg" className="min-w-0 flex-1" haptic={false} loading={busy} disabled={!(grams > 0)} onClick={() => void submit()}>
              {action}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5 pt-1">
          <MacroReadout macros={macros} energyUnit={units.energy} />

          <Field label="Amount" hint={byWeight ? undefined : `= ${formatMass(grams, food.liquid)}`}>
            {food.servings.length > 0 ? (
              <div className="mb-4 flex flex-wrap gap-2">
                {food.servings.map((option, index) => (
                  <Chip key={`${option.label}-${index}`} selected={portion.serving === index} onClick={() => setPortion(convertPortion(basis, portion, index))}>
                    {option.label} · {formatMass(option.grams, food.liquid)}
                  </Chip>
                ))}
                <Chip selected={byWeight} onClick={() => setPortion(convertPortion(basis, portion, BY_WEIGHT))}>
                  {unit === 'ml' ? 'Millilitres' : 'Grams'}
                </Chip>
              </div>
            ) : null}

            <div className="flex justify-center">
              <Stepper
                size="lg"
                label={byWeight ? `Amount in ${unit}` : 'Servings'}
                value={portion.quantity}
                onChange={(quantity) => setPortion((current) => ({ ...current, quantity }))}
                step={step}
                min={0}
                max={byWeight ? MAX_GRAMS : MAX_SERVINGS}
                unit={byWeight ? unit : `× ${servingBase(serving?.label ?? 'serving')}`}
                format={byWeight ? (value) => formatNumber(value, { maxDecimals: 1 }) : formatQuantity}
                onValuePress={() => setPadOpen(true)}
              />
            </div>

            {/* Five equal segments across the sheet: each a full target, none crowding its neighbour. */}
            <div role="group" aria-label="Common amounts" data-fuel="quick-amounts" className="mt-4 grid grid-cols-5 gap-2">
              {quickQuantities(basis, portion.serving).map((quantity) => (
                <Chip
                  key={quantity}
                  className="h-11 justify-center px-0 text-sm"
                  selected={portion.quantity === quantity}
                  onClick={() => setPortion((current) => ({ ...current, quantity }))}
                >
                  {byWeight ? `${quantity} ${unit}` : formatQuantity(quantity)}
                </Chip>
              ))}
            </div>
          </Field>

          <Field label="Meal">
            <MealPicker value={slot} onChange={setSlot} />
          </Field>

          {!entry && !product && onEditFood ? (
            <div className="-mt-1 flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                leading={<Pencil className="size-4" />}
                onClick={() => {
                  onClose()
                  onEditFood(food)
                }}
              >
                Edit food
              </Button>
            </div>
          ) : null}
        </div>
      </Sheet>

      <NumberPad
        open={open && padOpen}
        onOpenChange={setPadOpen}
        label={byWeight ? (unit === 'ml' ? 'Millilitres' : 'Grams') : 'Servings'}
        unit={byWeight ? unit : `× ${servingBase(serving?.label ?? 'serving')}`}
        value={portion.quantity > 0 ? portion.quantity : null}
        onChange={(value) => setPortion((current) => ({ ...current, quantity: value ?? 0 }))}
        step={step}
        decimals={byWeight ? 1 : 2}
        max={byWeight ? MAX_GRAMS : MAX_SERVINGS}
        hint={`${formatEnergy(macros.kcal, units.energy)} · ${macroLine(macros)}`}
        onNext={() => void submit()}
        nextLabel={entry ? 'Save' : 'Add'}
      />
    </>
  )
}
