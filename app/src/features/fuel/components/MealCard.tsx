import { Plus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Link } from 'react-router'
import { MEAL_SLOT_LABELS, type Day, type EnergyUnit, type Macros, type MealEntry, type MealSlot } from '@/data/types'
import { cn } from '@/ui/cn'
import { formatEnergy } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { IconTile } from '@/ui/IconTile'
import { ListRow, listSeparators } from '@/ui/ListRow'
import { duration, ease } from '@/ui/motion'
import { SwipeRow } from '@/ui/SwipeRow'
import { addFoodPath, macroLine } from '../lib/meals'
import { describeAmount } from '../lib/portions'
import { energyLabel } from '../lib/units'
import { MEAL_ICONS } from './mealIcons'

export interface MealCardProps {
  slot: MealSlot
  entries: readonly MealEntry[]
  totals: Macros
  day: Day
  energyUnit: EnergyUnit
  /** Ids of the foods measured in millilitres, so their amounts read `ml`. */
  liquidFoodIds: ReadonlySet<string>
  onOpenMeal: (slot: MealSlot) => void
  onOpenEntry: (entry: MealEntry) => void
  onDeleteEntry: (entry: MealEntry) => void
}

/**
 * One meal of the day: its total, a way to add to it, and what was eaten.
 * Tap an entry to change it, swipe it away to remove it. The header opens
 * the meal's own actions.
 */
export function MealCard({ slot, entries, totals, day, energyUnit, liquidFoodIds, onOpenMeal, onOpenEntry, onDeleteEntry }: MealCardProps) {
  const label = MEAL_SLOT_LABELS[slot]
  const Icon = MEAL_ICONS[slot]
  const empty = entries.length === 0

  return (
    <section aria-label={label} data-meal={slot} className="hl overflow-hidden rounded-lg border border-line bg-surface-1">
      <div className="flex items-center gap-1 pr-2.5">
        <button
          type="button"
          onClick={() => {
            haptics.tap()
            onOpenMeal(slot)
          }}
          className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/5"
        >
          <IconTile>
            <Icon />
          </IconTile>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-semibold text-fg">{label}</span>
            <span className="mt-0.5 block truncate text-sm text-fg-2">{empty ? 'Nothing logged' : macroLine(totals)}</span>
          </span>
          {empty ? null : (
            <span className="flex shrink-0 items-baseline gap-1 pr-1.5">
              <span className="display text-xl leading-none text-fg">{formatEnergy(totals.kcal, energyUnit, { unit: false })}</span>
              <span className="unit">{energyLabel(energyUnit)}</span>
            </span>
          )}
        </button>
        <IconButton asChild label={`Add to ${label.toLowerCase()}`} variant="soft" size="sm">
          <Link to={addFoodPath(day, slot)}>
            <Plus />
          </Link>
        </IconButton>
      </div>

      {empty ? null : (
        <div role="list" className={cn('border-t border-line', listSeparators, '[&>*+*]:before:left-4')}>
          <AnimatePresence initial={false}>
            {entries.map((entry) => (
              <motion.div
                key={entry.id}
                role="listitem"
                data-entry={entry.id}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1, transition: { duration: duration.slow, ease: ease.emph } }}
                exit={{ height: 0, opacity: 0, transition: { duration: duration.base, ease: ease.in } }}
                style={{ overflow: 'hidden' }}
              >
                <SwipeRow onDelete={() => onDeleteEntry(entry)} actionLabel="Remove">
                  <ListRow
                    title={entry.name}
                    subtitle={[describeAmount(entry, entry.foodId ? liquidFoodIds.has(entry.foodId) : false), macroLine(entry.macros)].filter(Boolean).join(' · ')}
                    trailing={
                      <span className="flex items-baseline gap-1">
                        <span className="text-base font-medium text-fg tabular-nums">{formatEnergy(entry.macros.kcal, energyUnit, { unit: false })}</span>
                        <span className="unit">{energyLabel(energyUnit)}</span>
                      </span>
                    }
                    onClick={() => onOpenEntry(entry)}
                  />
                </SwipeRow>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </section>
  )
}
