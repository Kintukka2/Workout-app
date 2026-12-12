import { Flame, Pill, Plus } from 'lucide-react'
import { nutritionRepo } from '@/data/repos'
import type { Day, NutritionDay } from '@/data/types'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Checkbox } from '@/ui/Checkbox'
import { cn } from '@/ui/cn'
import { EmptyState } from '@/ui/EmptyState'
import { listSeparators } from '@/ui/ListRow'
import { Num } from '@/ui/Num'
import { reportFailure } from '../lib/entries'
import { describeSupplement, SUPPLEMENT_SUGGESTIONS, type SupplementStreak } from '../lib/supplements'

export interface SupplementsCardProps {
  day: Day
  /** The day's scheduled supplements with whether each was taken. */
  items: NutritionDay['supplements']
  /** Current streaks by supplement id, as of today. */
  streaks: ReadonlyMap<string, SupplementStreak>
  /** True when no supplement exists at all (rather than none being scheduled for the day). */
  none: boolean
  onAdd: () => void
}

/** The day's supplements as a checklist. Each keeps a streak of scheduled days taken in a row. */
export function SupplementsCard({ day, items, streaks, none, onAdd }: SupplementsCardProps) {
  const toggle = async (supplementId: string, taken: boolean) => {
    try {
      await nutritionRepo.setSupplementTaken(supplementId, taken, day)
    } catch (error) {
      reportFailure(error)
    }
  }

  const start = async ({ short: _short, ...supplement }: (typeof SUPPLEMENT_SUGGESTIONS)[number]) => {
    try {
      await nutritionRepo.createSupplement(supplement)
    } catch (error) {
      reportFailure(error)
    }
  }

  if (none) {
    return (
      <Card padding="none" data-fuel="supplements">
        <EmptyState
          icon={<Pill />}
          title="No supplements yet"
          body="Tick off creatine or anything else you take, and keep a streak for each."
          action={
            <div className="flex flex-col items-center gap-3">
              <div className="flex flex-wrap justify-center gap-2">
                {SUPPLEMENT_SUGGESTIONS.map((suggestion) => (
                  <Button key={suggestion.name} size="sm" leading={<Plus className="size-4" />} onClick={() => void start(suggestion)}>
                    {suggestion.short}
                  </Button>
                ))}
              </div>
              <Button size="sm" variant="ghost" onClick={onAdd}>
                Add your own
              </Button>
            </div>
          }
        />
      </Card>
    )
  }

  if (items.length === 0) {
    return (
      <Card padding="md" data-fuel="supplements">
        <p className="text-sm text-fg-2">Nothing is scheduled for this day.</p>
      </Card>
    )
  }

  return (
    <div role="list" data-fuel="supplements" className={cn('hl overflow-hidden rounded-lg border border-line bg-surface-1', listSeparators, '[&>*+*]:before:left-[3.75rem]')}>
      {items.map(({ supplement, taken }) => {
        const streak = streaks.get(supplement.id)?.current ?? 0
        return (
          <div key={supplement.id} role="listitem" data-supplement={supplement.name}>
            <Checkbox
              checked={taken}
              onChange={(next) => void toggle(supplement.id, next)}
              shape="circle"
              size="lg"
              haptic="success"
              className="min-h-16 gap-3 px-4 py-2.5 transition-colors duration-(--dur-base) ease-out active:bg-white/5"
            >
              <span className="flex items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-medium text-fg">{supplement.name}</span>
                  <span className="mt-0.5 block truncate text-sm text-fg-2">{describeSupplement(supplement)}</span>
                </span>
                {streak > 0 ? (
                  <span className="flex shrink-0 items-center gap-1" aria-label={`${streak} day streak`}>
                    <Flame aria-hidden className="size-3.5 text-fg-2" />
                    <Num value={streak} className="display text-xl leading-none text-fg" />
                    <span className="unit">d</span>
                  </span>
                ) : null}
              </span>
            </Checkbox>
          </div>
        )
      })}
    </div>
  )
}
