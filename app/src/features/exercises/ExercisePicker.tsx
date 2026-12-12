/**
 * Exercise picker: the one module of this feature that other features import.
 *
 *   <ExercisePicker open={open} onOpenChange={setOpen} onPick={(exercises) => …} multiple />
 *
 * A full-height sheet over the whole library: search, muscle-group and
 * equipment chips, what was used recently and often, a virtualised list, and
 * a form for creating a custom exercise without leaving the sheet. With
 * `multiple` rows toggle and are numbered in the order they were chosen,
 * which is the order `onPick` receives them in; without it a tap picks and
 * closes. The picker closes itself after `onPick`.
 *
 * Three more components are exported from here, so that this stays the only
 * module of the feature anyone else imports: `ExerciseThumb`, which shows an
 * exercise's still the way the library does; `MuscleFigure`, the small body
 * figure lit by muscle; and `ExerciseLibrary`, the browsable library that the
 * Train tab places under its Exercises tab.
 */
import { ArrowLeft, Plus, SearchX, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useExerciseMetaMap, useExerciseSearch } from '@/data/library'
import { exercisesRepo, type CustomExerciseInput } from '@/data/repos'
import type { Exercise } from '@/data/types'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { cn } from '@/ui/cn'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { Num } from '@/ui/Num'
import { Sheet } from '@/ui/Sheet'
import { SkeletonGroup, SkeletonRow } from '@/ui/Skeleton'
import { SearchField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { CustomExerciseForm } from './CustomExerciseForm'
import { ExerciseList } from './ExerciseList'
import { ExerciseRow } from './ExerciseRow'
import { FilterChips } from './FilterChips'
import { hasFilters, NO_FILTERS, pickerItems, toExerciseFilters, type ExerciseListItem, type LibraryFilters } from './filters'

export { ExerciseLibrary } from './ExerciseLibrary'
export type { ExerciseLibraryProps } from './ExerciseLibrary'
export { ExerciseThumb } from './ExerciseThumb'
export type { ExerciseThumbProps } from './ExerciseThumb'
export { MuscleFigure } from './MuscleFigure'
export type { MuscleFigureProps } from './MuscleFigure'

export interface ExercisePickerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called with the chosen exercises: one, or several with `multiple`, in the order they were chosen. */
  onPick: (exercises: Exercise[]) => void
  /** Allow choosing more than one exercise before confirming. */
  multiple?: boolean
}

export function ExercisePicker({ open, onOpenChange, onPick, multiple = false }: ExercisePickerProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={multiple ? 'Add exercises' : 'Choose exercise'}
      hideHeader
      size="full"
      padded={false}
      bodyClassName="pb-0"
    >
      {/* Mounted with the sheet, so every opening starts from a clean search and selection. */}
      <PickerContent multiple={multiple} onPick={onPick} onClose={() => onOpenChange(false)} />
    </Sheet>
  )
}

interface PickerContentProps {
  multiple: boolean
  onPick: (exercises: Exercise[]) => void
  onClose: () => void
}

