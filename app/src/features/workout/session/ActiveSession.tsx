import { ArrowUpDown, ChevronDown, Dumbbell, Plus, StickyNote, Timer, Trash2, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useSettings } from '@/data/hooks'
import { selectNextSet, useActiveWorkout, useElapsedSec, useRestTimer, useWorkoutTotals } from '@/state'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/cn'
import { EmptyState } from '@/ui/EmptyState'
import { formatDuration, formatTimer, formatWeight } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { Num } from '@/ui/Num'
import { Screen } from '@/ui/Screen'
import { useSupersetLetters, type SupersetPosition } from '../lib/supersets'
import { openSheet, usePad } from '../lib/ui'
import { ExerciseCard } from './ExerciseCard'
import { discardWorkout, finishWorkout, leaveLogger } from './finish'
import { RestDock } from './RestDock'
import { PAD_HEIGHT, SessionPad } from './SessionPad'
import { SessionSheets } from './SessionSheets'

/** Room left under the last control for the rest dock. */
const DOCK_SPACE = 96

interface Run {
  /** Entry ids performed together, in order. One id when the entry is on its own. */
  ids: string[]
  superset: boolean
}

/** Consecutive entries of the same superset, so each group can be drawn as one bracket. */
function runsOf(order: string): Run[] {
  const runs: Run[] = []
  let current: { key: string; run: Run } | undefined
  for (const part of order === '' ? [] : order.split('|')) {
    const [id = '', superset = ''] = part.split(':')
    if (superset !== '' && current?.key === superset) {
      current.run.ids.push(id)
      continue
    }
    const run: Run = { ids: [id], superset: false }
    runs.push(run)
    current = superset === '' ? undefined : { key: superset, run }
  }
  for (const run of runs) run.superset = run.ids.length > 1
  return runs
}

