import { History as HistoryIcon, Trophy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { Exercise, ExerciseHistoryEntry, SetRecordType, WorkoutSet } from '@/data/types'
import { SET_TYPE_LABELS } from '@/data/types'
import { round } from '@/domain/units'
import { cn } from '@/ui/cn'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount, formatDate, formatNumber } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { StatusPill } from '@/ui/StatusPill'
import { setText, type SetFormatters } from './history'
import { usesWeight } from './labels'

export interface ExerciseHistoryProps {
  exercise: Exercise
  /** Every workout the exercise was part of, newest first; `undefined` while loading. */
  history: ExerciseHistoryEntry[] | undefined
  fmt: SetFormatters
}

/** Workouts rendered at first, and added each time the end of the list comes into view. */
const PAGE = 20

const RECORD_SHORT: Record<SetRecordType, string> = {
  weight: 'Weight',
  e1rm: '1RM',
  volume: 'Volume',
  reps: 'Reps',
  duration: 'Time',
  distance: 'Distance',
}

/** Every past workout with the exercise and its sets in it, newest first. Each opens its workout. */
export function ExerciseHistory({ exercise, history, fmt }: ExerciseHistoryProps) {
  const [shown, setShown] = useState(PAGE)
  const sentinel = useRef<HTMLDivElement>(null)
  const total = history?.length ?? 0

  // Long histories arrive a page at a time as the list is scrolled.
  useEffect(() => {
    const node = sentinel.current
    if (!node || shown >= total) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setShown((count) => Math.min(total, count + PAGE))
      },
      { rootMargin: '600px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [shown, total])

  if (history === undefined) {
    return (
      <SkeletonGroup label="Loading the history" className="flex flex-col gap-3">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-[168px] rounded-lg" />
        ))}
      </SkeletonGroup>
    )
  }

  if (history.length === 0) {
    return (
      <EmptyState
        size="page"
        icon={<HistoryIcon />}
        title="No workouts yet"
        body="Every workout that includes this exercise shows up here with its sets, newest first."
        className="min-h-[46dvh]"
      />
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="tick">{formatCount(history.length, 'workout')}</p>
      {history.slice(0, shown).map((entry) => (
        <SessionCard key={entry.workoutId} entry={entry} exercise={exercise} fmt={fmt} />
      ))}
      {shown < total ? <div ref={sentinel} aria-hidden className="h-px" /> : null}
    </div>
  )
}

/** Working sets are numbered; a drop set or a set to failure shows its letter instead. */
function setNumbers(sets: readonly WorkoutSet[]): string[] {
  let number = 0
  return sets.map((set) => {
    if (set.type === 'drop') return SET_TYPE_LABELS.drop.short
    number += 1
    return set.type === 'failure' ? SET_TYPE_LABELS.failure.short : String(number)
  })
}

function SessionCard({ entry, exercise, fmt }: { entry: ExerciseHistoryEntry; exercise: Exercise; fmt: SetFormatters }) {
  const tracking = exercise.tracking
  const warmups = entry.sets.filter((set) => set.type === 'warmup')
  const working = entry.sets.filter((set) => set.type !== 'warmup')
  const loaded = usesWeight(tracking)
  const summary =
    loaded && entry.bestE1rmKg > 0
      ? { label: 'e1RM', value: fmt.weight(round(entry.bestE1rmKg, 1)) }
      : loaded && entry.volumeKg > 0
        ? { label: 'Volume', value: fmt.weight(Math.round(entry.volumeKg)) }
        : entry.reps > 0
          ? { label: 'Reps', value: formatNumber(entry.reps) }
          : undefined

  const labels = setNumbers(working)

  return (
    <Link
      to={`/history/${entry.workoutId}`}
      onClick={() => haptics.tap()}
      className="press hl block rounded-lg border border-line bg-surface-1 p-4 active:bg-surface-2"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-base font-medium text-fg">{formatDate(entry.startedAt, 'weekday')}</div>
          <div className="tick mt-0.5 truncate">{entry.workoutName}</div>
        </div>
        {entry.deload ? (
          <StatusPill size="sm" dot={false}>
            Deload
          </StatusPill>
        ) : summary ? (
          <div className="shrink-0 text-right">
            <div className="text-base font-medium text-fg">{summary.value}</div>
            <div className="tick mt-0.5">{summary.label}</div>
          </div>
        ) : null}
      </div>

      <ul className="mt-3 border-t border-line">
        {working.map((set, index) => (
          <li key={set.id} className="flex min-h-9 items-center gap-3 border-b border-line last:border-b-0">
            <span
              className={cn(
                'grid size-5 shrink-0 place-items-center rounded-full font-mono text-micro font-medium',
                set.type === 'normal' ? 'bg-white/8 text-fg' : 'border border-line-strong text-fg-2',
              )}
            >
              {labels[index]}
            </span>
            <span className="min-w-0 flex-1 truncate text-base text-fg">{setText(set, tracking, fmt)}</span>
            {set.rpe !== undefined ? <span className="tick shrink-0">RPE {set.rpe}</span> : null}
            {set.prs && set.prs.length > 0 ? (
              <StatusPill tone="accent" size="sm" icon={<Trophy />}>
                {set.prs.length === 1 ? `${RECORD_SHORT[set.prs[0] as SetRecordType]} PR` : `${set.prs.length} PRs`}
              </StatusPill>
            ) : null}
          </li>
        ))}
      </ul>

      {warmups.length > 0 ? (
        <p className="tick mt-2.5 truncate normal-case">
          <span className="uppercase">Warm-up</span> {warmups.map((set) => setText(set, tracking, fmt)).join(' · ')}
        </p>
      ) : null}
      {entry.note ? <p className="mt-2.5 text-sm text-pretty text-fg-2">{entry.note}</p> : null}
    </Link>
  )
}
