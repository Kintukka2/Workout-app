import { Plus, SearchX } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useExerciseMetaMap, useExerciseSearch } from '@/data/library'
import { exercisesRepo, type CustomExerciseInput } from '@/data/repos'
import { useUiPref } from '@/state'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount, formatRelativeTime } from '@/ui/format'
import { IconButton } from '@/ui/IconButton'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Sheet } from '@/ui/Sheet'
import { SkeletonGroup, SkeletonRow } from '@/ui/Skeleton'
import { SearchField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { CustomExerciseForm } from './CustomExerciseForm'
import { ExerciseList } from './ExerciseList'
import { ExerciseRow } from './ExerciseRow'
import { FilterChips } from './FilterChips'
import {
  hasFilters,
  libraryItems,
  NO_FILTERS,
  SORT_LABELS,
  toExerciseFilters,
  type LibraryFilters,
  type LibrarySort,
} from './filters'
import { useScreenScroller, useScrollMargin } from './useScreenScroller'

/** Height of the line with the result count and the sort switch, in pixels. */
const COUNT_ROW_HEIGHT = 52

const SORT_OPTIONS = (['popular', 'az', 'recent'] as const).map((value) => ({ value, label: SORT_LABELS[value] }))

/** What was typed and filtered, kept while the app is open so that coming back from an exercise finds the list as it was left. */
let remembered: { query: string; filters: LibraryFilters } = { query: '', filters: NO_FILTERS }

export interface ExerciseLibraryProps {
  /**
   * Distance from the top of the screen's scroll area at which the search and
   * filters pin, in pixels: the height of whatever is already pinned above.
   */
  stickyTop?: number
}

/**
 * The whole exercise library as a section of a screen: search, muscle-group
 * and equipment chips, a sort switch, a virtualised list that links to each
 * exercise, and a sheet for adding a custom one. It scrolls with the screen
 * it is placed in (a `Screen` or `TabScreen`).
 */
export function ExerciseLibrary({ stickyTop = 0 }: ExerciseLibraryProps) {
  const navigate = useNavigate()
  const [query, setQuery] = useState(remembered.query)
  const [filters, setFilters] = useState<LibraryFilters>(remembered.filters)
  const [sort, setSort] = useUiPref<LibrarySort>('exercises.sort', 'popular')
  const [creating, setCreating] = useState(false)
  /** The name the new exercise starts with: what was searched for, when that found nothing. */
  const [draftName, setDraftName] = useState('')
  const startCreating = (name: string) => {
    setDraftName(name)
    setCreating(true)
  }

  useEffect(() => {
    remembered = { query, filters }
  }, [query, filters])

  const results = useExerciseSearch(query, toExerciseFilters(filters))
  const usage = useExerciseMetaMap()
  const hasFavorites = useMemo(() => [...usage.values()].some((meta) => meta.favorite), [usage])
  const hasCustom = useExerciseSearch('', { customOnly: true, limit: 1 })?.length === 1

  const items = useMemo(() => (results ? libraryItems(results, usage, sort) : undefined), [results, usage, sort])

  const scroller = useScreenScroller()
  const listRef = useRef<HTMLDivElement>(null)
  const controlsRef = useRef<HTMLDivElement>(null)
  const scrollMargin = useScrollMargin(listRef, scroller)

  // A changed search goes back to the top of the list, but only when the list has scrolled past it.
  const firstRun = useRef(true)
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false
      return
    }
    if (!scroller) return
    // Where the list starts once the search and filters are pinned.
    const pinned = scrollMargin - stickyTop - (controlsRef.current?.offsetHeight ?? 0) - COUNT_ROW_HEIGHT
    if (scroller.scrollTop > pinned) scroller.scrollTo({ top: Math.max(0, pinned) })
    // Only a new search or order should move the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, filters, sort])

  const create = async (input: CustomExerciseInput) => {
    try {
      const exercise = await exercisesRepo.createCustom(input)
      setCreating(false)
      toast.success('Exercise created')
      void navigate(`/exercises/${exercise.id}`)
    } catch {
      toast.error('Could not create the exercise')
    }
  }

  const searching = query.trim() !== ''

  return (
    <div>
      <div ref={controlsRef} className="sticky z-10 -mx-gutter bg-ground pt-1 pb-2" style={{ top: stickyTop }}>
        <div className="flex items-center gap-2 px-gutter pb-2">
          <SearchField
            value={query}
            onChange={setQuery}
            label="Search exercises"
            placeholder="Search exercises"
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
          />
          <IconButton label="New exercise" variant="soft" size="lg" className="size-12" onClick={() => startCreating('')}>
            <Plus />
          </IconButton>
        </div>
        <FilterChips value={filters} onChange={setFilters} favorites={hasFavorites} custom={hasCustom} />
      </div>

      <div className="flex items-center justify-between gap-3" style={{ height: COUNT_ROW_HEIGHT }}>
        <span className="eyebrow truncate">
          {results === undefined
            ? 'Loading'
            : searching || hasFilters(filters)
              ? formatCount(results.length, 'match', 'matches')
              : formatCount(results.length, 'exercise')}
        </span>
        <SegmentedControl label="Sort exercises" size="sm" value={sort} onChange={setSort} options={SORT_OPTIONS} />
      </div>

      <div ref={listRef} className="-mx-gutter pt-1" data-testid="library-list">
        {items === undefined ? (
          <SkeletonGroup label="Loading exercises">
            {Array.from({ length: 8 }, (_, index) => (
              <SkeletonRow key={index} className="px-gutter" />
            ))}
          </SkeletonGroup>
        ) : results?.length === 0 ? (
          <EmptyState
            icon={<SearchX />}
            title={searching ? `Nothing matches “${query.trim()}”` : 'Nothing matches these filters'}
            body={
              searching
                ? 'Check the spelling or clear a filter. If the library does not have it, add it as your own.'
                : 'Clear a filter to see more of the library.'
            }
            action={
              searching ? (
                <Button leading={<Plus className="size-4" />} onClick={() => startCreating(query.trim())}>
                  Create “{query.trim()}”
                </Button>
              ) : (
                <Button onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>
              )
            }
            className="pt-10"
          />
        ) : (
          <ExerciseList
            items={items}
            scrollElement={scroller}
            scrollMargin={scrollMargin}
            label="Exercise library"
            renderRow={(exercise) => {
              const meta = usage.get(exercise.id)
              const count = meta?.useCount ?? 0
              return (
                <ExerciseRow
                  exercise={exercise}
                  to={`/exercises/${exercise.id}`}
                  trailing={
                    sort === 'recent' && meta?.lastUsedAt ? (
                      <span className="tick">{formatRelativeTime(meta.lastUsedAt)}</span>
                    ) : count > 0 ? (
                      <span className="tick" aria-label={formatCount(count, 'workout')}>
                        {count}×
                      </span>
                    ) : null
                  }
                />
              )
            }}
          />
        )}
      </div>

      <Sheet open={creating} onOpenChange={setCreating} title="New exercise" size="full">
        <CustomExerciseForm initial={{ name: draftName }} submitLabel="Create exercise" onSubmit={create} nested />
      </Sheet>
    </div>
  )
}
