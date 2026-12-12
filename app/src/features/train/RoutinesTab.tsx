import {
  ArrowUpDown,
  ChevronDown,
  ClipboardList,
  Copy,
  Ellipsis,
  FolderInput,
  FolderPen,
  FolderPlus,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useFolders } from '@/data/hooks'
import { foldersRepo } from '@/data/repos'
import type { Folder, Routine, Workout } from '@/data/types'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/cn'
import { EmptyState } from '@/ui/EmptyState'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { ActionSheet, type SheetAction } from './ActionSheet'
import { deleteFolder, deleteRoutine, duplicateRoutine } from './routineActions'
import { RoutineCard } from './RoutineCard'
import { typicalDurationSec } from './routineMath'
import { FolderNameSheet, MoveSheet, ReorderSheet, type RoutineGroup } from './RoutineSheets'
import { useLastKnown } from './useLastKnown'

export interface RoutinesTabProps {
  /** Routines in display order; `undefined` while loading. */
  routines: Routine[] | undefined
  /** Recent finished workouts, for typical lengths. */
  workouts: Workout[] | undefined
  /**
   * Starts a routine. The screen decides how: the routine that is the running
   * program's next day starts as that program session.
   */
  onStart: (routine: Routine) => void
  /** The routine being started, for its spinner. */
  startingId: string | null
  onBrowsePrograms: () => void
}

/**
 * Routines, loose and in folders. Create, open, start, duplicate, move,
 * delete and reorder them; create, rename, collapse and delete folders.
 */
export function RoutinesTab({ routines, workouts, onStart, startingId, onBrowsePrograms }: RoutinesTabProps) {
  const navigate = useNavigate()
  const folders = useLastKnown('folders', useFolders())

  const [menuRoutine, setMenuRoutine] = useState<Routine | null>(null)
  const [movingRoutine, setMovingRoutine] = useState<Routine | null>(null)
  const [menuFolder, setMenuFolder] = useState<Folder | null>(null)
  const [namingFolder, setNamingFolder] = useState<{ folder?: Folder } | null>(null)
  const [reordering, setReordering] = useState(false)

  const groups = useMemo<RoutineGroup[] | undefined>(() => {
    if (!routines || !folders) return undefined
    const known = new Set(folders.map((folder) => folder.id))
    // A routine whose folder is gone shows with the loose ones.
    const loose = routines.filter((routine) => !routine.folderId || !known.has(routine.folderId))
    return [
      { folder: null, routines: loose },
      ...folders.map((folder) => ({ folder, routines: routines.filter((routine) => routine.folderId === folder.id) })),
    ]
  }, [routines, folders])

  const typical = useMemo(() => {
    const map = new Map<string, number>()
    if (!routines || !workouts) return map
    for (const routine of routines) {
      const seconds = typicalDurationSec(workouts, routine.id)
      if (seconds !== undefined) map.set(routine.id, seconds)
    }
    return map
  }, [routines, workouts])

  const newRoutine = (folder?: Folder | null) => {
    void navigate(folder ? `/train/routine/new/edit?folder=${folder.id}` : '/train/routine/new/edit')
  }

  if (!groups || !routines || !folders) {
    return (
      <SkeletonGroup label="Loading routines" className="flex flex-col gap-3">
        <Skeleton className="h-9 w-56 rounded-full" />
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-[136px] rounded-lg" />
        ))}
      </SkeletonGroup>
    )
  }

  const routineActions = (routine: Routine): SheetAction[] => [
    {
      key: 'start',
      label: 'Start workout',
      icon: <Play />,
      disabled: routine.exercises.length === 0,
      onSelect: () => onStart(routine),
    },
    { key: 'edit', label: 'Edit', icon: <Pencil />, onSelect: () => void navigate(`/train/routine/${routine.id}/edit`) },
    { key: 'duplicate', label: 'Duplicate', icon: <Copy />, onSelect: () => void duplicateRoutine(routine) },
    { key: 'move', label: 'Move to folder', icon: <FolderInput />, onSelect: () => setMovingRoutine(routine) },
    { key: 'delete', label: 'Delete', icon: <Trash2 />, danger: true, onSelect: () => void deleteRoutine(routine) },
  ]

  const folderActions = (folder: Folder): SheetAction[] => [
    { key: 'new', label: 'New routine here', icon: <Plus />, onSelect: () => newRoutine(folder) },
    { key: 'rename', label: 'Rename', icon: <FolderPen />, onSelect: () => setNamingFolder({ folder }) },
    {
      key: 'delete',
      label: 'Delete folder',
      description: 'Its routines are kept.',
      icon: <Trash2 />,
      danger: true,
      onSelect: () => void deleteFolder(folder, routines.filter((routine) => routine.folderId === folder.id).length),
    },
  ]

  const card = (routine: Routine) => (
    <RoutineCard
      key={routine.id}
      routine={routine}
      typicalSec={typical.get(routine.id)}
      onMenu={setMenuRoutine}
      onStart={onStart}
      starting={startingId === routine.id}
    />
  )

  const loose = groups[0]?.routines ?? []
  const empty = routines.length === 0 && folders.length === 0
  const canReorder = routines.length > 1 || folders.length > 1

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button size="sm" leading={<Plus className="size-4" />} onClick={() => newRoutine()}>
          Routine
        </Button>
        <Button size="sm" variant="ghost" leading={<FolderPlus className="size-4" />} onClick={() => setNamingFolder({})}>
          Folder
        </Button>
        <span className="flex-1" />
        {canReorder ? (
          <IconButton label="Reorder routines and folders" size="sm" className="text-fg-2" onClick={() => setReordering(true)}>
            <ArrowUpDown />
          </IconButton>
        ) : null}
      </div>

      {empty ? (
        <EmptyState
          icon={<ClipboardList />}
          title="No routines yet"
          body="A routine is a list of exercises with set and rep targets, ready to start. Build your own, or take one from a program."
          action={
            <div className="flex flex-col items-center gap-2">
              <Button leading={<Plus className="size-4" />} onClick={() => newRoutine()}>
                New routine
              </Button>
              <Button variant="ghost" size="sm" onClick={onBrowsePrograms}>
                Browse programs
              </Button>
            </div>
          }
        />
      ) : null}

      {loose.length > 0 ? <div className="stagger flex flex-col gap-3">{loose.map(card)}</div> : null}

      {groups.slice(1).map((group) => {
        const folder = group.folder as Folder
        return (
          <FolderSection
            key={folder.id}
            folder={folder}
            count={group.routines.length}
            onMenu={() => setMenuFolder(folder)}
            onNewRoutine={() => newRoutine(folder)}
          >
            {group.routines.map(card)}
          </FolderSection>
        )
      })}

      <ActionSheet
        open={menuRoutine !== null}
        onOpenChange={(open) => !open && setMenuRoutine(null)}
        title={menuRoutine?.name ?? 'Routine'}
        actions={menuRoutine ? routineActions(menuRoutine) : []}
      />
      <ActionSheet
        open={menuFolder !== null}
        onOpenChange={(open) => !open && setMenuFolder(null)}
        title={menuFolder?.name ?? 'Folder'}
        actions={menuFolder ? folderActions(menuFolder) : []}
      />
      <MoveSheet routine={movingRoutine} folders={folders} onClose={() => setMovingRoutine(null)} />
      <FolderNameSheet
        open={namingFolder !== null}
        onOpenChange={(open) => !open && setNamingFolder(null)}
        folder={namingFolder?.folder}
      />
      <ReorderSheet open={reordering} onOpenChange={setReordering} groups={groups} />
    </div>
  )
}

