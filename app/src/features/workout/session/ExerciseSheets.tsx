/**
 * The sheets that belong to one exercise or one set of the session: the
 * options menu and what it leads to (notes, rest time, superset, warm-ups),
 * and the set-type picker.
 */
import { ArrowUpDown, Check, Flame, Link2, Replace, StickyNote, Timer, Trash2, Unlink2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useExercise, useExerciseMap, useExerciseMeta, useSettings } from '@/data/hooks'
import { UNKNOWN_EXERCISE_NAME } from '@/data/library'
import { exercisesRepo, settingsRepo } from '@/data/repos'
import { SET_TYPES, SET_TYPE_LABELS, type SetType } from '@/data/types'
import { fromDisplayWeight, round, toDisplayWeight } from '@/domain/units'
import { generateWarmupSets } from '@/domain/warmup'
import { useActiveExercise, useActiveWorkout } from '@/state'
import { Button } from '@/ui/Button'
import { Checkbox } from '@/ui/Checkbox'
import { Chip } from '@/ui/Chip'
import { cn } from '@/ui/cn'
import { formatCount, formatNumber, formatTimer, formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconTile } from '@/ui/IconTile'
import { List, ListRow } from '@/ui/ListRow'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Sheet } from '@/ui/Sheet'
import { Stepper } from '@/ui/Stepper'
import { SwitchRow } from '@/ui/Switch'
import { TextArea } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { kindOf, labelSets } from '../lib/fields'
import { rowHints } from '../lib/previous'
import {
  addWarmups,
  insertSets,
  pairSuperset,
  removeExercise,
  removeSet,
  restoreExercise,
  setExerciseRest,
} from '../lib/session'
import { closeSheet, openSheet, useSheet } from '../lib/ui'
import { useEntryModel } from '../lib/useEntryModel'
import { usePlateBar } from '../lib/plates'

const onOpenChange = (open: boolean): void => {
  if (!open) closeSheet()
}

// --- options menu ------------------------------------------------------------------

export function ExerciseMenuSheet() {
  const { open, sheet } = useSheet('menu')
  const model = useEntryModel(sheet?.entryId)
  const prefs = useActiveWorkout((state) => state.workout?.prefs)
  const count = useActiveWorkout((state) => state.workout?.exercises.length ?? 0)
  const showRpe = useSettings().showRpe !== false
  const entry = model?.entry
  const entryId = entry?.id ?? ''
  const rest = entry?.restSec ?? prefs?.defaultRestSec ?? 0
  // A warm-up ramp is worked out from a load; without one a single warm-up set is added.
  const ramp = entry?.tracking === 'weight_reps'

  const remove = () => {
    closeSheet()
    const removed = removeExercise(entryId)
    if (removed) toast.undo(`${model?.name || 'Exercise'} removed`, () => restoreExercise(removed))
  }

  return (
    <Sheet open={open && entry !== undefined} onOpenChange={onOpenChange} title={model?.name || 'Exercise'}>
      <List variant="plain">
        <ListRow
          leading={<IconTile size="sm"><Replace /></IconTile>}
          title="Replace exercise"
          subtitle="Keeps its place and its number of sets"
          onClick={() => openSheet({ kind: 'replace', entryId })}
        />
        <ListRow
          leading={<IconTile size="sm"><StickyNote /></IconTile>}
          title={entry?.note ? 'Edit note' : 'Add note'}
          subtitle="For this session, or pinned to the exercise"
          onClick={() => openSheet({ kind: 'note', entryId })}
        />
        <ListRow
          leading={<IconTile size="sm">{entry?.supersetId ? <Unlink2 /> : <Link2 />}</IconTile>}
          title={entry?.supersetId ? 'Change superset' : 'Superset with'}
          subtitle="Alternate sets with another exercise"
          disabled={count < 2}
          onClick={() => openSheet({ kind: 'superset', entryId })}
        />
        <ListRow
          leading={<IconTile size="sm"><Timer /></IconTile>}
          title="Rest time"
          trailing={<span className="font-mono text-sm text-fg">{rest > 0 ? formatTimer(rest) : 'Off'}</span>}
          onClick={() => openSheet({ kind: 'rest-time', entryId })}
        />
        <ListRow
          leading={<IconTile size="sm"><Flame /></IconTile>}
          title={ramp ? 'Add warm-up sets' : 'Add warm-up set'}
          subtitle={ramp ? 'A ramp up to the working weight' : undefined}
          onClick={() => {
            if (ramp) {
              openSheet({ kind: 'warmup', entryId })
              return
            }
            addWarmups(entryId, [{}])
            closeSheet()
          }}
        />
        <ListRow
          leading={<IconTile size="sm"><ArrowUpDown /></IconTile>}
          title="Reorder exercises"
          disabled={count < 2}
          onClick={() => openSheet({ kind: 'reorder' })}
        />
        <SwitchRow
          title="RPE column"
          subtitle={
            entry?.suggestion?.rule === 'rpe'
              ? 'Always shown here: this exercise progresses by RPE'
              : 'Rate the effort of each set. Applies to every exercise'
          }
          checked={showRpe || entry?.suggestion?.rule === 'rpe'}
          disabled={entry?.suggestion?.rule === 'rpe'}
          onChange={(value) => void settingsRepo.update({ showRpe: value })}
        />
        <ListRow
          leading={<IconTile size="sm" tone="coral"><Trash2 /></IconTile>}
          title={<span className="text-coral">Remove exercise</span>}
          onClick={remove}
        />
      </List>
    </Sheet>
  )
}

