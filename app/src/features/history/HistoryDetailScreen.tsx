import {
  BookmarkPlus,
  Check,
  ChevronRight,
  Ellipsis,
  Feather,
  History,
  NotebookPen,
  Pencil,
  Plus,
  Repeat,
  StickyNote,
  Trash2,
  Trophy,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { buildWorkoutSet } from '@/data/builders'
import { useExerciseMap, useLibraryReady, useSettings, useWorkout } from '@/data/hooks'
import { routinesRepo, workoutsRepo } from '@/data/repos'
import {
  MUSCLE_IDS,
  MUSCLES,
  SET_TYPE_LABELS,
  SET_TYPES,
  type SetRecordType,
  type SetType,
  type TrackingType,
  type UnitPrefs,
  type WorkoutExercise,
  type WorkoutSet,
} from '@/data/types'
import { describeDuration, durationParts } from '@/domain/dates'
import { resolveIncrementKg } from '@/domain/progression'
import { fromDisplayDistance, fromDisplayWeight, round, toDisplayDistance, toDisplayWeight } from '@/domain/units'
import { exerciseVolume, isWorkingSet, muscleSets } from '@/domain/volume'
import { useActiveWorkout } from '@/state'
import {
  Button,
  Card,
  cn,
  confirm,
  EmptyState,
  formatCount,
  formatDateTime,
  formatNumber,
  formatWeight,
  haptics,
  IconButton,
  List,
  ListRow,
  Num,
  NumberPad,
  Screen,
  SectionHeader,
  Sheet,
  Skeleton,
  SkeletonGroup,
  StatusPill,
  SwipeRow,
  TextArea,
  TextField,
  toast,
} from '@/ui'
import { BodyMap, type MuscleIntensity } from '@/ui/body'
import { formatSets, formatVolume } from './text'

/** Short names for the records a set can hold, for the badges beside it. */
const RECORD_BADGE: Record<SetRecordType, string> = {
  e1rm: '1RM',
  weight: 'Weight',
  volume: 'Volume',
  reps: 'Reps',
  duration: 'Time',
  distance: 'Distance',
}

type Field = 'weight' | 'reps' | 'duration' | 'distance'

/** The numbers a set of each tracking type carries, in the order they are edited. */
const FIELDS: Record<TrackingType, Field[]> = {
  weight_reps: ['weight', 'reps'],
  weighted_bodyweight: ['weight', 'reps'],
  assisted_bodyweight: ['weight', 'reps'],
  bodyweight_reps: ['reps'],
  reps_only: ['reps'],
  duration: ['duration'],
  distance_duration: ['distance', 'duration'],
  weight_distance: ['weight', 'distance'],
}

interface Editing {
  entryId: string
  setId: string
  field: Field
}

/** `/history/:id`: one finished workout in full, editable in place. */
export function Component() {
  const { id } = useParams()
  const workout = useWorkout(id)
  const index = useExerciseMap()
  const libraryReady = useLibraryReady()
  const settings = useSettings()
  const navigate = useNavigate()

  const [menu, setMenu] = useState(false)
  const [text, setText] = useState<{ field: 'name' | 'note'; value: string } | null>(null)
  const [typeOf, setTypeOf] = useState<{ entryId: string; setId: string } | null>(null)
  // The number being edited. It stays set while the keypad slides away, so the keypad keeps its content.
  const [editing, setEditing] = useState<Editing | null>(null)
  const [padOpen, setPadOpen] = useState(false)
  // Sets as edited on the keypad. Tied to the stored version they were made from: once the saved workout
  // arrives, the draft no longer applies and the screen shows what is stored.
  const [draft, setDraft] = useState<{ base: number; exercises: WorkoutExercise[] } | null>(null)
  const [busy, setBusy] = useState(false)
  // Bumped to redraw the set rows after a swipe that did not end in a delete, so the row comes back.
  const [revision, setRevision] = useState(0)

  const units = settings.units
  const unit = units.weight
  const hour12 = settings.timeFormat === '12h'
  const exercises = draft && workout && draft.base === workout.updatedAt ? draft.exercises : (workout?.exercises ?? [])

  const muscles = useMemo(() => {
    if (!workout) return { intensity: {} as MuscleIntensity, top: [] as { id: (typeof MUSCLE_IDS)[number]; sets: number }[] }
    const sets = muscleSets([workout], index)
    const most = MUSCLE_IDS.reduce((max, m) => Math.max(max, sets[m]), 0)
    const intensity: MuscleIntensity = {}
    for (const m of MUSCLE_IDS) if (sets[m] > 0) intensity[m] = sets[m] / most
    const top = MUSCLE_IDS.filter((m) => sets[m] > 0)
      .map((m) => ({ id: m, sets: sets[m] }))
      .sort((a, b) => b.sets - a.sets)
    return { intensity, top }
  }, [workout, index])

  if (workout === undefined || !libraryReady) {
    return (
      <Screen title="Workout" back="/history">
        <SkeletonGroup label="Loading workout" className="flex flex-col gap-4 pt-2">
          <Skeleton className="h-28 rounded-lg" />
          <Skeleton className="h-56 rounded-lg" />
          <Skeleton className="h-48 rounded-lg" />
        </SkeletonGroup>
      </Screen>
    )
  }

  if (workout === null) {
    return (
      <Screen title="Workout" back="/history">
        <EmptyState
          size="page"
          icon={<History />}
          title="This workout is not here"
          body="It may have been deleted, or the data on this phone was replaced since the link was made."
          action={
            <Button asChild>
              <Link to="/history">Back to history</Link>
            </Button>
          }
        />
      </Screen>
    )
  }

  // ── Saving ───────────────────────────────────────────────────────────────

  // The change itself shows on the screen, so a save says nothing more than a tick of the haptics.
  const save = async (patch: Parameters<typeof workoutsRepo.update>[1]): Promise<boolean> => {
    setBusy(true)
    try {
      await workoutsRepo.update(workout.id, patch)
      haptics.success()
      return true
    } catch {
      setDraft(null)
      toast.error('Could not save the change')
      return false
    } finally {
      setBusy(false)
    }
  }

  /** Asks, then deletes the workout and leaves the screen. Resolves to false when the answer was no. */
  const remove = async (prefix = ''): Promise<boolean> => {
    setMenu(false)
    const ok = await confirm({
      title: 'Delete this workout?',
      description: `${prefix ? `${prefix} ` : ''}It leaves your history, and any records it set are worked out again.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return false
    // Leave first, so this screen is not left showing a workout that is gone: back to where it was opened from,
    // or to the history when it was opened directly.
    const cameFromApp = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0
    if (cameFromApp) void navigate(-1)
    else void navigate('/history', { replace: true })
    try {
      await workoutsRepo.remove(workout.id)
      toast.undo('Workout deleted', () => {
        void workoutsRepo.bulkImport([workout])
      })
    } catch {
      toast.error('Could not delete the workout')
    }
    return true
  }

  const changeSet = (entryId: string, setId: string, change: (set: WorkoutSet) => WorkoutSet) =>
    exercises.map((entry) => (entry.id !== entryId ? entry : { ...entry, sets: entry.sets.map((set) => (set.id === setId ? change(set) : set)) }))

  const findSet = (entryId: string, setId: string): WorkoutSet | undefined =>
    exercises.find((entry) => entry.id === entryId)?.sets.find((set) => set.id === setId)

  const openPad = (target: Editing) => {
    // A save is on its way; the numbers on screen are about to be replaced.
    if (busy) return
    haptics.tap()
    setEditing(target)
    setPadOpen(true)
  }

  const closePad = () => {
    setPadOpen(false)
    if (draft && draft.base === workout.updatedAt) void save({ exercises: draft.exercises })
  }

  const removeSet = (entryId: string, setId: string) => {
    const before = workout.exercises
    const next = before
      .map((entry) => (entry.id === entryId ? { ...entry, sets: entry.sets.filter((set) => set.id !== setId) } : entry))
      .filter((entry) => entry.sets.length > 0)
    // The row has already slid away. If nothing is deleted after all, redraw it.
    const restoreRow = () => setRevision((n) => n + 1)
    if (!next.some((entry) => entry.sets.some((set) => set.done))) {
      void remove('Deleting the last set deletes the workout.').then((deleted) => {
        if (!deleted) restoreRow()
      })
      return
    }
    void save({ exercises: next }).then((saved) => {
      if (!saved) return restoreRow()
      toast.undo('Set deleted', () => {
        void workoutsRepo.update(workout.id, { exercises: before })
      })
    })
  }

  const addSet = (entry: WorkoutExercise) => {
    const last = entry.sets[entry.sets.length - 1]
    const copy = buildWorkoutSet({ type: last?.type === 'warmup' ? 'normal' : (last?.type ?? 'normal'), done: true })
    if (last?.weightKg !== undefined) copy.weightKg = last.weightKg
    if (last?.reps !== undefined) copy.reps = last.reps
    if (last?.durationSec !== undefined) copy.durationSec = last.durationSec
    if (last?.distanceM !== undefined) copy.distanceM = last.distanceM
    void save({ exercises: workout.exercises.map((e) => (e.id === entry.id ? { ...e, sets: [...e.sets, copy] } : e)) })
  }

  // ── Workout actions ──────────────────────────────────────────────────────

  const repeat = async () => {
    const store = useActiveWorkout.getState()
    let started = await store.repeatWorkout(workout.id)
    if (!started && store.workout) {
      const replace = await confirm({
        title: 'Replace the workout in progress?',
        description: `"${store.workout.name}" is still running. Starting this one discards it.`,
        confirmLabel: 'Replace',
        tone: 'danger',
      })
      if (!replace) return
      started = await useActiveWorkout.getState().repeatWorkout(workout.id, { replace: true })
    }
    if (started) void navigate('/workout')
    else toast.error('Could not start the workout')
  }

  const saveAsRoutine = async () => {
    setMenu(false)
    try {
      const routine = await routinesRepo.createFromWorkout(workout)
      toast.success('Saved as a routine', {
        description: routine.name,
        action: { label: 'Open', onClick: () => void navigate(`/train/routine/${routine.id}`) },
      })
    } catch {
      toast.error('Could not save the routine')
    }
  }

  // ── Keypad ───────────────────────────────────────────────────────────────

  const editingEntry = editing ? exercises.find((entry) => entry.id === editing.entryId) : undefined
  const editingSet = editing ? findSet(editing.entryId, editing.setId) : undefined
  const editingExercise = editingEntry ? index.get(editingEntry.exerciseId) : undefined
  const editingTracking = editingExercise?.tracking ?? 'weight_reps'
  const editingFields = FIELDS[editingTracking]
  // Named as on its row: working sets are numbered, the others go by their type.
  const editingSetName = (() => {
    if (!editingEntry || !editingSet) return ''
    if (editingSet.type !== 'normal') return SET_TYPE_LABELS[editingSet.type].name
    const before = editingEntry.sets.slice(0, editingEntry.sets.indexOf(editingSet) + 1)
    return `Set ${formatNumber(before.filter(isWorkingSet).length)}`
  })()

  const pad = (() => {
    if (!editing || !editingSet) return null
    const { field } = editing
    const patch = (apply: (set: WorkoutSet, value: number | null) => void) => (value: number | null) =>
      setDraft({
        base: workout.updatedAt,
        exercises: changeSet(editing.entryId, editing.setId, (set) => {
          const next = { ...set }
          apply(next, value)
          return next
        }),
      })
    switch (field) {
      case 'weight':
        return {
          title: editingTracking === 'assisted_bodyweight' ? 'Assistance' : editingTracking === 'weighted_bodyweight' ? 'Added weight' : 'Weight',
          unit: unit as string,
          value: editingSet.weightKg === undefined ? null : round(toDisplayWeight(editingSet.weightKg, unit), 2),
          step: round(toDisplayWeight(resolveIncrementKg(editingExercise?.equipment ?? 'other', settings.equipment.incrementsKg, unit), unit), 2),
          decimals: 2,
          onChange: patch((set, value) => {
            if (value === null) delete set.weightKg
            else set.weightKg = fromDisplayWeight(value, unit)
          }),
        }
      case 'reps':
        return {
          title: 'Reps',
          unit: 'reps',
          value: editingSet.reps ?? null,
          step: 1,
          decimals: 0,
          onChange: patch((set, value) => {
            if (value === null) delete set.reps
            else set.reps = value
          }),
        }
      case 'duration':
        return {
          title: 'Time',
          unit: 'sec',
          value: editingSet.durationSec ?? null,
          step: 5,
          decimals: 0,
          onChange: patch((set, value) => {
            if (value === null) delete set.durationSec
            else set.durationSec = value
          }),
        }
      case 'distance': {
        const metres = editingTracking === 'weight_distance'
        return {
          title: 'Distance',
          unit: metres ? 'm' : (units.distance as string),
          value: editingSet.distanceM === undefined ? null : metres ? editingSet.distanceM : round(toDisplayDistance(editingSet.distanceM, units.distance), 2),
          step: metres ? 5 : 0.5,
          decimals: metres ? 0 : 2,
          onChange: patch((set, value) => {
            if (value === null) delete set.distanceM
            else set.distanceM = metres ? value : fromDisplayDistance(value, units.distance)
          }),
        }
      }
    }
  })()
  const nextField = editing ? editingFields[editingFields.indexOf(editing.field) + 1] : undefined

  const totals = workout.totals
  const typeTarget = typeOf ? findSet(typeOf.entryId, typeOf.setId) : undefined

  return (
    <Screen
      title={workout.name}
      eyebrow={formatDateTime(workout.startedAt, hour12)}
      back="/history"
      actions={
        <IconButton label="Workout actions" onClick={() => setMenu(true)}>
          <Ellipsis />
        </IconButton>
      }
      footer={
        <Button variant="primary" block leading={<Repeat className="size-5" />} onClick={repeat}>
          Repeat workout
        </Button>
      }
    >
      <div className="stagger flex flex-col gap-6 pt-2" data-screen="workout-detail" data-workout={workout.id} data-busy={busy}>
        {/* Totals */}
        <Card data-block="detail-totals">
          <div className="flex justify-between gap-x-3">
            <Total name="duration" raw={workout.durationSec} label="Time" seconds={workout.durationSec} />
            <Total name="volume" raw={totals.volumeKg} label="Volume" value={Math.round(toDisplayWeight(totals.volumeKg, unit))} unit={unit} />
            <Total name="sets" raw={totals.sets} label="Sets" value={totals.sets} />
            <Total name="reps" raw={totals.reps} label="Reps" value={totals.reps} />
          </div>
          {totals.prs > 0 || workout.deload || workout.effort !== undefined || workout.source !== 'soma' || workout.bodyweightKg !== undefined ? (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
              {totals.prs > 0 ? (
                <StatusPill icon={<Trophy />}>
                  <span data-stat="records" data-value={totals.prs}>
                    {formatCount(totals.prs, 'record')}
                  </span>
                </StatusPill>
              ) : null}
              {workout.deload ? <StatusPill dot={false}>Deload</StatusPill> : null}
              {workout.effort !== undefined ? (
                <StatusPill variant="outline" dot={false}>
                  Effort {formatNumber(workout.effort, { maxDecimals: 1 })}/10
                </StatusPill>
              ) : null}
              {workout.source === 'strong' || workout.source === 'hevy' ? (
                <StatusPill variant="outline" dot={false}>
                  From {workout.source === 'strong' ? 'Strong' : 'Hevy'}
                </StatusPill>
              ) : null}
              {workout.bodyweightKg !== undefined ? (
                <span className="ml-auto flex items-baseline gap-1.5">
                  <span className="tick">Body weight</span>
                  <span className="unit text-micro">{formatWeight(workout.bodyweightKg, unit, { decimals: 1 })}</span>
                </span>
              ) : null}
            </div>
          ) : null}
        </Card>

        {/* Note */}
        {workout.note ? (
          <button
            type="button"
            onClick={() => {
              haptics.tap()
              setText({ field: 'note', value: workout.note ?? '' })
            }}
            data-block="detail-note"
            className="hl press flex items-start gap-3 rounded-lg border border-line bg-surface-1 p-4 text-left active:bg-surface-3"
          >
            <StickyNote aria-hidden className="mt-0.5 size-[18px] shrink-0 text-fg-3" />
            <span className="min-w-0 flex-1">
              <span className="eyebrow block">Note</span>
              <span className="mt-1 block text-pretty whitespace-pre-wrap text-base text-fg select-text">{workout.note}</span>
            </span>
          </button>
        ) : null}

        {/* Muscles */}
        {muscles.top.length > 0 ? (
          <section>
            <SectionHeader eyebrow="Muscles worked · sets" />
            <Card data-block="detail-muscles" className="flex items-center gap-2">
              <BodyMap label="Muscles worked in this workout" intensity={muscles.intensity} height={172} viewLabels={false} className="shrink-0" />
              <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
                {muscles.top.slice(0, 6).map((m) => (
                  <li key={m.id} className="flex items-baseline justify-between gap-2 text-sm" data-muscle={m.id} data-value={m.sets}>
                    <span className="truncate text-fg-2">{MUSCLES[m.id].name}</span>
                    <span data-col="muscles-worked" className="font-mono text-xs font-medium text-fg tabular-nums">
                      {formatSets(m.sets)}
                    </span>
                  </li>
                ))}
                {muscles.top.length > 6 ? <li className="tick">+{formatNumber(muscles.top.length - 6)} more</li> : null}
              </ul>
            </Card>
          </section>
        ) : null}

        {/* Exercises */}
        <section>
          <SectionHeader eyebrow={`${formatCount(exercises.length, 'exercise')} · tap a number to edit`} />
          <div className="flex flex-col gap-3">
            {exercises.map((entry) => {
              const exercise = index.get(entry.exerciseId)
              const tracking = exercise?.tracking ?? 'weight_reps'
              const volume = exerciseVolume(entry.sets, tracking)
              // The numbers of a card read as columns: each takes the width of the longest in its column, and so does its unit.
              const columns = new Map(
                FIELDS[tracking].map((field) => {
                  const parts = entry.sets.map((set) => fieldParts(fieldText(set, field, tracking, units)))
                  return [field, { number: Math.max(0, ...parts.map((part) => part[0].length)), unit: Math.max(0, ...parts.map((part) => part[1].length)) }]
                }),
              )
              let number = 0
              return (
                <Card key={entry.id} padding="none" data-entry={entry.id} data-exercise={entry.exerciseId}>
                  <Link
                    to={`/stats/exercise/${entry.exerciseId}`}
                    onClick={() => haptics.tap()}
                    className="flex min-h-14 items-center gap-3 px-4 pt-3 pb-2 active:bg-white/5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-semibold text-fg">{exercise?.name ?? 'Unknown exercise'}</span>
                      {/* The count is a caps annotation; a volume keeps its unit's case. */}
                      <span className="mt-0.5 flex min-w-0 items-baseline gap-1.5">
                        <span className="tick truncate">
                          {formatCount(volume.sets, 'set')}
                          {volume.volumeKg > 0 ? ' ·' : volume.reps > 0 ? ` · ${formatCount(volume.reps, 'rep')}` : ''}
                        </span>
                        {volume.volumeKg > 0 ? <span className="unit shrink-0 text-micro">{formatVolume(volume.volumeKg, unit)}</span> : null}
                      </span>
                    </span>
                    {entry.sessionVolumePR ? (
                      <StatusPill size="sm" icon={<Trophy />}>
                        Workout volume
                      </StatusPill>
                    ) : null}
                    <ChevronRight aria-hidden className="-mr-1 size-[18px] shrink-0 text-fg-3" />
                  </Link>
                  {entry.note ? <p className="px-4 pb-2 text-pretty text-sm text-fg-2">{entry.note}</p> : null}

                  <ul className="border-t border-line">
                    {entry.sets.map((set) => {
                      if (isWorkingSet(set)) number += 1
                      const label = set.type === 'normal' ? formatNumber(number) : SET_TYPE_LABELS[set.type].short
                      return (
                        <li key={`${set.id}:${revision}`} className="border-b border-line last:border-b-0" data-set={set.id}>
                          <SwipeRow onDelete={() => removeSet(entry.id, set.id)}>
                            <div className={cn('flex min-h-13 flex-wrap items-center gap-x-1 pr-3 pl-2', !set.done && 'opacity-50')}>
                              <button
                                type="button"
                                aria-label={`Set type: ${SET_TYPE_LABELS[set.type].name}. Change`}
                                onClick={() => {
                                  haptics.tap()
                                  setTypeOf({ entryId: entry.id, setId: set.id })
                                }}
                                className="press grid size-12 shrink-0 place-items-center"
                              >
                                <span
                                  className={cn(
                                    'grid size-7 place-items-center rounded-full font-mono text-xs font-medium',
                                    set.type === 'warmup' ? 'bg-white/5 text-fg-2' : 'bg-white/8 text-fg',
                                  )}
                                >
                                  {label}
                                </span>
                              </button>

                              <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
                                {FIELDS[tracking].map((field, i) => (
                                  <span key={field} className="flex items-center gap-1">
                                    {i > 0 ? <span className="text-fg-3" aria-hidden>×</span> : null}
                                    <button
                                      type="button"
                                      data-field={field}
                                      onClick={() => openPad({ entryId: entry.id, setId: set.id, field })}
                                      className={cn(
                                        'press min-h-12 rounded-sm px-2 text-left font-mono text-sm font-medium text-fg tabular-nums active:bg-white/8',
                                        // The number on the keypad: a selected state, so off-white.
                                        padOpen && editing?.setId === set.id && editing.field === field && 'bg-white/12',
                                      )}
                                    >
                                      <FieldCell text={fieldText(set, field, tracking, units)} widths={columns.get(field)} />
                                    </button>
                                  </span>
                                ))}
                                {set.rpe !== undefined ? <span className="tick ml-1">RPE {formatNumber(set.rpe, { maxDecimals: 1 })}</span> : null}
                              </div>

                              {/* Record badges sit at the end of the row, and drop to a line of their own when there is no room. */}
                              {set.prs && set.prs.length > 0 ? (
                                <span className="ml-auto flex flex-wrap justify-end gap-1 py-1.5 pl-12" data-set-records={set.prs.length}>
                                  {set.prs.map((type) => (
                                    <StatusPill key={type} size="sm" icon={<Trophy />}>
                                      {RECORD_BADGE[type]}
                                    </StatusPill>
                                  ))}
                                </span>
                              ) : null}
                            </div>
                          </SwipeRow>
                        </li>
                      )
                    })}
                  </ul>
                  <div className="border-t border-line px-2 py-1">
                    <Button variant="ghost" size="sm" leading={<Plus className="size-4" />} onClick={() => addSet(entry)}>
                      Add set
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>
        </section>
      </div>

      {/* Keypad for a set's numbers. Changes are saved when it closes. */}
      {pad && editing ? (
        <NumberPad
          // A keypad per set: one that is still sliding away never carries its digits over to another set.
          key={`${editing.entryId}:${editing.setId}`}
          open={padOpen}
          onOpenChange={(open) => {
            if (!open) closePad()
          }}
          label={`${pad.title} · ${editingSetName}`}
          unit={pad.unit}
          value={pad.value}
          onChange={pad.onChange}
          step={pad.step}
          decimals={pad.decimals}
          hint={editingExercise?.name}
          {...(nextField && editing ? { onNext: () => setEditing({ ...editing, field: nextField }) } : {})}
        />
      ) : null}

      {/* Set type */}
      <Sheet open={typeOf !== null} onOpenChange={(open) => !open && setTypeOf(null)} title="Set type">
        <List variant="plain">
          {SET_TYPES.map((type: SetType) => (
            <ListRow
              key={type}
              title={SET_TYPE_LABELS[type].name}
              subtitle={TYPE_NOTE[type]}
              trailing={typeTarget?.type === type ? <Check className="size-5 text-fg" aria-label="Selected" /> : null}
              onClick={() => {
                if (typeOf && typeTarget && typeTarget.type !== type) {
                  void save({ exercises: changeSet(typeOf.entryId, typeOf.setId, (set) => ({ ...set, type })) })
                }
                setTypeOf(null)
              }}
            />
          ))}
        </List>
      </Sheet>

      {/* Workout actions */}
      <Sheet open={menu} onOpenChange={setMenu} title={workout.name} description={formatDateTime(workout.startedAt, hour12)}>
        <List variant="plain">
          <ListRow
            leading={<Pencil className="size-5 text-fg-2" />}
            title="Rename"
            onClick={() => {
              setMenu(false)
              setText({ field: 'name', value: workout.name })
            }}
          />
          <ListRow
            leading={<NotebookPen className="size-5 text-fg-2" />}
            title={workout.note ? 'Edit note' : 'Add a note'}
            onClick={() => {
              setMenu(false)
              setText({ field: 'note', value: workout.note ?? '' })
            }}
          />
          <ListRow leading={<BookmarkPlus className="size-5 text-fg-2" />} title="Save as routine" subtitle="Same exercises, sets and weights as targets" onClick={saveAsRoutine} />
          <ListRow
            leading={<Feather className="size-5 text-fg-2" />}
            title={workout.deload ? 'Count as a normal workout' : 'Mark as a deload'}
            subtitle="Deload workouts are left out of progression and trends"
            onClick={() => {
              setMenu(false)
              void save({ deload: !workout.deload })
            }}
          />
          <ListRow leading={<Trash2 className="size-5 text-coral" />} title={<span className="text-coral">Delete workout</span>} onClick={() => void remove()} />
        </List>
      </Sheet>

      {/* Name and note */}
      <Sheet
        open={text !== null}
        onOpenChange={(open) => !open && setText(null)}
        title={text?.field === 'name' ? 'Rename workout' : 'Workout note'}
        footer={
          <Button
            variant="primary"
            block
            disabled={text?.field === 'name' && text.value.trim() === ''}
            onClick={() => {
              if (!text) return
              const value = text.value.trim()
              setText(null)
              void save(text.field === 'name' ? { name: value } : { note: value })
            }}
          >
            Save
          </Button>
        }
      >
        {text?.field === 'name' ? (
          <TextField label="Name" value={text.value} onChange={(value) => setText({ field: 'name', value })} maxLength={60} autoFocus />
        ) : text ? (
          <TextArea label="Note" value={text.value} onChange={(value) => setText({ field: 'note', value })} rows={4} hint="Leave it empty to remove the note." />
        ) : null}
      </Sheet>
    </Screen>
  )
}

const TYPE_NOTE: Record<SetType, string> = {
  normal: 'Counts for volume and records',
  warmup: 'Counts for nothing',
  drop: 'Counts for volume, not for set records',
  failure: 'A working set taken to failure',
}

function fieldText(set: WorkoutSet, field: Field, tracking: TrackingType, units: Pick<UnitPrefs, 'weight' | 'distance'>): string {
  switch (field) {
    case 'weight': {
      if (set.weightKg === undefined) return tracking === 'weight_reps' || tracking === 'weight_distance' ? `– ${units.weight}` : 'Body weight'
      // Assistance is named, as on the workout card (`6 reps · 20 kg assist`), not written as a negative load: the
      // mono face of these rows draws a minus sign like a hyphen.
      if (tracking === 'assisted_bodyweight' && set.weightKg > 0) return `${formatWeight(set.weightKg, units.weight)} assist`
      return `${tracking === 'weighted_bodyweight' && set.weightKg > 0 ? '+' : ''}${formatWeight(set.weightKg, units.weight)}`
    }
    case 'reps':
      return set.reps === undefined ? '– reps' : formatCount(set.reps, 'rep')
    case 'duration':
      return set.durationSec === undefined ? '– s' : describeDuration(set.durationSec, 's')
    case 'distance':
      if (set.distanceM === undefined) return '–'
      return tracking === 'weight_distance'
        ? `${formatNumber(set.distanceM)} m`
        : `${formatNumber(toDisplayDistance(set.distanceM, units.distance), { maxDecimals: 2 })} ${units.distance}`
  }
}

/** What a set's field shows, as its number and what follows it: `72.5` and `kg`, `1` and `min 15 s`, `Body` and `weight`. */
function fieldParts(text: string): [number: string, unit: string] {
  const cut = text.indexOf(' ')
  return cut < 0 ? [text, ''] : [text.slice(0, cut), text.slice(cut + 1)]
}

/**
 * A set's field in its column. The face is monospaced, so a slot as many characters wide as the longest number in the
 * card ends every number at one edge, and the units start together after it.
 */
function FieldCell({ text, widths }: { text: string; widths: { number: number; unit: number } | undefined }) {
  const [number, unit] = fieldParts(text)
  return (
    <>
      <span className="inline-block text-right" style={{ minWidth: `${widths?.number ?? 0}ch` }} data-set-number>
        {number}
      </span>
      {unit ? (
        <>
          {' '}
          <span className="inline-block" style={{ minWidth: `${widths?.unit ?? 0}ch` }}>
            {unit}
          </span>
        </>
      ) : null}
    </>
  )
}

/** One total of the workout. A length of time (`seconds`) is written in hours and minutes, each number with its unit. */
function Total({ name, raw, label, value, seconds, unit }: { name: string; raw: number; label: string; value?: number; seconds?: number; unit?: string }) {
  return (
    <div className="min-w-0" data-stat={name} data-value={raw}>
      <div className="eyebrow truncate">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
        {seconds !== undefined ? (
          durationParts(seconds).map((part) => (
            <span key={part.unit} className="flex items-baseline gap-1">
              <Num value={part.value} className="display text-2xl leading-none text-fg" />
              <span className="unit">{part.unit}</span>
            </span>
          ))
        ) : (
          <Num value={value} className="display text-2xl leading-none text-fg" />
        )}
        {unit ? <span className="unit">{unit}</span> : null}
      </div>
    </div>
  )
}
