import { Play, Square, Trophy } from 'lucide-react'
import { memo, useEffect, useRef, useState, type PointerEvent, type MouseEvent } from 'react'
import { RECORD_LABELS, SET_TYPE_LABELS, type TrackingType, type WorkoutSet } from '@/data/types'
import { useActiveWorkout, useNow, type ActiveSet } from '@/state'
import { Checkbox } from '@/ui/Checkbox'
import { cn } from '@/ui/cn'
import { formatTimer } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { sound } from '@/ui/sound'
import { SwipeRow } from '@/ui/SwipeRow'
import { toast } from '@/ui/toast'
import { Tooltip } from '@/ui/Tooltip'
import { describeSet, type ColumnDef, type SessionUnits, type SetLabel } from '../lib/fields'
import { acceptPatch, type Hints } from '../lib/previous'
import { fillFromPrevious, insertSets, removeSet, tickSet } from '../lib/session'
import { clearStopwatch, openSheet, readStopwatch, startStopwatch, usePad, useStopwatch } from '../lib/ui'

export interface SetRowProps {
  entryId: string
  set: ActiveSet
  label: SetLabel
  columns: ColumnDef[]
  /** `grid-template-columns` shared with the table header. */
  template: string
  /** The matching set of the previous session. */
  previous: WorkoutSet | undefined
  /** What the empty fields show, and what ticking accepts. */
  hints: Hints
  tracking: TrackingType
  units: SessionUnits
  /** This is the set to do next. */
  isNext: boolean
  /** The row has a stopwatch column. */
  timed: boolean
  /** Write the previous set without units, for narrow columns. */
  compact: boolean
}

/** What a set must hold to be worth saving, by how the exercise is tracked. */
function isLoggable(values: Partial<WorkoutSet>, tracking: TrackingType): boolean {
  switch (tracking) {
    case 'duration':
      return (values.durationSec ?? 0) > 0
    case 'distance_duration':
      return (values.durationSec ?? 0) > 0 || (values.distanceM ?? 0) > 0
    case 'weight_distance':
      return (values.distanceM ?? 0) > 0 || (values.weightKg ?? 0) > 0
    default:
      return (values.reps ?? 0) > 0
  }
}

/**
 * One set: type badge, previous session, the value fields, the done tick.
 * Swipe it away to delete it.
 */
