import { Clock, Layers, StickyNote, Trophy, Weight } from 'lucide-react'
import { Link } from 'react-router'
import type { Exercise, UnitPrefs, Workout } from '@/data/types'
import { describeDuration } from '@/domain/dates'
import { bestSet } from '@/domain/trainingStats'
import { isWorkingSet } from '@/domain/volume'
import { formatCount, formatDate, formatNumber, formatTime, haptics, StatusPill } from '@/ui'
import { formatSet, formatVolume } from './text'

/** Exercises listed on a card before the rest are folded into a count. */
export const CARD_LINES = 6

export interface WorkoutCardProps {
  workout: Workout
  index: ReadonlyMap<string, Exercise>
  units: UnitPrefs
  formula: 'epley' | 'brzycki'
  /** Show times of day on a 12-hour clock. */
  hour12?: boolean
}

/**
 * One past workout: name, when, how long, how much, records, and the best
 * set of each exercise. Opens the workout in full. Records are marked in
 * off-white: a history holds hundreds of them.
 */
export function WorkoutCard({ workout, index, units, formula, hour12 }: WorkoutCardProps) {
  const entries = workout.exercises.filter((entry) => entry.sets.some((set) => set.done))
  const hidden = Math.max(0, entries.length - CARD_LINES)

  return (
    <Link
      to={`/history/${workout.id}`}
      onClick={() => haptics.tap()}
      data-workout={workout.id}
      data-day={workout.day}
      className="hl press block rounded-lg border border-line bg-surface-1 p-4 active:bg-surface-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="heading truncate text-lg leading-6">{workout.name}</h3>
          <div className="tick mt-0.5 truncate">
            {formatDate(workout.day, 'weekday')} · {formatTime(workout.startedAt, hour12)}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {workout.deload ? <StatusPill size="sm" dot={false}>Deload</StatusPill> : null}
          {workout.totals.prs > 0 ? (
            <StatusPill size="sm" icon={<Trophy />}>
              <span data-card-records={workout.totals.prs}>{formatNumber(workout.totals.prs)}</span>
              <span className="sr-only">{workout.totals.prs === 1 ? ' record' : ' records'}</span>
            </StatusPill>
          ) : null}
        </div>
      </div>

      <dl className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-2 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-fg-3">
        <div className="flex items-center gap-1.5">
          <Clock aria-hidden />
          <dt className="sr-only">Duration</dt>
          <dd>{describeDuration(workout.durationSec)}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <Weight aria-hidden />
          <dt className="sr-only">Volume</dt>
          <dd data-card-volume={workout.totals.volumeKg}>{formatVolume(workout.totals.volumeKg, units.weight)}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <Layers aria-hidden />
          <dt className="sr-only">Sets</dt>
          <dd>{formatCount(workout.totals.sets, 'set')}</dd>
        </div>
        {workout.note ? (
          <div className="flex items-center">
            <StickyNote aria-label="Has a note" />
          </div>
        ) : null}
      </dl>

      {entries.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-1.5 border-t border-line pt-3">
          {entries.slice(0, CARD_LINES).map((entry) => {
            const tracking = index.get(entry.exerciseId)?.tracking ?? 'weight_reps'
            const best = bestSet(entry.sets, tracking, formula)
            return (
              <li key={entry.id} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-fg-2">
                  <span className="mr-1.5 font-mono text-xs text-fg-2 tabular-nums">{formatNumber(entry.sets.filter(isWorkingSet).length)}×</span>
                  {index.get(entry.exerciseId)?.name ?? 'Unknown exercise'}
                </span>
                <span className="shrink-0 font-mono text-xs font-medium text-fg tabular-nums">{best ? formatSet(best, tracking, units) : 'Warm-up'}</span>
              </li>
            )
          })}
          {hidden > 0 ? <li className="tick">+{formatNumber(hidden)} more</li> : null}
        </ul>
      ) : null}
    </Link>
  )
}