function PickerContent({ multiple, onPick, onClose }: PickerContentProps) {
  const [view, setView] = useState<'list' | 'create'>('list')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<LibraryFilters>(NO_FILTERS)
  const [selected, setSelected] = useState<Exercise[]>([])
  const [onlySelected, setOnlySelected] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [lastCount, setLastCount] = useState(1)
  // Held in state, not a ref, so the virtualised list hears about the element when it mounts.
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null)

  const results = useExerciseSearch(query, toExerciseFilters(filters))
  const usage = useExerciseMetaMap()

  const hasFavorites = useMemo(() => [...usage.values()].some((meta) => meta.favorite), [usage])
  const hasCustom = useExerciseSearch('', { customOnly: true, limit: 1 })?.length === 1

  const order = useMemo(() => new Map(selected.map((exercise, index) => [exercise.id, index + 1])), [selected])
  const showSelected = onlySelected && selected.length > 0
  const browsing = query.trim() === '' && !hasFilters(filters)

  const items = useMemo<ExerciseListItem[] | undefined>(() => {
    if (showSelected) {
      return [
        { kind: 'header', key: 'selected', label: 'Selected', count: selected.length },
        ...selected.map((exercise): ExerciseListItem => ({ kind: 'exercise', key: `s:${exercise.id}`, exercise })),
      ]
    }
    return results ? pickerItems(results, usage, { browsing }) : undefined
  }, [showSelected, selected, results, usage, browsing])

  // A new search starts at the top of its results.
  useEffect(() => {
    scroller?.scrollTo({ top: 0 })
  }, [scroller, query, filters, showSelected])

  const toggle = (exercise: Exercise) => {
    setSelected((current) =>
      current.some((item) => item.id === exercise.id)
        ? current.filter((item) => item.id !== exercise.id)
        : [...current, exercise],
    )
  }

  const pick = (exercises: Exercise[]) => {
    onPick(exercises)
    onClose()
  }

  const openCreate = (name: string) => {
    setDraftName(name)
    setView('create')
  }

  const create = async (input: CustomExerciseInput) => {
    let exercise: Exercise
    try {
      exercise = await exercisesRepo.createCustom(input)
    } catch {
      toast.error('Could not create the exercise')
      return
    }
    if (!multiple) {
      pick([exercise])
      return
    }
    // Back to the list with the new exercise chosen and in view.
    setSelected((current) => [...current, exercise])
    setFilters(NO_FILTERS)
    setOnlySelected(false)
    setQuery(exercise.name)
    setView('list')
    toast.success('Exercise created')
  }

  if (view === 'create') {
    return (
      <div className="flex h-full animate-rise-in flex-col">
        <header className="flex shrink-0 items-center gap-1 pt-1 pr-gutter pb-2 pl-2">
          <IconButton label="Back to the list" onClick={() => setView('list')}>
            <ArrowLeft />
          </IconButton>
          <div aria-hidden className="heading min-w-0 flex-1 truncate text-xl leading-6">
            New exercise
          </div>
        </header>
        <div className="scroll-y min-h-0 flex-1 px-gutter pt-1 pb-[calc(var(--safe-bottom)+1.25rem)]">
          <CustomExerciseForm initial={{ name: draftName }} submitLabel="Create exercise" onSubmit={create} nested />
        </div>
      </div>
    )
  }

  const count = selected.length
  // While the bar slides away it keeps showing the last count rather than zero.
  if (count > 0 && count !== lastCount) setLastCount(count)
  const shownCount = count > 0 ? count : lastCount

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-2 px-gutter pt-3 pb-3">
        <div aria-hidden className="heading min-w-0 flex-1 truncate text-xl leading-6">
          {multiple ? 'Add exercises' : 'Choose exercise'}
        </div>
        <Button size="sm" leading={<Plus className="size-4" />} onClick={() => openCreate('')}>
          New
        </Button>
        <IconButton label="Close" size="sm" variant="soft" onClick={onClose}>
          <X />
        </IconButton>
      </header>

      <div className="shrink-0 px-gutter">
        <SearchField
          value={query}
          onChange={(next) => {
            setQuery(next)
            setOnlySelected(false)
          }}
          label="Search exercises"
          placeholder="Search exercises"
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
        />
      </div>
      <div className="shrink-0 border-b border-line pt-2 pb-2" data-vaul-no-drag>
        <FilterChips
          value={filters}
          onChange={(next) => {
            setFilters(next)
            setOnlySelected(false)
          }}
          favorites={hasFavorites}
          custom={hasCustom}
          leading={
            multiple && count > 0 ? (
              <Chip selected={showSelected} onClick={() => setOnlySelected(!showSelected)} trailing={<span className="font-mono text-label">{count}</span>}>
                Selected
              </Chip>
            ) : null
          }
        />
      </div>

      <div ref={setScroller} className="scroll-y min-h-0 flex-1" data-testid="picker-list">
        {items === undefined ? (
          <SkeletonGroup label="Loading exercises" className="pt-3">
            {Array.from({ length: 9 }, (_, index) => (
              <SkeletonRow key={index} className="px-gutter" />
            ))}
          </SkeletonGroup>
        ) : !showSelected && results?.length === 0 ? (
          <EmptyState
            icon={<SearchX />}
            title={query.trim() ? `Nothing matches “${query.trim()}”` : 'Nothing matches these filters'}
            body={
              query.trim()
                ? 'Check the spelling or clear a filter. If the library does not have it, add it as your own.'
                : 'Clear a filter to see more of the library.'
            }
            action={
              query.trim() ? (
                <Button leading={<Plus className="size-4" />} onClick={() => openCreate(query.trim())}>
                  Create “{query.trim()}”
                </Button>
              ) : (
                <Button onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>
              )
            }
            className="pt-12"
          />
        ) : (
          <>
            <ExerciseList
              items={items}
              scrollElement={scroller}
              label={multiple ? 'Exercises to add' : 'Exercises'}
              renderRow={(exercise) => {
                const position = order.get(exercise.id)
                return multiple ? (
                  <ExerciseRow
                    exercise={exercise}
                    onPress={toggle}
                    haptic="select"
                    pressed={position !== undefined}
                    selected={position !== undefined}
                    trailing={<SelectionMark position={position} />}
                  />
                ) : (
                  <ExerciseRow exercise={exercise} onPress={(chosen) => pick([chosen])} />
                )
              }}
            />
            {showSelected ? null : (
              <div className="px-gutter pt-3 pb-[calc(var(--safe-bottom)+1.5rem)]">
                <button
                  type="button"
                  onClick={() => openCreate(query.trim())}
                  className="press flex min-h-14 w-full items-center gap-3 rounded-md border border-dashed border-line-strong px-4 text-left active:bg-white/5"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/7 text-fg">
                    <Plus className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-medium text-fg">Create a custom exercise</span>
                    <span className="block truncate text-sm text-fg-2">For anything the library does not have.</span>
                  </span>
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {multiple ? (
        // The action arrives with the first choice and leaves with the last.
        <div
          inert={count === 0}
          className={cn(
            'grid shrink-0 transition-[grid-template-rows] duration-(--dur-spring) ease-spring',
            count > 0 ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
          )}
        >
          <div className="overflow-hidden">
            <div className="border-t border-line px-gutter pt-3 pb-[calc(var(--safe-bottom)+0.75rem)]">
              <Button variant="primary" block onClick={() => pick(selected)} data-testid="picker-add">
                Add <Num value={shownCount} /> {shownCount === 1 ? 'exercise' : 'exercises'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/** The mark at the end of a row in multi-select: a ring, or the row's place in the chosen order. */
function SelectionMark({ position }: { position: number | undefined }) {
  return (
    <span className="relative grid size-6 place-items-center">
      <span
        className={cn(
          'absolute inset-0 rounded-full border-[1.5px] transition-colors duration-(--dur-base) ease-out',
          position === undefined ? 'border-fg-3' : 'border-transparent',
        )}
      />
      {position !== undefined ? (
        <span className="absolute inset-0 grid animate-pop place-items-center rounded-full bg-fg font-mono text-label font-semibold text-ink">
          {position}
        </span>
      ) : null}
    </span>
  )
}