// --- notes -------------------------------------------------------------------------

export function NoteSheet() {
  const { open, sheet } = useSheet('note')
  const entry = useActiveExercise(sheet?.entryId)
  const exercise = useExercise(entry?.exerciseId)
  return (
    <Sheet open={open && entry !== undefined} onOpenChange={onOpenChange} title="Notes" description={exercise?.name}>
      {entry ? <NoteForm entryId={entry.id} exerciseId={entry.exerciseId} note={entry.note ?? ''} /> : null}
    </Sheet>
  )
}

function NoteForm({ entryId, exerciseId, note }: { entryId: string; exerciseId: string; note: string }) {
  const meta = useExerciseMeta(exerciseId)
  const stored = meta?.note ?? ''
  const [pinned, setPinned] = useState<string | null>(null)
  const latest = useRef({ pinned, stored })
  useEffect(() => {
    latest.current = { pinned, stored }
  })
  // The pinned note is saved when the field is left and when the sheet closes.
  const save = () => {
    const { pinned: draft, stored: was } = latest.current
    if (draft !== null && draft.trim() !== was) void exercisesRepo.setNote(exerciseId, draft.trim())
  }
  useEffect(() => save, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col gap-4 pb-1">
      <TextArea
        label="This session"
        placeholder="How it felt, a setup detail"
        value={note}
        onChange={(value) => useActiveWorkout.getState().setExerciseNote(entryId, value)}
        rows={2}
        maxLength={500}
      />
      <TextArea
        label="Pinned"
        hint="Stays with the exercise and shows every time you do it."
        placeholder="A cue to remember"
        value={pinned ?? stored}
        onChange={setPinned}
        onBlur={save}
        rows={2}
        maxLength={500}
      />
      <Button variant="primary" block onClick={closeSheet}>
        Done
      </Button>
    </div>
  )
}

// --- rest time ---------------------------------------------------------------------

const REST_PRESETS = [0, 30, 60, 90, 120, 150, 180, 240, 300]

export function RestTimeSheet() {
  const { open, sheet } = useSheet('rest-time')
  const entry = useActiveExercise(sheet?.entryId)
  const exercise = useExercise(entry?.exerciseId)
  const prefs = useActiveWorkout((state) => state.workout?.prefs)
  const fallback = prefs?.defaultRestSec ?? 120
  const value = entry?.restSec ?? fallback
  const entryId = entry?.id ?? ''

  return (
    <Sheet
      open={open && entry !== undefined}
      onOpenChange={onOpenChange}
      title="Rest time"
      description={exercise ? `After each working set of ${exercise.name}.` : undefined}
    >
      <div className="flex flex-col items-center gap-5 pt-2 pb-1">
        <Stepper
          label="Rest"
          size="lg"
          value={value}
          onChange={(next) => setExerciseRest(entryId, next)}
          step={15}
          min={0}
          max={900}
          format={(seconds) => (seconds === 0 ? 'Off' : formatTimer(seconds))}
        />
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Rest presets">
          {REST_PRESETS.map((seconds) => (
            <Chip key={seconds} selected={seconds === value} onClick={() => setExerciseRest(entryId, seconds)}>
              {seconds === 0 ? 'Off' : formatTimer(seconds)}
            </Chip>
          ))}
        </div>
        <p className="text-center text-sm text-fg-2">
          {prefs?.autoStartRest === false
            ? 'The timer does not start by itself: auto-start is off in Settings.'
            : `Warm-up sets rest ${prefs?.warmupRestSec ? formatTimer(prefs.warmupRestSec) : 'without a timer'}.`}
        </p>
        {/* Always there, so the controls above never move under the finger. */}
        <Button variant="ghost" size="sm" disabled={entry?.restSec === undefined} onClick={() => setExerciseRest(entryId, undefined)}>
          {entry?.restSec === undefined ? `This is the default` : `Back to the default, ${fallback > 0 ? formatTimer(fallback) : 'off'}`}
        </Button>
      </div>
    </Sheet>
  )
}

