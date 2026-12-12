/**
 * The things that can be done to a routine or a folder from more than one
 * screen, each with its feedback: a toast, an undo, or a question first.
 */
import { foldersRepo, RecordNotFoundError, routinesRepo } from '@/data/repos'
import type { Folder, Routine } from '@/data/types'
import { confirm } from '@/ui/confirm'
import { toast } from '@/ui/toast'

/** Copy a routine into the same folder. Resolves to the copy. */
export async function duplicateRoutine(routine: Routine): Promise<Routine | undefined> {
  try {
    const copy = await routinesRepo.duplicate(routine.id)
    toast('Routine duplicated', { description: copy.name })
    return copy
  } catch (error) {
    if (!(error instanceof RecordNotFoundError)) toast.error('Could not duplicate the routine')
    return undefined
  }
}

/**
 * Delete a routine. A routine that a program's days point at is confirmed
 * first, because the program cannot start those days without it; any other
 * is deleted at once and can be brought back from the toast. Resolves to
 * whether it was deleted.
 */
export async function deleteRoutine(routine: Routine): Promise<boolean> {
  if (routine.programId) {
    const ok = await confirm({
      title: `Delete “${routine.name}”?`,
      description: 'It belongs to a program. The days that use it will have nothing to start.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return false
    await routinesRepo.remove(routine.id)
    toast('Routine deleted')
    return true
  }
  await routinesRepo.remove(routine.id)
  toast.undo('Routine deleted', () => void routinesRepo.put(routine))
  return true
}

/** Move a routine to a folder, or to the top level with `null`. */
export async function moveRoutine(routine: Routine, folder: Folder | null): Promise<void> {
  try {
    await routinesRepo.move(routine.id, folder?.id ?? null)
    toast(folder ? `Moved to ${folder.name}` : 'Moved out of its folder')
  } catch (error) {
    if (!(error instanceof RecordNotFoundError)) toast.error('Could not move the routine')
  }
}

/** Delete a folder after asking. Its routines move to the top level. */
export async function deleteFolder(folder: Folder, routineCount: number): Promise<boolean> {
  const ok = await confirm({
    title: `Delete the folder “${folder.name}”?`,
    description:
      routineCount === 0
        ? 'The folder is empty.'
        : `Its ${routineCount === 1 ? 'routine moves' : `${routineCount} routines move`} out of the folder and ${routineCount === 1 ? 'is' : 'are'} kept.`,
    confirmLabel: 'Delete folder',
    tone: 'danger',
  })
  if (!ok) return false
  await foldersRepo.remove(folder.id)
  toast('Folder deleted')
  return true
}
