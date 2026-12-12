import { ClipboardList, Dumbbell, Plus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router'
import { newId } from '@/data/db'
import { useFolders, useRoutine, useSettings, useWorkouts } from '@/data/hooks'
import { useExerciseMap, useExerciseMetaMap } from '@/data/library'
import { RecordNotFoundError, routinesRepo } from '@/data/repos'
import type { Exercise, ProgressionRule, Routine, RoutineExercise } from '@/data/types'
import { addDays } from '@/domain/dates'
import { formatDurationEstimate, ROUTINE_HISTORY_DAYS, routineSessionDurations } from '@/domain/routineDuration'
import { ExercisePicker } from '@/features/exercises/ExercisePicker'
import { Button } from '@/ui/Button'
import { confirm } from '@/ui/confirm'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { Screen } from '@/ui/Screen'
import { Select } from '@/ui/Select'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { SortableItem, SortableList } from '@/ui/Sortable'
import { TextArea, TextField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { useToday } from '@/ui/useToday'
import { draftDurationSec, draftOf, emptyDraft, entryFor, sameDraft, withEntry, withField, withoutSet, type RoutineDraft } from './editor/draft'
import { ExerciseEditorCard } from './editor/ExerciseEditorCard'
import { ProgressionSheet } from './editor/ProgressionSheet'
import { RestSheet } from './editor/RestSheet'
import { SetSheet } from './editor/SetSheet'
import { SupersetSheet } from './editor/SupersetSheet'
import { countSets, shortExerciseName } from './routineMath'
import { setSupersetPartners, supersetLetters, tidySupersets } from './supersets'

/** `/train/routine/:id/edit`, and `/train/routine/new/edit` for a new routine (`?folder=<id>` puts it in a folder). */
export function Component() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const isNew = id === 'new'
  const routine = useRoutine(isNew ? undefined : id)

  if (isNew) return <Editor routine={null} folderId={params.get('folder')} />

  if (routine === undefined) {
    return (
      <Screen title="Edit routine" back="/train">
        <SkeletonGroup label="Loading the routine" className="flex flex-col gap-4">
          <Skeleton className="h-12 rounded-md" />
          <Skeleton className="h-12 rounded-md" />
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-[74px] rounded-lg" />
          ))}
        </SkeletonGroup>
      </Screen>
    )
  }

  if (routine === null) {
    return (
      <Screen title="Edit routine" back="/train">
        <EmptyState
          size="page"
          icon={<ClipboardList />}
          title="This routine is not here"
          body="It may have been deleted, so there is nothing to edit."
          action={
            <Button asChild>
              <Link to="/train?tab=routines">See routines</Link>
            </Button>
          }
        />
      </Screen>
    )
  }

  return <Editor key={routine.id} routine={routine} folderId={null} />
}

/** Which sheet is showing, and for what. Kept while the sheet closes so its content does not blink out. */
type Panel =
  | { kind: 'set'; entryId: string; setId: string }
  | { kind: 'rest' | 'progression' | 'superset'; entryId: string }

/** How long a sheet takes to leave: a set is removed from the table once its sheet is out of the way. */
const SHEET_EXIT_MS = 240

/** Stands in for the id of a routine that is not stored yet: no workout was started from it. */
const NO_ROUTINE = 'new'

