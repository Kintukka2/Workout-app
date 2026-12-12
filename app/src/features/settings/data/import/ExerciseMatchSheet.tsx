import { Check, Dumbbell, PencilLine } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useExerciseSearch } from '@/data/hooks'
import { matchExerciseByName, searchExercises } from '@/data/library'
import { EQUIPMENT, MUSCLES, type Exercise } from '@/data/types'
import { cn } from '@/ui/cn'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { Sheet } from '@/ui/Sheet'
import { StatusPill } from '@/ui/StatusPill'
import { SearchField } from '@/ui/TextField'
import type { NameDecision, NameRow } from '../importModel'

const MAX_RESULTS = 40
const MAX_SUGGESTIONS = 8

/** Library exercises that could be what a name from another app means, best first. */
function suggestionsFor(name: string): Exercise[] {
  const plain = name.replace(/[()[\]{}\-–_,/:.]+/g, ' ').replace(/\s+/g, ' ').trim()
  const seen = new Set<string>()
  const out: Exercise[] = []
  const add = (results: readonly Exercise[]) => {
    for (const exercise of results) {
      if (out.length >= MAX_SUGGESTIONS) return
      if (seen.has(exercise.id)) continue
      seen.add(exercise.id)
      out.push(exercise)
    }
  }
  add(searchExercises(plain, { limit: MAX_SUGGESTIONS }))
  // A name the search cannot place as a whole often still shares its main word with the right exercise.
  if (out.length < 3) {
    const words = plain
      .split(' ')
      .filter((word) => word.length > 3)
      .sort((a, b) => b.length - a.length)
    for (const word of words) add(searchExercises(word, { limit: 4 }))
  }
  return out
}

function describe(exercise: Pick<Exercise, 'equipment' | 'primary'>): string {
  const muscles = exercise.primary.map((muscle) => MUSCLES[muscle].name)
  // "Other" says nothing about a guessed exercise; leave it out.
  const equipment = exercise.equipment === 'other' ? [] : [EQUIPMENT[exercise.equipment].name]
  return [...equipment, ...muscles].join(' · ')
}

export interface ExerciseMatchSheetProps {
  /** The name being decided, or `null` when the sheet is closed. */
  row: NameRow | null
  onClose: () => void
  /** The custom exercise the import would create for this name, when the plan has one. */
  customPreview?: Exercise | undefined
  /** `null` returns the name to the automatic match. */
  onDecide: (decision: NameDecision | null) => void
}

/**
 * Decide what a name from the file means: one of the library's exercises
 * (suggestions first, then search), or a custom exercise of its own.
 */
export function ExerciseMatchSheet({ row, onClose, customPreview, onDecide }: ExerciseMatchSheetProps) {
  const [query, setQuery] = useState('')
  // Keep the last row while the sheet slides away.
  const [shown, setShown] = useState<NameRow | null>(row)
  if (row && row !== shown) {
    setShown(row)
    // A new name starts from its suggestions, not from the last search.
    setQuery('')
  }

  const name = shown?.name ?? ''
  const auto = useMemo(() => (name ? matchExerciseByName(name) : undefined), [name])
  // The automatic match leads the list, whether or not the search would have found it.
  const suggestions = useMemo(() => {
    if (!name) return []
    const found = suggestionsFor(name)
    return auto ? [auto, ...found.filter((exercise) => exercise.id !== auto.id)].slice(0, MAX_SUGGESTIONS) : found
  }, [name, auto])
  const results = useExerciseSearch(query.trim(), { limit: MAX_RESULTS })
  const searching = query.trim() !== ''
  const list = searching ? (results ?? []) : suggestions

  const currentId = shown && !shown.created ? shown.exerciseId : undefined
  const pick = (decision: NameDecision | null) => {
    haptics.select()
    onDecide(decision)
    onClose()
  }

  return (
    <Sheet
      open={row !== null}
      onOpenChange={(open) => !open && onClose()}
      title="Which exercise is this?"
      description={shown ? `“${shown.name}” · ${formatCount(shown.sets, 'set')} in ${formatCount(shown.sessions, 'workout')}` : undefined}
      size="full"
      padded={false}
    >
      <div className="sticky top-0 z-10 bg-surface-1 px-gutter pb-3">
        <SearchField value={query} onChange={setQuery} placeholder="Search the library" label="Search the exercise library" />
      </div>

      <div className="px-2 pb-2">
        {!searching ? (
          <>
            <button
              type="button"
              onClick={() => pick({ kind: 'custom' })}
              aria-pressed={shown?.created ?? false}
              className={cn(
                'flex min-h-16 w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/6',
                shown?.created && 'bg-white/5',
              )}
            >
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-sm border border-dashed border-line-strong text-fg-2">
                <PencilLine className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-medium text-fg">Keep as a custom exercise</span>
                <span className="mt-0.5 block truncate text-sm text-fg-2">
                  {customPreview && describe(customPreview) ? `Under its own name · ${describe(customPreview)}` : 'Added to your library under its own name'}
                </span>
              </span>
              <Check aria-hidden className={cn('size-5 shrink-0 text-fg', shown?.created ? 'opacity-100' : 'opacity-0')} strokeWidth={2.5} />
            </button>
            <div className="tick px-3 pt-4 pb-1.5">{suggestions.length > 0 ? 'Closest in the library' : 'In the library'}</div>
          </>
        ) : null}

        {list.map((exercise) => (
          <ExerciseOption
            key={exercise.id}
            exercise={exercise}
            selected={exercise.id === currentId}
            automatic={!searching && exercise.id === auto?.id}
            onPick={() => pick(exercise.id === auto?.id ? null : { kind: 'library', exerciseId: exercise.id })}
          />
        ))}

        {searching && results !== undefined && results.length === 0 ? (
          <EmptyState title="Nothing by that name" body="Try fewer letters, or keep it as a custom exercise." />
        ) : null}
        {!searching && suggestions.length === 0 ? (
          <p className="px-3 py-3 text-sm text-fg-2">Nothing close. Search for it, or keep it as a custom exercise.</p>
        ) : null}
      </div>
    </Sheet>
  )
}

function ExerciseOption({ exercise, selected, automatic, onPick }: { exercise: Exercise; selected: boolean; automatic: boolean; onPick: () => void }) {
  const [broken, setBroken] = useState(false)
  const thumb = exercise.media?.thumb
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={selected}
      className={cn(
        'flex min-h-16 w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/6',
        selected && 'bg-white/5',
      )}
    >
      <span aria-hidden className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-sm bg-surface-3 text-fg-2">
        {thumb && !broken ? (
          <img src={thumb} alt="" loading="lazy" decoding="async" className="size-full object-cover" onError={() => setBroken(true)} />
        ) : (
          <Dumbbell className="size-[18px]" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium text-fg">{exercise.name}</span>
        <span className="mt-0.5 block truncate text-sm text-fg-2">{describe(exercise)}</span>
      </span>
      {automatic ? <StatusPill size="sm">Auto</StatusPill> : null}
      <Check aria-hidden className={cn('size-5 shrink-0 text-fg', selected ? 'opacity-100' : 'opacity-0')} strokeWidth={2.5} />
    </button>
  )
}
