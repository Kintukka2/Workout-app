import { Check, Folder as FolderIcon, FolderPlus, Layers } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { foldersRepo, routinesRepo } from '@/data/repos'
import type { Folder, Routine } from '@/data/types'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/cn'
import { formatCount } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { List, ListRow } from '@/ui/ListRow'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Sheet } from '@/ui/Sheet'
import { SortableItem, SortableList } from '@/ui/Sortable'
import { TextField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { moveRoutine } from './routineActions'

// --- folder name ---------------------------------------------------------------

export interface FolderNameSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The folder being renamed. Leave out to create one. */
  folder?: Folder | undefined
  /** Called with the new or renamed folder's id. */
  onSaved?: (folderId: string) => void
}

/** Name a new folder, or rename one. */
export function FolderNameSheet({ open, onOpenChange, folder, onSaved }: FolderNameSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={folder ? 'Rename folder' : 'New folder'}>
      {/* Mounted with the sheet, so each opening starts from the folder's current name. */}
      <FolderNameForm
        folder={folder}
        onDone={(id) => {
          onOpenChange(false)
          if (id) onSaved?.(id)
        }}
      />
    </Sheet>
  )
}

function FolderNameForm({ folder, onDone }: { folder: Folder | undefined; onDone: (folderId?: string) => void }) {
  const [name, setName] = useState(folder?.name ?? '')
  const [saving, setSaving] = useState(false)
  const trimmed = name.trim()

  const save = async () => {
    if (!trimmed || saving) return
    setSaving(true)
    try {
      if (folder) {
        await foldersRepo.rename(folder.id, trimmed)
        onDone(folder.id)
      } else {
        const created = await foldersRepo.create(trimmed)
        haptics.success()
        onDone(created.id)
      }
    } catch {
      toast.error('Could not save the folder')
      setSaving(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-4 pt-1"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <TextField
        label="Folder name"
        value={name}
        onChange={setName}
        placeholder="Upper / Lower"
        autoFocus
        autoCapitalize="words"
        autoComplete="off"
        enterKeyHint="done"
        maxLength={40}
      />
      <Button type="submit" variant="primary" block disabled={!trimmed} loading={saving}>
        {folder ? 'Save name' : 'Create folder'}
      </Button>
    </form>
  )
}

// --- move ------------------------------------------------------------------------

export interface MoveSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The routine to move. */
  routine: Routine | null
  folders: readonly Folder[]
}

/** Choose the folder a routine lives in, or make a new one for it. */
export function MoveSheet({ open, onOpenChange, routine, folders }: MoveSheetProps) {
  return (
    <Sheet open={open && routine !== null} onOpenChange={onOpenChange} title="Move to folder" description={routine?.name} padded={false}>
      {routine ? <MoveList routine={routine} folders={folders} onClose={() => onOpenChange(false)} /> : null}
    </Sheet>
  )
}

function MoveList({ routine, folders, onClose }: { routine: Routine; folders: readonly Folder[]; onClose: () => void }) {
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const current = routine.folderId ?? null
  const known = folders.some((folder) => folder.id === current)

  const move = (folder: Folder | null) => {
    haptics.select()
    onClose()
    if ((folder?.id ?? null) !== current) void moveRoutine(routine, folder)
  }

  const createAndMove = async () => {
    const trimmed = name.trim()
    if (!trimmed) return
    try {
      const folder = await foldersRepo.create(trimmed)
      onClose()
      await moveRoutine(routine, folder)
    } catch {
      toast.error('Could not create the folder')
    }
  }

  const option = (key: string, label: string, selected: boolean, icon: ReactNode, onSelect: () => void) => (
    <button
      key={key}
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onSelect}
      className={cn(
        'flex min-h-14 w-full items-center gap-3.5 rounded-md px-3 py-2 text-left',
        'transition-colors duration-(--dur-base) ease-out active:bg-white/6',
        selected && 'bg-white/5',
      )}
    >
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-white/7 text-fg [&_svg]:size-[18px]">
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate text-base font-medium text-fg">{label}</span>
      {selected ? <Check aria-hidden className="size-5 shrink-0 text-fg" strokeWidth={2.5} /> : null}
    </button>
  )

  return (
    <div className="px-2">
      <div role="listbox" aria-label="Folders">
        {option('none', 'No folder', current === null || !known, <Layers />, () => move(null))}
        {folders.map((folder) => option(folder.id, folder.name, folder.id === current, <FolderIcon />, () => move(folder)))}
      </div>
      {naming ? (
        <form
          className="flex items-end gap-2 px-3 pt-3"
          onSubmit={(event) => {
            event.preventDefault()
            void createAndMove()
          }}
        >
          <TextField
            label="New folder"
            value={name}
            onChange={setName}
            placeholder="Folder name"
            autoFocus
            autoCapitalize="words"
            autoComplete="off"
            enterKeyHint="done"
            maxLength={40}
            className="min-w-0 flex-1"
          />
          <Button type="submit" variant="primary" disabled={!name.trim()}>
            Move
          </Button>
        </form>
      ) : (
        option('new', 'New folder', false, <FolderPlus />, () => {
          haptics.tap()
          setNaming(true)
        })
      )}
    </div>
  )
}

