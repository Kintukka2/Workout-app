import { History } from 'lucide-react'
import { useState } from 'react'
import { useNutritionDay, useSettings } from '@/data/hooks'
import { nutritionRepo } from '@/data/repos'
import { MEAL_SLOT_LABELS, MEAL_SLOTS, type Day, type MealEntry, type MealSlot } from '@/data/types'
import { addDays } from '@/domain/dates'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount, formatDate, formatEnergy } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconTile } from '@/ui/IconTile'
import { List, ListRow } from '@/ui/ListRow'
import { Sheet } from '@/ui/Sheet'
import { SkeletonRow } from '@/ui/Skeleton'
import { MEAL_ICONS } from '../components/mealIcons'
import { announceAdded, reportFailure } from '../lib/entries'

export interface YesterdaySheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The day being filled. Entries are copied from the day before it. */
  day: Day
  today: Day
  onCopied?: (entries: MealEntry[]) => void
}

/** Copy one meal, or the whole day, from the day before. */
export function YesterdaySheet({ open, onOpenChange, day, today, onCopied }: YesterdaySheetProps) {
  const { units } = useSettings()
  const previousDay = addDays(day, -1)
  const previous = useNutritionDay(previousDay)
  const [busy, setBusy] = useState(false)
  const from = day === today ? 'yesterday' : formatDate(previousDay, 'weekday')

  const copy = async (slot?: MealSlot) => {
    if (busy) return
    setBusy(true)
    try {
      const copies = await nutritionRepo.copyEntries(previousDay, day, slot)
      haptics.success()
      announceAdded(copies, slot ?? null, units.energy, `${formatCount(copies.length, 'food')} from ${from}`)
      onCopied?.(copies)
      onOpenChange(false)
    } catch (error) {
      reportFailure(error)
    } finally {
      setBusy(false)
    }
  }

  const slots = MEAL_SLOTS.filter((slot) => (previous?.meals[slot].entries.length ?? 0) > 0)

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={day === today ? 'Copy from yesterday' : `Copy from ${formatDate(previousDay, 'weekday')}`}
      description="Entries are copied as they were logged. Change any of them afterwards."
      footer={
        previous && previous.entries.length > 0 ? (
          <Button variant="primary" size="lg" block haptic={false} loading={busy} onClick={() => void copy()}>
            Copy the whole day · {formatEnergy(previous.totals.kcal, units.energy)}
          </Button>
        ) : undefined
      }
    >
      {previous === undefined ? (
        <div>
          <SkeletonRow className="px-0" />
          <SkeletonRow className="px-0" />
        </div>
      ) : previous.entries.length === 0 ? (
        <EmptyState icon={<History />} title={`Nothing was logged ${from}`} body="Once a day has entries, the next day can start as a copy of it." />
      ) : (
        <List variant="plain" inset="leading" className="pt-1">
          {slots.map((slot) => {
            const meal = previous.meals[slot]
            const Icon = MEAL_ICONS[slot]
            return (
              <ListRow
                key={slot}
                size="lg"
                leading={
                  <IconTile>
                    <Icon />
                  </IconTile>
                }
                title={MEAL_SLOT_LABELS[slot]}
                subtitle={`${formatCount(meal.entries.length, 'food')} · ${formatEnergy(meal.totals.kcal, units.energy)}`}
                trailing={
                  <Button size="sm" disabled={busy} aria-label={`Copy ${MEAL_SLOT_LABELS[slot].toLowerCase()}`} onClick={() => void copy(slot)}>
                    Copy
                  </Button>
                }
              />
            )
          })}
        </List>
      )}
    </Sheet>
  )
}