// --- superset ----------------------------------------------------------------------

export function SupersetSheet() {
  const { open, sheet } = useSheet('superset')
  const entry = useActiveExercise(sheet?.entryId)
  return (
    <Sheet
      open={open && entry !== undefined}
      onOpenChange={onOpenChange}
      title="Superset"
      description="Sets alternate between the exercises. Rest starts after each round."
    >
      {entry ? <SupersetForm entryId={entry.id} supersetId={entry.supersetId} /> : null}
    </Sheet>
  )
}

function SupersetForm({ entryId, supersetId }: { entryId: string; supersetId: string | undefined }) {
  const exercises = useActiveWorkout((state) => state.workout?.exercises)
  const library = useExerciseMap()
  const others = useMemo(() => (exercises ?? []).filter((entry) => entry.id !== entryId), [exercises, entryId])
  const [picked, setPicked] = useState<string[]>(() =>
    supersetId === undefined ? [] : others.filter((entry) => entry.supersetId === supersetId).map((entry) => entry.id),
  )
  const toggle = (id: string, on: boolean) => setPicked((current) => (on ? [...current, id] : current.filter((x) => x !== id)))

  const save = () => {
    if (picked.length === 0) useActiveWorkout.getState().removeFromSuperset(entryId)
    else pairSuperset([entryId, ...picked])
    haptics.success()
    closeSheet()
  }

  return (
    <div className="flex flex-col gap-4 pb-1">
      <List variant="plain">
        {others.map((entry) => (
          <Checkbox key={entry.id} checked={picked.includes(entry.id)} onChange={(on) => toggle(entry.id, on)} className="min-h-14">
            <span className="block truncate font-medium">{library.get(entry.exerciseId)?.name ?? UNKNOWN_EXERCISE_NAME}</span>
            <span className="block text-sm text-fg-2">{formatCount(entry.sets.length, 'set')}</span>
          </Checkbox>
        ))}
      </List>
      <Button variant="primary" block disabled={picked.length === 0 && supersetId === undefined} onClick={save}>
        {picked.length === 0
          ? supersetId === undefined
            ? 'Pick an exercise'
            : 'Remove from superset'
          : `Superset ${formatCount(picked.length + 1, 'exercise')}`}
      </Button>
    </div>
  )
}

// --- warm-ups ----------------------------------------------------------------------

export function WarmupSheet() {
  const { open, sheet } = useSheet('warmup')
  const model = useEntryModel(sheet?.entryId)
  return (
    <Sheet
      open={open && model !== undefined}
      onOpenChange={onOpenChange}
      title="Warm-up sets"
      description="Lighter sets that ramp up to the working weight. They count for nothing."
    >
      {model ? <WarmupForm model={model} /> : null}
    </Sheet>
  )
}

type RampCount = 'auto' | '1' | '2' | '3' | '4'

