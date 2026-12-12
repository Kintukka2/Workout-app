/**
 * Exercise picker: the one component features may import from another feature.
 *
 *   <ExercisePicker open={open} onOpenChange={setOpen} onPick={(exercises) => …} multiple />
 *
 * This is a placeholder with the agreed props so that `workout` and others
 * compile and can be wired before the library exists. The `train` owner
 * replaces it with the searchable, filterable picker.
 */
import { Dumbbell } from 'lucide-react'
import type { Exercise } from '@/data/types/exercise'
import { EmptyState } from '@/ui/EmptyState'
import { Sheet } from '@/ui/Sheet'

export interface ExercisePickerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called with the chosen exercises: one, or several with `multiple`. */
  onPick: (exercises: Exercise[]) => void
  /** Allow choosing more than one exercise before confirming. */
  multiple?: boolean
}

export function ExercisePicker({ open, onOpenChange, multiple }: ExercisePickerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={multiple ? 'Add exercises' : 'Choose exercise'} size="full">
      <EmptyState
        size="page"
        icon={<Dumbbell />}
        eyebrow="Placeholder"
        title="The exercise library is not built yet"
        body="Search, filters and the list of exercises will appear here."
      />
    </Sheet>
  )
}
