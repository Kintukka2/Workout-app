import { Check } from 'lucide-react'
import { useExerciseMap } from '@/data/library'
import type { RoutineExercise } from '@/data/types'
import { ExerciseThumb } from '@/features/exercises/ExercisePicker'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'
import { Sheet } from '@/ui/Sheet'
import { supersetLetters } from '../supersets'

export interface SupersetSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The entry whose superset is being edited. */
  entryId: string | undefined
  exercises: readonly RoutineExercise[]
  /** Called with the ids that should alternate with the entry: none dissolves its superset. */
  onChange: (partnerIds: string[]) => void
}

/** Choose which other exercises of the routine are done back to back with one of them. */
export function SupersetSheet({ open, onOpenChange, entryId, exercises, onChange }: SupersetSheetProps) {
  const index = useExerciseMap()
  const entry = exercises.find((item) => item.id === entryId)
  const letters = supersetLetters(exercises)
  const group = entry?.supersetId
  const partners = entry && group !== undefined ? exercises.filter((item) => item.id !== entry.id && item.supersetId === group).map((item) => item.id) : []
  const others = exercises.filter((item) => item.id !== entryId)

  const toggle = (id: string) => {
    haptics.select()
    onChange(partners.includes(id) ? partners.filter((partner) => partner !== id) : [...partners, id])
  }

  return (
    <Sheet
      open={open && entry !== undefined}
      onOpenChange={onOpenChange}
      title="Superset"
      description={entry ? `Done back to back with ${index.get(entry.exerciseId)?.name ?? 'this exercise'}, resting after the last.` : undefined}
      padded={false}
      footer={
        <Button block onClick={() => onOpenChange(false)}>
          Done
        </Button>
      }
    >
      <div className="px-2 pb-1">
        {others.length === 0 ? (
          <p className="px-3 py-4 text-sm text-fg-2">Add another exercise to the routine to pair it with.</p>
        ) : (
          others.map((item) => {
            const exercise = index.get(item.exerciseId)
            const selected = partners.includes(item.id)
            const otherLetter = !selected ? letters.get(item.id) : undefined
            return (
              <button
                key={item.id}
                type="button"
                role="checkbox"
                aria-checked={selected}
                onClick={() => toggle(item.id)}
                className={cn(
                  'flex min-h-16 w-full items-center gap-3 rounded-md px-3 py-2 text-left',
                  'transition-colors duration-(--dur-base) ease-out active:bg-white/6',
                  selected && 'bg-white/5',
                )}
              >
                <ExerciseThumb exercise={exercise} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-medium text-fg">{exercise?.name ?? 'Unknown exercise'}</span>
                  {otherLetter ? <span className="tick mt-0.5 block">In superset {otherLetter}: choosing it moves it here</span> : null}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-[7px] border-[1.5px] transition-colors duration-(--dur-base) ease-out',
                    selected ? 'border-transparent bg-fg text-ink' : 'border-fg-3 text-transparent',
                  )}
                >
                  <Check className="size-4" strokeWidth={3} />
                </span>
              </button>
            )
          })
        )}
      </div>
    </Sheet>
  )
}