function Editor({ routine, folderId }: { routine: Routine | null; folderId: string | null }) {
  const navigate = useNavigate()
  const settings = useSettings()
  const folders = useFolders()
  const index = useExerciseMap()
  const metas = useExerciseMetaMap()

  // The routine as it was when the editor opened: later changes to the stored row (a workout finishing) do not reset the edit.
  const [initial] = useState<RoutineDraft>(() => (routine ? draftOf(routine) : emptyDraft(folderId)))
  const [draft, setDraft] = useState<RoutineDraft>(initial)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [nameMissing, setNameMissing] = useState(false)
  const [saving, setSaving] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)

  const dirty = !sameDraft(draft, initial)
  const leaving = useRef(false)

  // Leaving with unsaved changes asks first, whichever way the screen is left.
  const blocker = useBlocker(() => dirty && !leaving.current)
  useEffect(() => {
    if (blocker.state !== 'blocked') return
    let cancelled = false
    void confirm({
      title: 'Discard your changes?',
      description: routine ? 'The edits to this routine have not been saved.' : 'This routine has not been saved.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep editing',
      tone: 'danger',
    }).then((discard) => {
      if (cancelled) return
      if (discard) blocker.proceed()
      else blocker.reset()
    })
    return () => {
      cancelled = true
    }
  }, [blocker, routine])

  const openPanel = (next: Panel) => {
    setPanel(next)
    setPanelOpen(true)
  }
  const closePanel = () => setPanelOpen(false)

  const updateEntry = (entryId: string, update: (entry: RoutineExercise) => RoutineExercise) =>
    setDraft((current) => ({ ...current, exercises: withEntry(current.exercises, entryId, update) }))

  const addExercises = (picked: Exercise[]) => {
    const entries = picked.map((exercise) => entryFor(exercise, metas.get(exercise.id), settings.defaultProgression))
    setDraft((current) => ({ ...current, exercises: [...current.exercises, ...entries] }))
    if (entries.length === 1 && entries[0]) setExpandedId(entries[0].id)
  }

  const removeEntry = (entryId: string) => {
    const position = draft.exercises.findIndex((entry) => entry.id === entryId)
    const removed = draft.exercises[position]
    if (!removed) return
    setDraft((current) => ({ ...current, exercises: tidySupersets(current.exercises.filter((entry) => entry.id !== entryId)) }))
    if (expandedId === entryId) setExpandedId(null)
    toast.undo(`${shortExerciseName(index.get(removed.exerciseId)?.name ?? 'Exercise')} removed`, () =>
      setDraft((current) => {
        if (current.exercises.some((entry) => entry.id === removed.id)) return current
        const exercises = [...current.exercises]
        exercises.splice(Math.min(position, exercises.length), 0, removed)
        return { ...current, exercises: tidySupersets(exercises) }
      }),
    )
  }

  const save = async () => {
    const name = draft.name.trim()
    if (!name) {
      setNameMissing(true)
      haptics.error()
      nameRef.current?.focus()
      return
    }
    if (saving) return
    setSaving(true)
    const exercises = tidySupersets(draft.exercises)
    const note = draft.note.trim()
    try {
      if (routine) {
        if ((routine.folderId ?? null) !== draft.folderId) await routinesRepo.move(routine.id, draft.folderId)
        await routinesRepo.update(routine.id, { name, exercises, note: note || undefined })
        leaving.current = true
        toast.success('Routine saved')
        const historyIndex = (window.history.state as { idx?: number } | null)?.idx ?? 0
        if (historyIndex > 0) await navigate(-1)
        else await navigate(`/train/routine/${routine.id}`, { replace: true })
      } else {
        const created = await routinesRepo.create({ name, folderId: draft.folderId, exercises, ...(note ? { note } : {}) })
        leaving.current = true
        toast.success('Routine saved')
        await navigate(`/train/routine/${created.id}`, { replace: true })
      }
    } catch (error) {
      toast.error(error instanceof RecordNotFoundError ? 'This routine no longer exists' : 'Could not save the routine')
      setSaving(false)
    }
  }

  const letters = useMemo(() => supersetLetters(draft.exercises), [draft.exercises])
  const sets = countSets(draft.exercises)
  // How long the routine's workouts took, to judge the edit by. A new routine has none and goes by its plan.
  const today = useToday()
  const sessions = useWorkouts({ routineId: routine?.id ?? NO_ROUTINE, from: addDays(today, -ROUTINE_HISTORY_DAYS) })
  const duration = useMemo(() => {
    if (routine && sessions === undefined) return undefined
    return draftDurationSec(
      draft.exercises,
      routine?.exercises,
      { defaultRestSec: settings.restTimer.defaultSec, warmupRestSec: settings.restTimer.warmupSec },
      routine && sessions ? routineSessionDurations(sessions, routine.id) : [],
    )
  }, [draft.exercises, routine, sessions, settings.restTimer.defaultSec, settings.restTimer.warmupSec])

  const panelEntry = panel ? draft.exercises.find((entry) => entry.id === panel.entryId) : undefined
  const panelExercise = panelEntry ? index.get(panelEntry.exerciseId) : undefined
  const panelMeta = panelEntry ? metas.get(panelEntry.exerciseId) : undefined
  const restDefault = panelMeta?.restSec ?? settings.restTimer.defaultSec

  const folderOptions = [
    { value: '', label: 'No folder' },
    ...(folders ?? []).map((folder) => ({ value: folder.id, label: folder.name })),
  ]

  return (
    <Screen
      title={routine ? 'Edit routine' : 'New routine'}
      back={routine ? `/train/routine/${routine.id}` : '/train'}
      actions={
        <Button size="sm" variant="primary" className="mr-2" loading={saving} onClick={() => void save()}>
          Save
        </Button>
      }
    >
      <div className="flex flex-col gap-4 pb-4">
        <TextField
          ref={nameRef}
          label="Name"
          value={draft.name}
          onChange={(name) => {
            setDraft((current) => ({ ...current, name }))
            if (name.trim()) setNameMissing(false)
          }}
          placeholder="Upper A"
          autoCapitalize="words"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={60}
          error={nameMissing ? 'Give the routine a name.' : undefined}
        />
        {folderOptions.length > 1 ? (
          <Select
            label="Folder"
            value={draft.folderId ?? ''}
            onChange={(value) => setDraft((current) => ({ ...current, folderId: value || null }))}
            options={folderOptions}
            searchable={false}
          />
        ) : null}

        <section className="pt-1">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="eyebrow">Exercises</h2>
            {draft.exercises.length > 0 ? (
              <span className="tick">
                {formatCount(sets.working, 'set')}
                {/* The estimate keeps its own case: `min` is a unit. */}
                {sets.working > 0 && duration !== undefined ? <> · <span className="normal-case">{formatDurationEstimate(duration)}</span></> : null}
              </span>
            ) : null}
          </div>

          {draft.exercises.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line-strong">
              <EmptyState
                icon={<Dumbbell />}
                title="No exercises yet"
                body="Pick them from the library, then set the sets, reps and progression of each."
                action={
                  <Button leading={<Plus className="size-4" />} onClick={() => setPickerOpen(true)}>
                    Add exercises
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              <SortableList
                ids={draft.exercises.map((entry) => entry.id)}
                onReorder={(ids) =>
                  setDraft((current) => {
                    const byId = new Map(current.exercises.map((entry) => [entry.id, entry]))
                    return { ...current, exercises: ids.map((id) => byId.get(id)).filter((entry): entry is RoutineExercise => entry !== undefined) }
                  })
                }
                className="gap-3 [&>*+*]:before:hidden"
              >
                {draft.exercises.map((entry) => (
                  <SortableItem key={entry.id} id={entry.id} className="rounded-lg">
                    {({ handle }) => (
                      <ExerciseEditorCard
                        entry={entry}
                        letter={letters.get(entry.id)}
                        partners={
                          entry.supersetId !== undefined && letters.has(entry.id)
                            ? draft.exercises
                                .filter((other) => other.id !== entry.id && other.supersetId === entry.supersetId)
                                .map((other) => shortExerciseName(index.get(other.exerciseId)?.name ?? 'Unknown exercise'))
                            : []
                        }
                        expanded={expandedId === entry.id}
                        onToggle={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
                        handle={handle}
                        onChange={(update) => updateEntry(entry.id, update)}
                        onEditSet={(setId) => openPanel({ kind: 'set', entryId: entry.id, setId })}
                        onEditRest={() => openPanel({ kind: 'rest', entryId: entry.id })}
                        onEditProgression={() => openPanel({ kind: 'progression', entryId: entry.id })}
                        onEditSuperset={() => openPanel({ kind: 'superset', entryId: entry.id })}
                        onRemove={() => removeEntry(entry.id)}
                      />
                    )}
                  </SortableItem>
                ))}
              </SortableList>
              <Button block className="mt-3" leading={<Plus className="size-5" />} onClick={() => setPickerOpen(true)}>
                Add exercises
              </Button>
            </>
          )}
        </section>

        <TextArea
          label="Notes"
          value={draft.note}
          onChange={(note) => setDraft((current) => ({ ...current, note }))}
          placeholder="Anything to remember about this routine"
          rows={2}
          maxLength={500}
        />
      </div>

      <ExercisePicker open={pickerOpen} onOpenChange={setPickerOpen} multiple onPick={addExercises} />

      <SetSheet
        open={panelOpen && panel?.kind === 'set'}
        onOpenChange={setPanelOpen}
        setId={panel?.kind === 'set' ? panel.setId : undefined}
        exercise={panelExercise}
        sets={panelEntry?.sets ?? []}
        onChange={(next) => panel && updateEntry(panel.entryId, (entry) => ({ ...entry, sets: next }))}
        onDelete={() => {
          if (panel?.kind !== 'set') return
          const { entryId, setId } = panel
          closePanel()
          window.setTimeout(() => updateEntry(entryId, (entry) => ({ ...entry, sets: withoutSet(entry.sets, setId) })), SHEET_EXIT_MS)
        }}
      />
      <RestSheet
        open={panelOpen && panel?.kind === 'rest'}
        onOpenChange={setPanelOpen}
        description={panelExercise?.name}
        value={panelEntry?.restSec ?? settings.restTimer.defaultSec}
        isDefault={panelMeta?.restSec !== undefined ? panelEntry?.restSec === panelMeta.restSec : panelEntry?.restSec === undefined}
        onChange={(seconds) => panel && updateEntry(panel.entryId, (entry) => withField(entry, 'restSec', seconds))}
        onUseDefault={() => panel && updateEntry(panel.entryId, (entry) => withField(entry, 'restSec', panelMeta?.restSec))}
        defaultSec={restDefault}
        defaultSource={panelMeta?.restSec !== undefined ? 'This exercise' : 'Settings'}
      />
      {panelEntry ? (
        <ProgressionSheet
          open={panelOpen && panel?.kind === 'progression'}
          onOpenChange={setPanelOpen}
          entry={panelEntry}
          exercise={panelExercise}
          onChange={(rule: ProgressionRule | undefined) => panel && updateEntry(panel.entryId, (entry) => withField(entry, 'progression', rule))}
        />
      ) : null}
      <SupersetSheet
        open={panelOpen && panel?.kind === 'superset'}
        onOpenChange={setPanelOpen}
        entryId={panel?.kind === 'superset' ? panel.entryId : undefined}
        exercises={draft.exercises}
        onChange={(partnerIds) =>
          panel && setDraft((current) => ({ ...current, exercises: setSupersetPartners(current.exercises, panel.entryId, partnerIds, newId) }))
        }
      />
    </Screen>
  )
}