export const SetRow = memo(function SetRow({
  entryId,
  set,
  label,
  columns,
  template,
  previous,
  hints,
  tracking,
  units,
  isNext,
  timed,
  compact,
}: SetRowProps) {
  const [just, setJust] = useState(false)
  const [refused, setRefused] = useState(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), [])
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }

  const previousText = previous ? describeSet(previous, tracking, units, { compact }) : ''

  const tick = (checked: boolean) => {
    // The tap that completes a set is the gesture that lets the rest cue play later.
    sound.unlock()
    if (!checked) {
      useActiveWorkout.getState().uncompleteSet(entryId, set.id)
      return
    }
    const accept = acceptPatch(set, hints, columns)
    if (!isLoggable({ ...set, ...accept }, tracking)) {
      // Nothing to log: say so and open the first empty field instead.
      haptics.warning()
      setRefused(true)
      later(() => setRefused(false), 360)
      const empty = columns.find((column) => set[column.key] === undefined) ?? columns[0]
      const step = empty?.steps[0]
      if (step) usePad.getState().show({ entryId, setId: set.id, step: step.id })
      return
    }
    if (readStopwatch()?.setId === set.id) clearStopwatch()
    tickSet(entryId, set.id, accept)
    setJust(true)
    later(() => setJust(false), 520)
  }

  const remove = () => {
    const removed = removeSet(entryId, set.id)
    if (!removed) return
    if (readStopwatch()?.setId === set.id) clearStopwatch()
    toast.undo(`${label.name} deleted`, () => insertSets(entryId, removed.index, [removed.set]))
  }

  const fill = () => {
    if (!previous) return
    haptics.select()
    fillFromPrevious(entryId, set.id, previous, columns)
  }

  // A drag that ends on the control it started on must not count as a tap on it.
  const downX = useRef(0)
  const onPointerDown = (event: PointerEvent) => {
    downX.current = event.clientX
  }
  const onClickCapture = (event: MouseEvent) => {
    if (Math.abs(event.clientX - downX.current) > 8 && event.clientX !== 0) {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  return (
    <SwipeRow onDelete={remove} actionLabel="Delete">
      <div
        data-set-id={set.id}
        data-done={set.done}
        data-next={isNext && !set.done}
        data-just={just}
        role="group"
        aria-label={label.name}
        onPointerDownCapture={onPointerDown}
        onClickCapture={onClickCapture}
        className={cn('wk-row grid min-h-13 items-center gap-1.5 px-3', refused && 'animate-shake')}
        style={{ gridTemplateColumns: template }}
      >
        <button
          type="button"
          aria-label={`${label.name}, ${SET_TYPE_LABELS[set.type].name}. Change type`}
          onClick={() => {
            haptics.tap()
            openSheet({ kind: 'set-type', entryId, setId: set.id })
          }}
          className="press hit grid h-10 place-items-center rounded-sm active:bg-white/8"
        >
          <TypeBadge type={set.type} badge={label.badge} strong={isNext || set.done} />
        </button>

        <div className="flex min-w-0 flex-col items-start justify-center gap-1">
          {previous && previousText ? (
            <button
              type="button"
              onClick={fill}
              aria-label={`Previous: ${previousText}. Fill this set`}
              className="press hit max-w-full rounded-xs text-left font-mono text-label leading-[1.15] font-medium tracking-[0.01em] text-fg-2 active:text-fg"
            >
              <span className="line-clamp-2">{previousText}</span>
            </button>
          ) : (
            <span aria-hidden className="font-mono text-label text-fg-3">
              –
            </span>
          )}
          {set.done && set.prs && set.prs.length > 0 ? <RecordBadge records={set.prs} /> : null}
        </div>

        {columns.map((column) => (
          <ValueCell
            key={column.key}
            entryId={entryId}
            setId={set.id}
            column={column}
            value={set[column.key]}
            hint={hints[column.key]}
            name={label.name}
            running={timed && column.timed === true}
            bodyweight={column.key === 'weightKg' && (tracking === 'weighted_bodyweight' || tracking === 'assisted_bodyweight')}
          />
        ))}

        {timed ? <StopwatchButton entryId={entryId} set={set} name={label.name} hints={hints} columns={columns} /> : null}

        <div className="grid place-items-center">
          <Checkbox
            checked={set.done}
            onChange={tick}
            shape="circle"
            size="lg"
            haptic="success"
            label={`${label.name} done`}
          />
        </div>
      </div>
    </SwipeRow>
  )
})

function TypeBadge({ type, badge, strong }: { type: WorkoutSet['type']; badge: string; strong: boolean }) {
  if (type === 'normal') {
    return <span className={cn('display text-lg leading-none', strong ? 'text-fg' : 'text-fg-2')}>{badge}</span>
  }
  return (
    <span
      className={cn(
        'grid size-6.5 place-items-center rounded-full font-mono text-label leading-none font-semibold',
        type === 'failure' ? 'bg-fg text-ink' : 'border text-fg-2',
        type === 'warmup' && 'border-line-strong',
        type === 'drop' && 'border-dashed border-fg-3',
      )}
    >
      {badge}
    </span>
  )
}

function RecordBadge({ records }: { records: NonNullable<WorkoutSet['prs']> }) {
  return (
    <Tooltip content={records.map((record) => RECORD_LABELS[record]).join(' · ')} side="top" align="start">
      <button
        type="button"
        aria-label={`Record: ${records.map((record) => RECORD_LABELS[record]).join(', ')}`}
        className="hit inline-flex h-5 animate-pop items-center gap-1 rounded-full bg-accent px-1.5 font-mono text-micro leading-none font-semibold tracking-hud text-ink"
      >
        <Trophy className="size-3" strokeWidth={2.4} />
        PR
      </button>
    </Tooltip>
  )
}