// --- reorder ---------------------------------------------------------------------

export interface RoutineGroup {
  /** The folder, or `null` for routines outside any folder. */
  folder: Folder | null
  routines: Routine[]
}

export interface ReorderSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  groups: readonly RoutineGroup[]
}

/** Drag routines into order within their folder, and folders into order. */
export function ReorderSheet({ open, onOpenChange, groups }: ReorderSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Reorder" description="Drag by the grip. Changes save as you go." size="full">
      {/* Mounted with the sheet: it takes the order as it is when the sheet opens. */}
      <ReorderLists initial={groups} />
    </Sheet>
  )
}

function ReorderLists({ initial }: { initial: readonly RoutineGroup[] }) {
  // A private copy: the order on screen follows the finger, not the database round trip.
  const [groups, setGroups] = useState<RoutineGroup[]>(() => initial.map((group) => ({ ...group, routines: [...group.routines] })))
  const folderGroups = groups.filter((group) => group.folder !== null)
  const [view, setView] = useState<'routines' | 'folders'>('routines')

  const reorderRoutines = (key: string | null, ids: string[]) => {
    setGroups((current) =>
      current.map((group) => {
        if ((group.folder?.id ?? null) !== key) return group
        const byId = new Map(group.routines.map((routine) => [routine.id, routine]))
        return { ...group, routines: ids.map((id) => byId.get(id)).filter((routine): routine is Routine => routine !== undefined) }
      }),
    )
    void routinesRepo.reorder(ids)
  }

  const reorderFolders = (ids: string[]) => {
    setGroups((current) => {
      const loose = current.filter((group) => group.folder === null)
      const byId = new Map(current.filter((group) => group.folder).map((group) => [group.folder?.id, group]))
      return [...loose, ...ids.map((id) => byId.get(id)).filter((group): group is RoutineGroup => group !== undefined)]
    })
    void foldersRepo.reorder(ids)
  }

  const sortable = groups.filter((group) => group.routines.length > 0)

  return (
    <div className="flex flex-col gap-5 pt-1" data-vaul-no-drag>
      {folderGroups.length > 1 ? (
        <SegmentedControl
          label="What to reorder"
          value={view}
          onChange={setView}
          options={[
            { value: 'routines', label: 'Routines' },
            { value: 'folders', label: 'Folders' },
          ]}
        />
      ) : null}

      {view === 'folders' && folderGroups.length > 1 ? (
        <List>
          <SortableList ids={folderGroups.map((group) => group.folder?.id ?? '')} onReorder={reorderFolders}>
            {folderGroups.map((group) => (
              <SortableItem key={group.folder?.id} id={group.folder?.id ?? ''}>
                {({ handle }) => (
                  <ListRow title={group.folder?.name} subtitle={formatCount(group.routines.length, 'routine')} trailing={handle} />
                )}
              </SortableItem>
            ))}
          </SortableList>
        </List>
      ) : (
        sortable.map((group) => (
          <section key={group.folder?.id ?? 'none'}>
            <h3 className="eyebrow mb-2.5">{group.folder?.name ?? 'No folder'}</h3>
            <List>
              <SortableList
                ids={group.routines.map((routine) => routine.id)}
                onReorder={(ids) => reorderRoutines(group.folder?.id ?? null, ids)}
              >
                {group.routines.map((routine) => (
                  <SortableItem key={routine.id} id={routine.id}>
                    {({ handle }) => (
                      <ListRow title={routine.name} subtitle={formatCount(routine.exercises.length, 'exercise')} trailing={handle} />
                    )}
                  </SortableItem>
                ))}
              </SortableList>
            </List>
          </section>
        ))
      )}
    </div>
  )
}
