import { ChevronRight, ListOrdered, Trophy } from 'lucide-react'
import { memo } from 'react'
import { Link } from 'react-router'
import type { Day, Exercise, UnitPrefs } from '@/data/types'
import type { ExerciseTotals, RecordGroup } from '@/domain/trainingStats'
import { Card, formatCount, formatNumber, formatRelativeDay, haptics, IconTile, List, ListRow } from '@/ui'
import { BlockHint } from '../parts'
import { formatRecordDetail, formatRecordValue, formatVolume, RECORD_SHORT } from '../text'

export interface TopExercisesProps {
  /** Exercises of a stretch of training, most sets first. */
  exercises: readonly ExerciseTotals[]
  index: ReadonlyMap<string, Exercise>
  units: UnitPrefs
  /** Rows to show. Default 5. */
  limit?: number
}

/**
 * The exercises trained most, by working sets. Each row opens that
 * exercise's analytics. Volumes sit in one column at the end of the second
 * line, in full, so they compare by their digits.
 */
export function TopExercises({ exercises, index, units, limit = 5 }: TopExercisesProps) {
  const top = exercises.slice(0, limit)

  if (top.length === 0) {
    return (
      <Card data-block="top-exercises">
        <BlockHint icon={<ListOrdered />}>No sets in this period.</BlockHint>
      </Card>
    )
  }

  return (
    <List data-block="top-exercises">
      {top.map((row, i) => (
        <Link
          key={row.exerciseId}
          to={`/stats/exercise/${row.exerciseId}`}
          onClick={() => haptics.tap()}
          className="flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors duration-(--dur-base) ease-out active:bg-white/5"
        >
          <span className="w-4 shrink-0 text-center font-mono text-xs font-medium text-fg-2 tabular-nums">{formatNumber(i + 1)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-medium text-fg">{index.get(row.exerciseId)?.name ?? 'Unknown exercise'}</span>
            <span className="mt-0.5 flex items-baseline justify-between gap-3 text-sm text-fg-2">
              <span className="truncate">
                {formatCount(row.sets, 'set')} · {formatCount(row.sessions, 'workout')}
              </span>
              {row.volumeKg > 0 ? (
                <span data-col="top-volume" className="shrink-0 font-mono text-xs tabular-nums">
                  {formatVolume(row.volumeKg, units.weight)}
                </span>
              ) : null}
            </span>
          </span>
          <ChevronRight aria-hidden className="-mr-1 size-[18px] shrink-0 text-fg-3" />
        </Link>
      ))}
    </List>
  )
}

export interface RecordFeedProps {
  /** Record groups, newest first. */
  groups: readonly RecordGroup[]
  index: ReadonlyMap<string, Exercise>
  units: UnitPrefs
  today: Day
  limit?: number
  /** Shown when there is nothing to list. */
  none?: string
}

/**
 * Records broken, one row per exercise and workout: the record that matters
 * most leads, the other kinds broken in the same workout are named under it.
 */
export const RecordFeed = memo(function RecordFeed({ groups, index, units, today, limit = 5, none }: RecordFeedProps) {
  const latest = groups.slice(0, limit)

  if (latest.length === 0) {
    return (
      <Card data-block="record-feed">
        <BlockHint icon={<Trophy />}>
          {none ?? 'No records yet. The first workout with an exercise sets the baseline; the next one can beat it.'}
        </BlockHint>
      </Card>
    )
  }

  return (
    <List inset="leading" data-block="record-feed">
      {latest.map((group) => {
        const { lead } = group
        const detail = formatRecordDetail(lead, units.weight)
        const kinds = [...new Set(group.events.map((event) => RECORD_SHORT[event.type]))]
        return (
          <ListRow
            key={`${group.workoutId}-${group.exerciseId}`}
            to={`/stats/exercise/${group.exerciseId}`}
            leading={
              <IconTile>
                <Trophy />
              </IconTile>
            }
            title={index.get(group.exerciseId)?.name ?? 'Unknown exercise'}
            subtitle={`${formatRelativeDay(group.day, today)} · ${kinds.join(', ')}`}
            wrap
            trailing={
              <span className="flex flex-col items-end">
                <span className="font-medium text-fg tabular-nums">{formatRecordValue(lead.type, lead.value, units)}</span>
                {detail ? <span className="text-xs text-fg-2 tabular-nums">{detail}</span> : null}
              </span>
            }
          />
        )
      })}
    </List>
  )
})