interface ValueCellProps {
  entryId: string
  setId: string
  column: ColumnDef
  value: number | undefined
  hint: number | undefined
  /** Name of the set, for the accessible label. */
  name: string
  /** Show the stopwatch here while it runs for this set. */
  running: boolean
  /** An empty load means body weight alone. */
  bodyweight: boolean
}

const ValueCell = memo(function ValueCell({ entryId, setId, column, value, hint, name, running, bodyweight }: ValueCellProps) {
  const active = usePad(
    (state) => state.open && state.target?.setId === setId && column.steps.some((step) => step.id === state.target?.step),
  )
  const first = column.steps[0]
  const text = column.format(value)
  const placeholder = hint !== undefined ? column.format(hint) : bodyweight ? 'BW' : ''
  const empty = text === ''
  if (!first) return null
  return (
    <button
      type="button"
      data-field={column.key}
      data-empty={empty}
      data-active={active}
      aria-label={`${first.label === 'Minutes' ? 'Time' : first.label}, ${name}: ${empty ? (placeholder ? `empty, suggested ${placeholder}` : 'empty') : text}`}
      onClick={() => {
        haptics.tap()
        usePad.getState().show({ entryId, setId, step: first.id })
      }}
      className="wk-cell"
    >
      {running ? <RunningTime setId={setId} fallback={empty ? placeholder : text} /> : empty ? placeholder : text}
    </button>
  )
})

/** The time field shows the stopwatch while it runs for this set. */
function RunningTime({ setId, fallback }: { setId: string; fallback: string }) {
  const stopwatch = useStopwatch()
  const mine = stopwatch?.setId === setId ? stopwatch : null
  const now = useNow(250, mine !== null)
  if (!mine) return <>{fallback}</>
  return <span className="text-fg">{formatTimer(Math.max(0, Math.floor((now - mine.startedAt) / 1000)))}</span>
}

interface StopwatchButtonProps {
  entryId: string
  set: ActiveSet
  name: string
  hints: Hints
  columns: ColumnDef[]
}

/** Starts a stopwatch for a timed set; stopping it writes the time and completes the set. */
function StopwatchButton({ entryId, set, name, hints, columns }: StopwatchButtonProps) {
  const stopwatch = useStopwatch()
  const running = stopwatch?.setId === set.id

  const toggle = () => {
    sound.unlock()
    if (!running) {
      haptics.select()
      sound.start()
      // Working, not resting.
      useActiveWorkout.getState().skipRest()
      startStopwatch(entryId, set.id)
      return
    }
    const started = readStopwatch()?.startedAt ?? Date.now()
    clearStopwatch()
    const durationSec = Math.max(1, Math.round((Date.now() - started) / 1000))
    haptics.success()
    if (set.done) {
      useActiveWorkout.getState().updateSet(entryId, set.id, { durationSec })
    } else {
      tickSet(entryId, set.id, { ...acceptPatch({ ...set, durationSec }, hints, columns), durationSec })
    }
  }

  return (
    <button
      type="button"
      aria-label={running ? `Stop the stopwatch, ${name}` : `Start a stopwatch, ${name}`}
      aria-pressed={running}
      onClick={toggle}
      className={cn(
        'press hit relative grid size-9 place-items-center rounded-full',
        running ? 'bg-fg text-ink' : 'border border-line-strong bg-surface-3 text-fg-2 hl active:bg-surface-4',
      )}
    >
      {running ? <Square className="size-3.5 fill-current" /> : <Play className="size-4 translate-x-px fill-current" />}
      {running ? <span aria-hidden className="wk-live absolute -top-0.5 -right-0.5 size-2 rounded-full bg-accent" /> : null}
    </button>
  )
}
