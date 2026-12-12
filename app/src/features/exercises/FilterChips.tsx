import { Star, UserRound } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { useExercises } from '@/data/library'
import { EQUIPMENT, MUSCLE_GROUP_IDS, MUSCLE_GROUPS } from '@/data/types'
import { Chip } from '@/ui/Chip'
import { cn } from '@/ui/cn'
import { toggleIn, type LibraryFilters } from './filters'
import { EQUIPMENT_ORDER } from './labels'

export interface FilterChipsProps {
  value: LibraryFilters
  onChange: (value: LibraryFilters) => void
  /** Chips placed before the muscle groups: a "Selected" toggle, for example. */
  leading?: ReactNode
  /** Offer the Favourites chip. */
  favorites?: boolean
  /** Offer the Custom chip. */
  custom?: boolean
  className?: string
}

const row = 'scroll-x flex gap-2 px-gutter py-1'

/**
 * Two lines of filter chips: muscle groups, then equipment. Chips within a
 * line widen the result (chest or back); the lines narrow each other (chest
 * or back, on a barbell). Each line scrolls sideways and bleeds to the edges
 * of its container, which must not add side padding.
 */
export function FilterChips({ value, onChange, leading, favorites, custom, className }: FilterChipsProps) {
  // Only offer equipment the library actually has.
  const all = useExercises()
  const equipment = useMemo(() => {
    if (!all) return EQUIPMENT_ORDER
    const present = new Set(all.map((exercise) => exercise.equipment))
    return EQUIPMENT_ORDER.filter((id) => present.has(id))
  }, [all])

  return (
    <div className={cn('flex flex-col', className)}>
      <div className={row} role="group" aria-label="Filter by muscle group">
        {leading}
        {MUSCLE_GROUP_IDS.map((group) => (
          <Chip
            key={group}
            selected={value.groups.includes(group)}
            onClick={() => onChange({ ...value, groups: toggleIn(value.groups, group) })}
          >
            {MUSCLE_GROUPS[group].name}
          </Chip>
        ))}
        {favorites ? (
          <Chip
            selected={value.favorites}
            onClick={() => onChange({ ...value, favorites: !value.favorites })}
            leading={<Star />}
          >
            Favourites
          </Chip>
        ) : null}
        {custom ? (
          <Chip selected={value.custom} onClick={() => onChange({ ...value, custom: !value.custom })} leading={<UserRound />}>
            Custom
          </Chip>
        ) : null}
      </div>
      <div className={row} role="group" aria-label="Filter by equipment">
        {equipment.map((id) => (
          <Chip
            key={id}
            selected={value.equipment.includes(id)}
            onClick={() => onChange({ ...value, equipment: toggleIn(value.equipment, id) })}
          >
            {EQUIPMENT[id].name}
          </Chip>
        ))}
      </div>
    </div>
  )
}
