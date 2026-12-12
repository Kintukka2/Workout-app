import { ArrowLeft, Bookmark, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSettings } from '@/data/hooks'
import { foodsRepo } from '@/data/repos'
import type { Day, MealEntry, MealSlot } from '@/data/types'
import { Button } from '@/ui/Button'
import { confirm } from '@/ui/confirm'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount, formatEnergy } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { List, ListRow } from '@/ui/ListRow'
import { Sheet } from '@/ui/Sheet'
import { toast } from '@/ui/toast'
import { MacroReadout } from '../components/parts'
import { announceAdded, nextEntryTime, reportFailure } from '../lib/entries'
import { macroLine, SLOT_WORDS } from '../lib/meals'
import { describeAmount } from '../lib/portions'
import { addSavedMeal, describeItems, mealTotals, type SavedMeal } from '../lib/savedMeals'

export interface SavedMealsSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  meals: readonly SavedMeal[]
  /** Open on this meal's details rather than the list. */
  initial?: SavedMeal | null
  /** Meal and day the foods are added to. */
  slot: MealSlot
  day: Day
  onAdded?: (entries: MealEntry[]) => void
}

/** Saved meals: several foods added to the diary in one tap. The list, and one meal's contents. */
export function SavedMealsSheet({ open, onOpenChange, meals, initial, slot, day, onAdded }: SavedMealsSheetProps) {
  const { units } = useSettings()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Each opening starts on the list, or on the meal it was opened for.
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setSelectedId(initial?.id ?? null)
  }
  const selected = meals.find((meal) => meal.id === selectedId) ?? null

  const add = async (meal: SavedMeal) => {
    if (busy) return
    setBusy(true)
    try {
      const entries = await addSavedMeal(meal, slot, day, await nextEntryTime(day))
      haptics.success()
      announceAdded(entries, slot, units.energy, `${meal.name} · ${formatCount(entries.length, 'food')}`)
      onAdded?.(entries)
      onOpenChange(false)
    } catch (error) {
      reportFailure(error)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (meal: SavedMeal) => {
    const ok = await confirm({
      title: `Delete ${meal.name}?`,
      description: 'The saved meal goes. What you already logged with it stays in the diary.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await foodsRepo.remove(meal.id)
      toast(`${meal.name} deleted`)
      setSelectedId(null)
    } catch (error) {
      reportFailure(error)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={selected ? selected.name : 'Saved meals'}
      description={selected ? `${formatCount(selected.mealItems.length, 'food')} · ${formatEnergy(mealTotals(selected.mealItems).kcal, units.energy)}` : 'Several foods in one tap.'}
      headerAction={
        selected && !initial ? (
          <IconButton label="Back to saved meals" size="sm" variant="soft" onClick={() => setSelectedId(null)}>
            <ArrowLeft />
          </IconButton>
        ) : undefined
      }
      footer={
        selected ? (
          <div className="flex items-center gap-3">
            <IconButton label="Delete saved meal" variant="danger" size="lg" onClick={() => void remove(selected)}>
              <Trash2 />
            </IconButton>
            <Button variant="primary" size="lg" className="min-w-0 flex-1" haptic={false} loading={busy} onClick={() => void add(selected)}>
              Add to {SLOT_WORDS[slot]}
            </Button>
          </div>
        ) : undefined
      }
    >
      {selected ? (
        <div className="flex flex-col gap-4 pt-1">
          <MacroReadout macros={mealTotals(selected.mealItems)} energyUnit={units.energy} animated={false} />
          <List variant="plain">
            {selected.mealItems.map((item, index) => (
              <ListRow
                key={`${item.foodId ?? item.name}-${index}`}
                title={item.name}
                subtitle={[describeAmount(item), macroLine(item.macros)].filter(Boolean).join(' · ')}
                trailing={<span className="text-base font-medium text-fg tabular-nums">{formatEnergy(item.macros.kcal, units.energy)}</span>}
              />
            ))}
          </List>
        </div>
      ) : meals.length === 0 ? (
        <EmptyState
          icon={<Bookmark />}
          title="No saved meals yet"
          body="Log a meal you eat often, tap its name in the diary and choose Save as a meal. It then waits here."
        />
      ) : (
        <List variant="plain" className="pt-1">
          {meals.map((meal) => (
            <div key={meal.id} className="flex items-center" data-saved-meal={meal.name}>
              <ListRow
                className="min-w-0 flex-1"
                size="lg"
                title={meal.name}
                subtitle={`${describeItems(meal.mealItems)} · ${formatEnergy(mealTotals(meal.mealItems).kcal, units.energy)}`}
                onClick={() => setSelectedId(meal.id)}
              />
              <IconButton label={`Add ${meal.name} to ${SLOT_WORDS[slot]}`} variant="soft" size="sm" disabled={busy} onClick={() => void add(meal)}>
                <Plus />
              </IconButton>
            </div>
          ))}
        </List>
      )}
    </Sheet>
  )
}