interface FolderSectionProps {
  folder: Folder
  count: number
  onMenu: () => void
  onNewRoutine: () => void
  children: ReactNode
}

/** A folder: a header that collapses it, then its routines. */
function FolderSection({ folder, count, onMenu, onNewRoutine, children }: FolderSectionProps) {
  const open = !folder.collapsed
  return (
    <section aria-label={folder.name}>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            haptics.tap()
            void foldersRepo.setCollapsed(folder.id, open)
          }}
          className="-ml-1 flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-md px-1 text-left active:bg-white/5"
        >
          <ChevronDown
            aria-hidden
            className={cn('size-4 shrink-0 text-fg-2 transition-transform duration-(--dur-spring) ease-spring', !open && '-rotate-90')}
          />
          <span className="truncate text-md font-semibold text-fg">{folder.name}</span>
          <span className="tick shrink-0">{count}</span>
        </button>
        <IconButton label={`Actions for the folder ${folder.name}`} size="sm" className="-mr-2 text-fg-2" onClick={onMenu}>
          <Ellipsis />
        </IconButton>
      </div>
      {/* Collapses by row height, so the cards stay mounted and keep their state. */}
      <div
        inert={!open}
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-(--dur-spring) ease-spring',
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        )}
      >
        <div className="min-h-0 overflow-hidden">
          {count === 0 ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-line-strong py-2 pr-2 pl-4">
              <span className="text-sm text-fg-2">No routines in this folder.</span>
              <Button size="sm" variant="ghost" leading={<Plus className="size-4" />} onClick={onNewRoutine}>
                Add
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-3 pt-1 pb-1">{children}</div>
          )}
        </div>
      </div>
    </section>
  )
}
