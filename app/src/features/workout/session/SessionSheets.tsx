/**
 * Sheets that belong to the session as a whole: adding and replacing
 * exercises through the picker, reordering, and the session note.
 */
import { useEffect, useRef, useState } from 'react'
import { useExerciseMap } from '@/data/hooks'
import { getLibrarySnapshot, UNKNOWN_EXERCISE_NAME } from '@/data/library'
import type { Exercise } from '@/data/types'
import { ExercisePicker, ExerciseThumb } from '@/features/exercises/ExercisePicker'
import { useActiveWorkout } from '@/state'
import { Button } from '@/ui/Button'
import { formatCount } from '@/ui/format'
import { List, ListRow } from '@/ui/ListRow'
import { Sheet } from '@/ui/Sheet'
import { SortableItem, SortableList } from '@/ui/Sortable'
import { TextArea } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { closeSheet, useSheet } from '../lib/ui'
import { ExerciseMenuSheet, NoteSheet, RestTimeSheet, SetTypeSheet, SupersetSheet, WarmupSheet } from './ExerciseSheets'
import { RestSheet } from './RestDock'

const onOpenChange = (open: boolean): void => {
  if (!open) closeSheet()
}

/** Bring a newly added exercise into view. */
function revealEntry(entryId: string): void {
  window.setTimeout(() => {
    document.querySelector(`[data-entry-id="${entryId}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, 80)
}

/**
 * Give entries the rest their exercise usually gets (set on the exercise's own
 * page), as the routine editor does when an exercise is added to a routine.
 */
function applyOwnRest(entryIds: readonly string[]): void {
  const { meta } = getLibrarySnapshot()
  const store = useActiveWorkout.getState()
  for (const id of entryIds) {
    const entry = store.workout?.exercises.find((candidate) => candidate.id === id)
    const restSec = entry ? meta.get(entry.exerciseId)?.restSec : undefined
    if (restSec !== undefined) store.setExerciseRest(id, restSec)
  }
}

/** One picker for both jobs: adding exercises (several at once) and replacing one. */
function Pickers() {
  const add = useSheet('add')
  const replace = useSheet('replace')
  // The mode outlives the open state, so the picker does not change under the finger while it closes.
  const [last, setLast] = useState<'add' | 'replace'>('add')
  const mode = add.open ? 'add' : replace.open ? 'replace' : last
  if (mode !== last) setLast(mode)

  const pick = (exercises: Exercise[]) => {
    const target = replace.sheet?.entryId
    const replacing = mode === 'replace'
    closeSheet()
    if (exercises.length === 0) return
    const store = useActiveWorkout.getState()
    if (replacing) {
      const exercise = exercises[0]
      if (exercise && target) void store.replaceExercise(target, exercise).then(() => applyOwnRest([target]))
      return
    }
    void store.addExercises(exercises).then((added) => {
      const first = added[0]
      if (!first) {
        toast.error('Could not add the exercise')
        return
      }
      applyOwnRest(added)
      revealEntry(first)
    })
  }

  return (
    <ExercisePicker open={add.open || replace.open} onOpenChange={onOpenChange} onPick={pick} multiple={mode === 'add'} />
  )
}

function ReorderSheet() {
  const { open } = useSheet('reorder')
  const exercises = useActiveWorkout((state) => state.workout?.exercises)
  const library = useExerciseMap()
  const entries = exercises ?? []

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Reorder" description="Drag an exercise by its grip.">
      {/* The list drags on its own; it must not drag the sheet with it. */}
      <div data-vaul-no-drag className="pb-1">
        <List>
          <SortableList
            ids={entries.map((entry) => entry.id)}
            onReorder={(_ids, { from, to }) => useActiveWorkout.getState().moveExercise(from, to)}
          >
            {entries.map((entry) => {
              const exercise = library.get(entry.exerciseId)
              const done = entry.sets.filter((set) => set.done).length
              return (
                <SortableItem key={entry.id} id={entry.id}>
                  {({ handle }) => (
                    <ListRow
                      leading={<ExerciseThumb exercise={exercise} size={40} />}
                      title={exercise?.name ?? UNKNOWN_EXERCISE_NAME}
                      subtitle={`${formatCount(entry.sets.length, 'set')}${done > 0 ? ` · ${done} done` : ''}`}
                      trailing={handle}
                    />
                  )}
                </SortableItem>
              )
            })}
          </SortableList>
        </List>
      </div>
    </Sheet>
  )
}

function SessionNoteSheet() {
  const { open } = useSheet('session-note')
  const note = useActiveWorkout((state) => state.workout?.note ?? '')
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (!open) return
    // After the sheet has arrived, so the keyboard does not fight its entrance.
    const timer = window.setTimeout(() => field.current?.focus({ preventScroll: true }), 380)
    return () => window.clearTimeout(timer)
  }, [open])

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Session note" description="Saved with the workout.">
      <div className="flex flex-col gap-4 pb-1">
        <TextArea
          ref={field}
          aria-label="Session note"
          placeholder="Sleep, energy, anything worth remembering"
          value={note}
          onChange={(value) => useActiveWorkout.getState().setNote(value)}
          rows={3}
          maxLength={2000}
        />
        <Button variant="primary" block onClick={closeSheet}>
          Done
        </Button>
      </div>
    </Sheet>
  )
}

/** Every sheet of the logger. Mounted once by the session screen. */
export function SessionSheets() {
  return (
    <>
      <ExerciseMenuSheet />
      <NoteSheet />
      <RestTimeSheet />
      <SupersetSheet />
      <WarmupSheet />
      <SetTypeSheet />
      <ReorderSheet />
      <SessionNoteSheet />
      <RestSheet />
      <Pickers />
    </>
  )
}