/** The live session: header, the exercises with their sets, and everything that floats over them. */
export function ActiveSession() {
  const navigate = useNavigate()
  const scrollRef = useRef<HTMLDivElement>(null)
  // Ids and superset tags in order: changes only when the structure does, not when a set is logged.
  const order = useActiveWorkout((state) =>
    (state.workout?.exercises ?? []).map((entry) => `${entry.id}:${entry.supersetId ?? ''}`).join('|'),
  )
  const runs = useMemo(() => runsOf(order), [order])
  const letters = useSupersetLetters()
  const padOpen = usePad((state) => state.open)
  const finishing = useRef(false)

  // Arriving in a session that is under way (from the mini-bar, after a reload): open on the set to do next.
  useEffect(() => {
    const container = scrollRef.current
    const next = selectNextSet(useActiveWorkout.getState())
    // A position restored by going back is left alone.
    if (!container || !next || container.scrollTop > 0) return
    const row = container.querySelector<HTMLElement>(`[data-set-id="${next.setId}"]`)
    if (!row) return
    const frame = container.getBoundingClientRect()
    const rect = row.getBoundingClientRect()
    if (rect.bottom > frame.bottom - 140) container.scrollTop = rect.top - frame.top - frame.height * 0.35
  }, [])

  useEffect(() => {
    useActiveWorkout.getState().resume()
    return () => {
      // Left by any road (the minimise button, a link, the system back gesture): the session carries on in the mini-bar.
      usePad.getState().hide()
      const state = useActiveWorkout.getState()
      if (state.workout) state.minimise()
    }
  }, [])

  const finish = async () => {
    // One finish at a time: a second tap while the question is open does nothing.
    if (finishing.current) return
    finishing.current = true
    try {
      await finishWorkout(navigate)
    } finally {
      finishing.current = false
    }
  }

  const card = (id: string) => {
    const position: SupersetPosition | undefined = letters.get(id)
    return <ExerciseCard key={id} entryId={id} superset={position} />
  }

  return (
    <div className="relative h-full" data-workout-session>
      <Screen
        back={false}
        scrollRef={scrollRef}
        eyebrow={<SessionStatus />}
        title={<NameField />}
        actions={
          <div className="flex items-center gap-1 pr-1">
            <IconButton label="Minimise" onClick={() => leaveLogger(navigate)}>
              <ChevronDown />
            </IconButton>
            <FinishButton onPress={() => void finish()} />
          </div>
        }
        bodyClassName="pt-3 pb-0"
      >
        <SessionNoteLine />

        {runs.length === 0 ? (
          <EmptyState
            size="inline"
            className="mt-6 py-10"
            icon={<Dumbbell />}
            title="No exercises yet"
            body="Add one or more from the library. Each comes with the sets you did last time."
          />
        ) : (
          <div className="stagger flex flex-col gap-3">
            {runs.map((run) =>
              run.superset ? (
                <div
                  key={run.ids.join('+')}
                  role="group"
                  aria-label={`Superset ${letters.get(run.ids[0] ?? '')?.letter ?? ''}`}
                  className="relative flex flex-col gap-3"
                >
                  {/* The bracket: one line down the gutter tying the exercises together. */}
                  <span
                    aria-hidden
                    data-superset-bracket
                    className="pointer-events-none absolute top-6 bottom-6 -left-3 w-2 rounded-l-[7px] border-y-[1.5px] border-l-[1.5px] border-fg-2"
                  />
                  {run.ids.map(card)}
                </div>
              ) : (
                card(run.ids[0] ?? '')
              ),
            )}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          <Button block size="lg" leading={<Plus className="size-5" />} onClick={() => openSheet({ kind: 'add' })}>
            {runs.length === 0 ? 'Add exercises' : 'Add exercise'}
          </Button>
          <div className="grid grid-cols-4 gap-2">
            <ToolButton icon={ArrowUpDown} label="Reorder" disabled={order.split('|').length < 2} onPress={() => openSheet({ kind: 'reorder' })} />
            <ToolButton icon={StickyNote} label="Note" onPress={() => openSheet({ kind: 'session-note' })} />
            <ToolButton icon={Timer} label="Timer" onPress={() => openSheet({ kind: 'rest' })} />
            <ToolButton icon={Trash2} label="Discard" danger onPress={() => void discardWorkout(navigate)} />
          </div>
        </div>

        {/*
          Room for what floats over the end of the list: the rest dock, or the number pad. It grows at
          once, so the row being edited can be scrolled clear of the pad, and eases back when the pad leaves.
        */}
        <div
          aria-hidden
          className={cn(!padOpen && 'transition-[height] duration-(--dur-slow) ease-out')}
          style={{ height: padOpen ? PAD_HEIGHT + 24 : DOCK_SPACE }}
        />
      </Screen>

      <RestDock />
      <SessionPad scrollRef={scrollRef} />
      <SessionSheets />
    </div>
  )
}

/** Finish, in lime. Once every set is ticked it glows: the one thing left to do. */
function FinishButton({ onPress }: { onPress: () => void }) {
  const allDone = useActiveWorkout((state) => {
    const sets = state.workout?.exercises.flatMap((entry) => entry.sets) ?? []
    return sets.length > 0 && sets.every((set) => set.done)
  })
  return (
    <Button variant="primary" size="sm" onClick={onPress} data-all-done={allDone} className={cn('px-4.5', allDone && 'shadow-glow')}>
      Finish
    </Button>
  )
}

/** The mono line over the name: the clock, then sets and volume, or the rest while the pad hides the dock. */
function SessionStatus() {
  return (
    <span className="flex items-center gap-1.5">
      <Clock />
      <span aria-hidden>·</span>
      <Totals />
    </span>
  )
}

function Clock() {
  const elapsed = useElapsedSec()
  return (
    <span role="timer" aria-label="Workout time" className="text-fg" data-elapsed>
      {formatDuration(elapsed, 'clock')}
    </span>
  )
}

function Totals() {
  const totals = useWorkoutTotals()
  const unit = useSettings().units.weight
  const padOpen = usePad((state) => state.open)
  const rest = useRestTimer()
  if (padOpen && rest.active && !rest.finished) {
    return <span className="text-cyan">Rest {formatTimer(rest.remainingSec)}</span>
  }
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="shrink-0">
        <Num value={totals.sets} />/{totals.plannedSets} sets
      </span>
      {totals.volumeKg > 0 ? (
        <>
          <span aria-hidden>·</span>
          <span className="truncate">
            {formatWeight(totals.volumeKg, unit, { unit: false, maxDecimals: 0 })} <span className="normal-case">{unit}</span>
          </span>
        </>
      ) : null}
      {totals.prs > 0 ? (
        <>
          <span aria-hidden>·</span>
          <span className="shrink-0 text-accent">{totals.prs} PR</span>
        </>
      ) : null}
    </span>
  )
}

/** The workout's name, editable in place. */
function NameField() {
  const name = useActiveWorkout((state) => state.workout?.name ?? '')
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      aria-label="Workout name"
      value={draft ?? name}
      onFocus={(event) => {
        setDraft(name)
        event.currentTarget.select()
      }}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        useActiveWorkout.getState().setName((draft ?? name).trim() || 'Workout')
        setDraft(null)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
      enterKeyHint="done"
      autoComplete="off"
      autoCapitalize="words"
      spellCheck={false}
      maxLength={60}
      className="heading block w-full min-w-0 truncate rounded-none bg-transparent text-xl leading-6 text-fg outline-none transition-shadow duration-(--dur-base) ease-out placeholder:text-fg-3 focus:shadow-[0_1.5px_0_var(--color-accent)]"
    />
  )
}

/** The session note, pinned over the first exercise once there is one. */
function SessionNoteLine() {
  const note = useActiveWorkout((state) => state.workout?.note)
  if (!note) return null
  return (
    <button
      type="button"
      aria-label={`Session note: ${note}. Edit`}
      onClick={() => {
        haptics.tap()
        openSheet({ kind: 'session-note' })
      }}
      className="mb-3 flex w-full items-start gap-2.5 rounded-md border border-line bg-surface-1 px-3 py-2.5 text-left hl"
    >
      <StickyNote aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-3" />
      <span className="line-clamp-2 min-w-0 flex-1 text-pretty text-sm text-fg-2">{note}</span>
    </button>
  )
}

function ToolButton({ icon: Icon, label, onPress, disabled, danger }: { icon: LucideIcon; label: string; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        haptics.tap()
        onPress()
      }}
      className={cn(
        'press flex h-15 flex-col items-center justify-center gap-1.5 rounded-md border border-line bg-surface-1 hl active:bg-surface-3 disabled:pointer-events-none disabled:opacity-40',
        danger ? 'text-coral' : 'text-fg-2',
      )}
    >
      <Icon aria-hidden className="size-[18px]" />
      <span className="font-mono text-micro leading-none font-medium tracking-hud uppercase">{label}</span>
    </button>
  )
}
