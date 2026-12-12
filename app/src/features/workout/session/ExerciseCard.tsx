import { Check, Ellipsis, Pin, Plus, StickyNote, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { memo } from 'react'
import { Link } from 'react-router'
import { useExerciseMeta } from '@/data/hooks'
import { MUSCLES } from '@/data/types'
import { ExerciseThumb } from '@/features/exercises/ExercisePicker'
import { selectNextSet, useActiveWorkout } from '@/state'
import { cn } from '@/ui/cn'
import { formatTimer } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { spring } from '@/ui/motion'
import { isTimed, type ColumnDef } from '../lib/fields'
import { plannedRpe, rowHints } from '../lib/previous'
import type { SupersetPosition } from '../lib/supersets'
import { openSheet } from '../lib/ui'
import { useEntryModel } from '../lib/useEntryModel'
import { CoachLine } from './CoachLine'
import { SetRow } from './SetRow'

/** Widths of the fixed columns of a set row, in pixels. */
const BADGE_WIDTH = 36
const TICK_WIDTH = 40
const STOPWATCH_WIDTH = 36

export interface ExerciseCardProps {
  entryId: string
  superset?: SupersetPosition
}

/**
 * One exercise of the session: what it is, the notes that go with it, what
 * the coach suggests, and the table of its sets.
 */
export const ExerciseCard = memo(function ExerciseCard({ entryId, superset }: ExerciseCardProps) {
  const model = useEntryModel(entryId)
  const meta = useExerciseMeta(model?.entry.exerciseId)
  const prefs = useActiveWorkout((state) => state.workout?.prefs)
  const nextSetId = useActiveWorkout((state) => {
    const next = selectNextSet(state)
    return next && next.exerciseId === entryId ? next.setId : null
  })
  if (!model) return null

  const { entry, exercise, name, columns, labels, previous, units } = model
  const timed = isTimed(entry.tracking)
  const fixed = BADGE_WIDTH + TICK_WIDTH + (timed ? STOPWATCH_WIDTH : 0) + columns.reduce((sum, column) => sum + column.width, 0)
  const template = [
    `${BADGE_WIDTH}px`,
    'minmax(0, 1fr)',
    ...columns.map((column) => `${column.width}px`),
    ...(timed ? [`${STOPWATCH_WIDTH}px`] : []),
    `${TICK_WIDTH}px`,
  ].join(' ')
  // Little room is left for the previous set: write it without its unit.
  const compact = fixed > 230

  const muscle = exercise?.primary[0]
  const restSec = entry.restSec ?? prefs?.defaultRestSec
  const details = [
    superset ? `Superset ${superset.letter} · ${superset.position}/${superset.size}` : muscle ? MUSCLES[muscle].name : null,
    prefs?.autoStartRest === false ? null : restSec ? `Rest ${formatTimer(restSec)}` : 'No rest',
  ].filter(Boolean)

  return (
    <section
      data-entry-id={entry.id}
      aria-label={name || 'Exercise'}
      className="hl overflow-hidden rounded-lg border border-line bg-surface-1"
    >
      <header className="flex items-center gap-1 py-2.5 pr-1.5 pl-3">
        <Link
          to={`/exercises/${entry.exerciseId}`}
          onClick={() => haptics.tap()}
          className="press flex min-w-0 flex-1 items-center gap-3 rounded-sm"
        >
          <ExerciseThumb exercise={exercise} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base leading-5 font-semibold text-fg">{name || ' '}</span>
            <span className="tick mt-1 block truncate">{details.join(' · ')}</span>
          </span>
        </Link>
        <IconButton label={`Options for ${name || 'this exercise'}`} onClick={() => openSheet({ kind: 'menu', entryId })}>
          <Ellipsis />
        </IconButton>
      </header>

      {meta?.note ? <NoteLine icon={Pin} label="Pinned note" text={meta.note} entryId={entryId} /> : null}
      {entry.note ? <NoteLine icon={StickyNote} label="Note" text={entry.note} entryId={entryId} /> : null}

      <CoachLine entry={entry} columns={columns} units={units} last={model.last} />

      {entry.sets.length > 0 ? <TableHeader template={template} columns={columns} timed={timed} /> : null}

      <div role="list" aria-label={`Sets of ${name}`}>
        <AnimatePresence initial={false}>
          {entry.sets.map((set, index) => (
            <motion.div
              key={set.id}
              role="listitem"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0, transition: { duration: 0.16, ease: [0.3, 0, 1, 1] } }}
              transition={spring.touch}
              className="overflow-hidden"
            >
              <SetRow
                entryId={entry.id}
                set={set}
                label={labels[index] ?? { badge: String(index + 1), name: `Set ${index + 1}`, ordinal: index + 1 }}
                columns={columns}
                template={template}
                previous={previous[index]}
                hints={{ ...rowHints(entry.sets, index, previous[index]), rpe: plannedRpe(entry, set) }}
                tracking={entry.tracking}
                units={units}
                isNext={set.id === nextSetId}
                timed={timed}
                compact={compact}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <button
        type="button"
        onClick={() => {
          haptics.tap()
          useActiveWorkout.getState().addSet(entry.id)
        }}
        className={cn(
          'flex h-12 w-full items-center justify-center gap-1.5 text-fg-2 transition-colors duration-(--dur-base) ease-out active:bg-white/5 active:text-fg',
          entry.sets.length > 0 && 'border-t border-line',
        )}
      >
        <Plus aria-hidden className="size-4" />
        <span className="eyebrow text-current">Add set</span>
      </button>
    </section>
  )
})

function NoteLine({ icon: Icon, label, text, entryId }: { icon: LucideIcon; label: string; text: string; entryId: string }) {
  return (
    <button
      type="button"
      aria-label={`${label}: ${text}. Edit`}
      onClick={() => {
        haptics.tap()
        openSheet({ kind: 'note', entryId })
      }}
      className="mb-2 flex w-full items-start gap-2.5 px-3 text-left"
    >
      <Icon aria-hidden className="mt-0.5 size-3.5 shrink-0 text-fg-3" />
      <span className="line-clamp-2 min-w-0 flex-1 text-pretty text-sm leading-[1.35] text-fg-2">{text}</span>
    </button>
  )
}

function TableHeader({ template, columns, timed }: { template: string; columns: ColumnDef[]; timed: boolean }) {
  return (
    <div aria-hidden className="grid items-center gap-1.5 px-3 pb-1.5" style={{ gridTemplateColumns: template }}>
      <span className="tick text-center">Set</span>
      <span className="tick">Previous</span>
      {columns.map((column) => (
        <span key={column.key} className={cn('text-center', column.headerIsUnit ? 'unit text-micro' : 'tick')}>
          {column.header}
        </span>
      ))}
      {timed ? <span /> : null}
      <span className="grid place-items-center text-fg-2">
        <Check className="size-3.5" strokeWidth={2.25} />
      </span>
    </div>
  )
}
