import { ArrowLeft, BookmarkPlus, Copy, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useNutritionDay, useSettings } from '@/data/hooks'
import { nutritionRepo } from '@/data/repos'
import { MEAL_SLOT_LABELS, type Day, type MealEntry, type MealSlot, type NutritionDay } from '@/data/types'
import { addDays } from '@/domain/dates'
import { Button } from '@/ui/Button'
import { formatCount, formatEnergy } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { IconTile } from '@/ui/IconTile'
import { List, ListRow } from '@/ui/ListRow'
import { Sheet } from '@/ui/Sheet'
import { TextField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { MacroReadout } from '../components/parts'
import { announceAdded, removeEntries, reportFailure, restoreEntry } from '../lib/entries'
import { useSheetTarget } from '../lib/hooks'
import { addFoodPath, SLOT_WORDS } from '../lib/meals'
import { saveMeal, suggestMealName } from '../lib/savedMeals'

export interface MealSheetProps {
  /** The meal the sheet is open for; `null` closes it. */
  slot: MealSlot | null
  onClose: () => void
  day: Day
  today: Day
  /** The selected day's diary. */
  data: NutritionDay
}

/** One meal's totals and what can be done with it: add, copy from the day before, save as a meal, clear. */
export function MealSheet({ slot, ...rest }: MealSheetProps) {
  const sheet = useSheetTarget(slot)
  if (!sheet) return null
  return <MealSheetBody key={sheet.seq} open={sheet.open} slot={sheet.target} {...rest} />
}

function MealSheetBody({ open, slot, onClose, day, today, data }: Omit<MealSheetProps, 'slot'> & { open: boolean; slot: MealSlot }) {
  const { units } = useSettings()
  const navigate = useNavigate()
  const previousDay = addDays(day, -1)
  const previous = useNutritionDay(previousDay)
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  const label = MEAL_SLOT_LABELS[slot]
  const meal = data.meals[slot]
  const before = previous?.meals[slot]
  const dayBefore = day === today ? 'yesterday' : 'the day before'
  const summary = (entries: readonly MealEntry[], kcal: number) => `${formatCount(entries.length, 'food')} · ${formatEnergy(kcal, units.energy)}`

  const copy = async () => {
    try {
      const copies = await nutritionRepo.copyEntries(previousDay, day, slot)
      haptics.success()
      announceAdded(copies, slot, units.energy, `${formatCount(copies.length, 'food')} from ${dayBefore}`)
      onClose()
    } catch (error) {
      reportFailure(error)
    }
  }

  const clear = async () => {
    const entries = [...meal.entries]
    try {
      await removeEntries(entries)
      toast.undo(`${label} cleared`, () => void Promise.all(entries.map(restoreEntry)).catch(reportFailure), {
        description: formatCount(entries.length, 'food'),
      })
      onClose()
    } catch (error) {
      reportFailure(error)
    }
  }

  const save = async () => {
    if (busy) return
    setBusy(true)
    try {
      const saved = await saveMeal(name.trim() || label, meal.entries)
      if (saved) toast.success('Meal saved', { description: `${saved.name} · add it again from Add food` })
      onClose()
    } catch (error) {
      reportFailure(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={naming ? 'Save as a meal' : label}
      description={naming ? 'A saved meal adds all of its foods in one tap.' : meal.entries.length > 0 ? summary(meal.entries, meal.totals.kcal) : 'Nothing logged'}
      headerAction={
        naming ? (
          <IconButton label="Back" size="sm" variant="soft" onClick={() => setNaming(false)}>
            <ArrowLeft />
          </IconButton>
        ) : undefined
      }
      footer={
        naming ? (
          <Button variant="primary" size="lg" block loading={busy} onClick={() => void save()}>
            Save meal
          </Button>
        ) : (
          <Button
            variant="primary"
            size="lg"
            block
            leading={<Plus className="size-5" />}
            onClick={() => {
              onClose()
              void navigate(addFoodPath(day, slot))
            }}
          >
            Add to {SLOT_WORDS[slot]}
          </Button>
        )
      }
    >
      {naming ? (
        <div className="pt-1">
          <TextField label="Name" value={name} onChange={setName} placeholder={label} maxLength={60} autoComplete="off" enterKeyHint="done" />
          <p className="mt-3 text-sm text-pretty text-fg-2">{meal.entries.map((entry) => entry.name).join(', ')}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4 pt-1">
          {meal.entries.length > 0 ? <MacroReadout macros={meal.totals} energyUnit={units.energy} animated={false} /> : null}
          <List variant="plain">
            <ListRow
              leading={
                <IconTile size="sm">
                  <Copy />
                </IconTile>
              }
              title={`Copy from ${dayBefore}`}
              subtitle={before === undefined ? ' ' : before.entries.length > 0 ? summary(before.entries, before.totals.kcal) : `Nothing logged for ${SLOT_WORDS[slot]} then`}
              disabled={!before || before.entries.length === 0}
              onClick={() => void copy()}
            />
            <ListRow
              leading={
                <IconTile size="sm">
                  <BookmarkPlus />
                </IconTile>
              }
              title="Save as a meal"
              subtitle="Add these foods again in one tap"
              disabled={meal.entries.length === 0}
              onClick={() => {
                setName(suggestMealName(label, meal.entries))
                setNaming(true)
              }}
            />
            <ListRow
              leading={
                <IconTile size="sm" tone="coral">
                  <Trash2 />
                </IconTile>
              }
              title={`Clear ${SLOT_WORDS[slot]}`}
              subtitle="Remove everything logged for this meal"
              disabled={meal.entries.length === 0}
              onClick={() => void clear()}
            />
          </List>
        </div>
      )}
    </Sheet>
  )
}