function WarmupForm({ model }: { model: NonNullable<ReturnType<typeof useEntryModel>> }) {
  const { entry, units, incrementKg } = model
  const unit = units.weight
  const [bar] = usePlateBar(model.exercise?.equipment ?? 'other')
  const barKg = model.plates ? (bar?.weightKg ?? 0) : 0
  const decimals = unit === 'kg' ? 2 : 1
  const step = Math.max(unit === 'kg' ? 0.25 : 0.5, round(toDisplayWeight(incrementKg, unit), 2))

  // The weight the working sets are about to be done at.
  const initialKg = useMemo(() => {
    const index = entry.sets.findIndex((set) => kindOf(set.type) === 'work' && !set.done)
    const at = index === -1 ? entry.sets.findIndex((set) => kindOf(set.type) === 'work') : index
    const set = entry.sets[at]
    return set?.weightKg ?? rowHints(entry.sets, at, model.previous[at]).weightKg ?? barKg
    // Read once, when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [shown, setShown] = useState(() => round(toDisplayWeight(initialKg, unit), decimals))
  const [count, setCount] = useState<RampCount>('auto')
  const workKg = fromDisplayWeight(shown, unit)
  const ramp = useMemo(
    () => generateWarmupSets(workKg, { barKg, incrementKg, ...(count === 'auto' ? {} : { count: Number(count) }) }),
    [workKg, barKg, incrementKg, count],
  )

  const add = () => {
    addWarmups(
      entry.id,
      ramp.map((set) => ({ weightKg: set.weightKg, reps: set.reps })),
    )
    haptics.success()
    closeSheet()
  }

  return (
    <div className="flex flex-col gap-5 pb-1">
      {/* The ramp changes length, so it sits above the controls: in a sheet, what is below stays put. */}
      {ramp.length > 0 ? (
        <List>
          {ramp.map((set, index) => (
            <div key={index} className="flex min-h-12 items-center gap-3 px-4">
              <span className="grid size-6.5 place-items-center rounded-full border border-line-strong font-mono text-label font-semibold text-fg-2">
                W
              </span>
              <span className="display flex-1 text-xl leading-none text-fg">
                {formatWeight(set.weightKg, unit)} <span className="text-fg-2">×</span> {formatNumber(set.reps)}
              </span>
              <span className="tick">{formatNumber(set.percent * 100)}%</span>
            </div>
          ))}
        </List>
      ) : (
        <p className="rounded-lg border border-line bg-surface-2 px-4 py-5 text-center text-sm text-fg-2">
          {barKg > 0 && workKg <= barKg
            ? `At ${formatWeight(workKg, unit)} the bar itself is the warm-up.`
            : 'Set the working weight to build a ramp.'}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow">Working weight</span>
        <Stepper label="Working weight" value={shown} onChange={setShown} step={step} min={0} max={unit === 'kg' ? 1000 : 2200} unit={unit} size="lg" />
      </div>
      <SegmentedControl<RampCount>
        label="Number of warm-up sets"
        mono
        value={count}
        onChange={setCount}
        options={[
          { value: 'auto', label: 'Auto' },
          { value: '1', label: '1' },
          { value: '2', label: '2' },
          { value: '3', label: '3' },
          { value: '4', label: '4' },
        ]}
      />
      <Button variant="primary" block disabled={ramp.length === 0} onClick={add}>
        {ramp.length === 0 ? 'Nothing to add' : `Add ${formatCount(ramp.length, 'warm-up set')}`}
      </Button>
    </div>
  )
}

// --- set type ----------------------------------------------------------------------

const TYPE_NOTES: Record<SetType, string> = {
  normal: 'Counts for volume, records and progression.',
  warmup: 'Counts for nothing, and rests shorter.',
  drop: 'Straight after the set before it. Counts for volume only.',
  failure: 'A working set taken to the limit.',
}

export function SetTypeSheet() {
  const { open, sheet } = useSheet('set-type')
  const entry = useActiveExercise(sheet?.entryId)
  const index = entry?.sets.findIndex((set) => set.id === sheet?.setId) ?? -1
  const set = entry?.sets[index]
  const label = entry && index >= 0 ? labelSets(entry.sets)[index] : undefined

  const choose = (type: SetType) => {
    if (entry && set && set.type !== type) useActiveWorkout.getState().updateSet(entry.id, set.id, { type })
    closeSheet()
  }
  const remove = () => {
    closeSheet()
    if (!entry || !set) return
    const removed = removeSet(entry.id, set.id)
    if (removed) toast.undo(`${label?.name ?? 'Set'} deleted`, () => insertSets(entry.id, removed.index, [removed.set]))
  }

  return (
    <Sheet open={open && set !== undefined} onOpenChange={onOpenChange} title={label?.name ?? 'Set'} description="What kind of set is it?">
      <List variant="plain" role="radiogroup" aria-label="Set type">
        {SET_TYPES.map((type) => {
          const current = set?.type === type
          return (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={current}
              onClick={() => {
                haptics.select()
                choose(type)
              }}
              className="flex min-h-15 w-full items-center gap-3 py-2.5 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/5"
            >
              <span
                className={cn(
                  'grid size-8 shrink-0 place-items-center rounded-full font-mono text-sm font-semibold',
                  type === 'failure' ? 'bg-fg text-ink' : 'border text-fg-2',
                  type === 'normal' && 'border-transparent bg-surface-3 text-fg',
                  type === 'warmup' && 'border-line-strong',
                  type === 'drop' && 'border-dashed border-fg-3',
                )}
              >
                {SET_TYPE_LABELS[type].short || '1'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-medium text-fg">{SET_TYPE_LABELS[type].name}</span>
                <span className="mt-0.5 block text-sm text-fg-2">{TYPE_NOTES[type]}</span>
              </span>
              {current ? <Check aria-hidden className="size-5 shrink-0 text-fg" strokeWidth={2.25} /> : null}
            </button>
          )
        })}
        <ListRow
          leading={<IconTile size="sm" tone="coral"><Trash2 /></IconTile>}
          title={<span className="text-coral">Delete set</span>}
          onClick={remove}
        />
      </List>
    </Sheet>
  )
}
